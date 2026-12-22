'use strict';
// Local, privileged Docker operator only. Never registered in the HTTP server.
const { loadSecrets, db, openKey } = require('./common.cjs');
const { review } = require('./scope-policy.cjs');

const CALLBACK_URI = 'https://api.lumaes.store/auth/mercadolibre/callback';

const SCOPE_REJECTION_REASONS = new Set([
  'scope_unexpected',
  'scope_missing',
  'scope_invalid_format',
  'scope_too_long',
  'scope_empty',
  'scope_omitted',
  'scope_invalid_type',
  'refresh_token_missing',
  'token_invalid',
  'token_expired',
  'identity_missing',
  'identity_mismatch',
  'response_invalid',
]);

function rowMeta(row) {
  if (!row) return null;
  return {
    statePrefix: typeof row.state === 'string' ? row.state.slice(0, 12) : null,
    reason: row.reason || null,
    updated: row.updated || null,
    hasScope: typeof row.scope === 'string' && row.scope.length > 0,
    withinWindow: Boolean(row.within_window),
  };
}

function heldRowMeta(row) {
  if (!row) return null;
  const tail =
    typeof row.identity_id === 'string' && row.identity_id.length > 4
      ? '***' + row.identity_id.slice(-4)
      : '***';
  return {
    statePrefix: typeof row.state === 'string' ? row.state.slice(0, 12) : null,
    generation: row.generation ?? null,
    updated: row.updated || null,
    policyMarker: row.scope || null,
    identityTail: tail,
    withinWindow: Boolean(row.within_window),
  };
}

function openRowDiagnostic(meta, row, ring, latestMeta, fallback) {
  if (typeof row.scope !== 'string' || !row.scope.length) {
    return { ok: false, status: 'diagnostic_absent', latestRejection: latestMeta, selectedRejection: rowMeta(row) };
  }
  if (!row.within_window) {
    return { ok: false, status: 'diagnostic_expired', latestRejection: latestMeta, selectedRejection: rowMeta(row) };
  }
  const binding = [meta.id, meta.app, meta.seller, row.generation, row.state].join('|');
  try {
    const diagnostic = review(ring, binding, row.scope);
    return {
      ok: true,
      status: 'ok',
      fallbackFromEarlierRejection: fallback,
      latestRejection: latestMeta,
      selectedRejection: rowMeta(row),
      diagnostic,
    };
  } catch (err) {
    const msg = err && err.message;
    const status = msg === 'expired' ? 'diagnostic_expired' : msg === 'missing-key' ? 'missing_key' : 'diagnostic_corrupt';
    return { ok: false, status, latestRejection: latestMeta, selectedRejection: rowMeta(row) };
  }
}

function selectAndOpenDiagnostic({ installation, rows, otherGenerationMatch = false, ring, explicitState = null }) {
  if (!installation) return { ok: false, status: 'installation_mismatch' };
  if (installation.stopped) return { ok: false, status: 'stop_active' };
  if (installation.mode !== 'PREPARACION') return { ok: false, status: 'mode_blocked' };

  const eligible = (Array.isArray(rows) ? rows : []).filter(
    r =>
      r &&
      r.generation === installation.generation &&
      r.status === 'rejected' &&
      r.tokens === null &&
      r.identity_id === null &&
      SCOPE_REJECTION_REASONS.has(r.reason),
  );

  const latestRow = eligible[0] || null;
  const latestMeta = rowMeta(latestRow);

  if (explicitState) {
    const exact = eligible.find(r => r.state === explicitState);
    if (!exact) {
      return {
        ok: false,
        status: otherGenerationMatch ? 'diagnostic_other_generation' : 'diagnostic_absent',
        latestRejection: latestMeta,
      };
    }
    return openRowDiagnostic(installation, exact, ring, latestMeta, Boolean(latestRow && exact.state !== latestRow.state));
  }

  if (!latestRow) return { ok: false, status: 'diagnostic_absent', latestRejection: null };
  if (latestRow.scope !== null && latestRow.scope !== undefined) {
    return openRowDiagnostic(installation, latestRow, ring, latestMeta, false);
  }

  const earlier = eligible.find(
    r => typeof r.scope === 'string' && r.scope.length > 0,
  );
  if (!earlier) {
    return { ok: false, status: 'diagnostic_absent', latestRejection: latestMeta };
  }
  return openRowDiagnostic(installation, earlier, ring, latestMeta, true);
}

function selectAndOpenHeldDiagnostic({ installation, rows, otherGenerationMatch = false, ring, explicitState = null }) {
  if (!installation) return { ok: false, status: 'installation_mismatch' };
  if (installation.stopped) return { ok: false, status: 'stop_active' };
  if (installation.mode !== 'PREPARACION') return { ok: false, status: 'mode_blocked' };

  const heldRows = (Array.isArray(rows) ? rows : []).filter(
    r =>
      r &&
      r.generation === installation.generation &&
      r.status === 'held' &&
      typeof r.tokens === 'string' &&
      r.tokens.length > 0,
  );

  let row = null;
  if (explicitState) {
    row = heldRows.find(r => r.state === explicitState) || null;
    if (!row) {
      return {
        ok: false,
        status: otherGenerationMatch ? 'diagnostic_other_generation' : 'diagnostic_absent',
      };
    }
  } else {
    row = heldRows[0] || null;
    if (!row) return { ok: false, status: 'diagnostic_absent' };
  }

  const meta = heldRowMeta(row);
  if (row.scope !== 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED') {
    return { ok: false, status: 'not_restricted_held', selectedFlow: meta };
  }
  if (typeof row.identity_id !== 'string' || row.identity_id !== installation.seller) {
    return { ok: false, status: 'identity_mismatch', selectedFlow: meta };
  }
  if (!row.within_window) {
    return { ok: false, status: 'diagnostic_expired', selectedFlow: meta };
  }

  const custodyAad =
    [installation.id, installation.seller, installation.app, Boolean(installation.lab), CALLBACK_URI, row.generation].join('|') +
    row.state;
  let plain;
  try {
    plain = openKey(ring, custodyAad, row.tokens, row.kid || null);
  } catch (err) {
    const status = err && err.message === 'missing-key' ? 'missing_key' : 'custody_corrupt';
    return { ok: false, status, selectedFlow: meta };
  }

  if (
    !plain ||
    typeof plain !== 'object' ||
    Array.isArray(plain) ||
    plain.policy !== 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED' ||
    !Array.isArray(plain.capabilities) ||
    plain.capabilities.length !== 0 ||
    typeof plain.inventory !== 'string' ||
    !plain.inventory.startsWith('v2.')
  ) {
    return { ok: false, status: 'policy_or_capabilities_mismatch', selectedFlow: meta };
  }

  const diagBinding = [installation.id, installation.app, installation.seller, row.generation, row.state].join('|');
  try {
    const diagnostic = review(ring, diagBinding, plain.inventory);
    return {
      ok: true,
      status: 'ok',
      scopeKind: 'held_restricted',
      fullEnvelopeDecryptedInMemory: true,
      policy: plain.policy,
      capabilities: [],
      identityVerified: true,
      selectedFlow: meta,
      evidence: plain.evidence || diagnostic.summary || null,
      diagnostic,
    };
  } catch (err) {
    const msg = err && err.message;
    const status = msg === 'expired' ? 'diagnostic_expired' : msg === 'missing-key' ? 'missing_key' : 'diagnostic_corrupt';
    return { ok: false, status, selectedFlow: meta };
  }
}

async function main() {
  const stateIdx = process.argv.indexOf('--state');
  const explicitState = stateIdx !== -1 ? String(process.argv[stateIdx + 1] || '').trim() : null;
  const heldMode = process.argv.includes('--held');
  const b = loadSecrets('admin');
  const p = db('postgres', b.postgres);
  try {
    const instRes = await p.query(
      'SELECT id,app,seller,lab,generation,stopped,mode FROM installation WHERE id=$1 AND app=$2 AND seller=$3',
      [b.id, b.app, b.seller],
    );
    const installation = instRes.rows[0] || null;
    if (!installation || installation.stopped || installation.mode !== 'PREPARACION') {
      throw Error('scope_review_unavailable');
    }
    if (heldMode) {
      const { rows } = await p.query(
        "SELECT state,scope,generation,status,tokens,kid,identity_id,reason,updated,(updated > now()-interval '7 days') AS within_window FROM flows WHERE generation=$1 AND status='held' AND tokens IS NOT NULL ORDER BY updated DESC LIMIT 20",
        [installation.generation],
      );
      let otherGenerationMatch = false;
      if (explicitState && !rows.some(r => r.state === explicitState)) {
        const other = await p.query("SELECT 1 FROM flows WHERE state=$1 AND status='held' AND generation<>$2 LIMIT 1", [
          explicitState,
          installation.generation,
        ]);
        otherGenerationMatch = other.rowCount === 1;
      }
      const result = selectAndOpenHeldDiagnostic({
        installation,
        rows,
        otherGenerationMatch,
        ring: b.ring,
        explicitState,
      });
      if (!result.ok) {
        console.error(JSON.stringify({ event: 'scope_review_held_unavailable', status: result.status, selectedFlow: result.selectedFlow || null }));
        process.exitCode = 1;
        return;
      }
      console.log(JSON.stringify(result));
      return;
    }
    const { rows } = await p.query(
      "SELECT state,scope,generation,status,tokens,identity_id,reason,updated,(updated > now()-interval '7 days') AS within_window FROM flows WHERE generation=$1 AND status='rejected' AND tokens IS NULL AND identity_id IS NULL ORDER BY updated DESC LIMIT 50",
      [installation.generation],
    );
    let otherGenerationMatch = false;
    if (explicitState && !rows.some(r => r.state === explicitState)) {
      const other = await p.query('SELECT 1 FROM flows WHERE state=$1 AND generation<>$2 LIMIT 1', [
        explicitState,
        installation.generation,
      ]);
      otherGenerationMatch = other.rowCount === 1;
    }
    const result = selectAndOpenDiagnostic({
      installation,
      rows,
      otherGenerationMatch,
      ring: b.ring,
      explicitState,
    });
    if (!result.ok) {
      console.error(JSON.stringify({ event: 'scope_review_unavailable', status: result.status, latestRejection: result.latestRejection }));
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(result));
  } finally {
    await p.end();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error('scope_review_unavailable');
    process.exitCode = 1;
  });
}

module.exports = { selectAndOpenDiagnostic, selectAndOpenHeldDiagnostic, SCOPE_REJECTION_REASONS };

