import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = existsSync('/workspace/infrastructure/commercial/common.cjs')
  ? '/workspace'
  : resolve(__dirname, '../../..');
const req = createRequire(__filename);
const common = req(join(repoRoot, 'infrastructure/commercial/common.cjs'));
const policy = req(join(repoRoot, 'infrastructure/commercial/scope-policy.cjs'));
const scopeReview = req(join(repoRoot, 'infrastructure/commercial/scope-review.cjs'));
const oauth = req(join(repoRoot, 'infrastructure/commercial/oauth.cjs'));
const egress = req(join(repoRoot, 'infrastructure/commercial/egress.cjs'));
const admin = req(join(repoRoot, 'infrastructure/commercial/admin.cjs'));

const EMPIRICAL_3B4_SCOPES = [
  'read',
  'write',
  'offline_access',
  'urn:global:admin:info:/read-only',
  'urn:global:admin:info:/read-write',
  'urn:global:admin:oauth:/read-only',
  'urn:global:admin:oauth:/read-write',
  'urn:global:admin:users:/read-only',
  'urn:global:admin:users:/read-write',
  'urn:ml:all:comunication:/read-write',
  'urn:ml:mktp:comunication:/read-write',
  'urn:ml:mktp:invoices:/read-only',
  'urn:ml:mktp:orders-shipments:/read-only',
];

function createAttestedHarness(opts: {
  apiReview?: string;
  egressReview?: string;
  onTokenResponse?: () => string;
  onMeResponse?: () => Response;
}) {
  const id = randomUUID();
  const app = '1932960715884204';
  const seller = '663071879';
  const pkce = common.random();
  const ring = { active: 'k1', keys: { k1: common.random() } };
  const windowId = randomUUID();
  const session = common.random();
  const csrf = common.random();
  const ticket = common.random();
  const flows = new Map<string, Record<string, unknown>>();
  let tokenCalls = 0;
  let meCalls = 0;
  let upstreamTokenCalls = 0;
  let upstreamMeCalls = 0;

  const grant = {
    mode: 'AUTORIZACION_PUNTUAL',
    generation: 1,
    expires: Date.now() + 60000,
    seller,
    lab: false,
    session,
    csrf,
    ticket,
    windowId,
  };

  const db = {
    query: async (sql: string, args: unknown[] = []) => {
      if (sql.includes('consume_egress_call')) {
        const op = String(args[1] || '');
        if (op === 'oauth_exchange' && tokenCalls === 0) {
          tokenCalls++;
          return { rows: [{ allowed: true, block_reason: null }] };
        }
        if (op === 'users_me' && tokenCalls === 1 && meCalls === 0) {
          meCalls++;
          return { rows: [{ allowed: true, block_reason: null }] };
        }
        return { rows: [{ allowed: false, block_reason: 'window_call_limit' }] };
      }
      if (sql.startsWith('SELECT stopped,mode,generation')) {
        return { rows: [{ stopped: false, mode: 'AUTORIZACION_PUNTUAL', generation: 1, seller }] };
      }
      if (sql.startsWith('SELECT generation,mode FROM installation')) {
        return { rows: [{ generation: 1, mode: 'AUTORIZACION_PUNTUAL' }] };
      }
      if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
        return { rows: [{ window_id: windowId, generation: 1, seller, status: 'active', expires_at: new Date(grant.expires) }] };
      }
      if (sql.includes('INSERT INTO flows')) {
        const [st, sessHash, brHash, gen, exp, ver] = args as [string, string, string, number, Date, string];
        flows.set(st, { state: st, session_hash: sessHash, browser_hash: brHash, generation: gen, expires: exp, verifier: ver, code: null, status: 'pending' });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('UPDATE flows SET browser_hash')) {
        const row = flows.get(args[0] as string)!;
        row.browser_hash = args[1];
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes('SET code=$3,status=$4')) {
        const [st, brHash, code, status, reason] = args as [string, string, string | null, string, string | null];
        const row = flows.get(st)!;
        Object.assign(row, { browser_hash: brHash, code, status, reason });
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes("SET status='exchanging'")) {
        const row = flows.get(args[0] as string);
        if (!row || row.status !== 'returned') return { rows: [], rowCount: 0 };
        row.status = 'exchanging';
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes("status='held'")) {
        const [st, box, kid, sc, ident] = args as [string, string, string, string, string];
        const row = flows.get(st)!;
        Object.assign(row, { tokens: box, kid, scope: sc, identity_id: ident, status: 'held', code: null, verifier: null, reason: null });
        return { rows: [{ state: st }], rowCount: 1 };
      }
      if (sql.includes('UPDATE flows SET status=$2,reason=$3')) {
        const [st, status, reason, diag] = args as [string, string, string, string | null];
        const row = flows.get(st)!;
        Object.assign(row, { status, reason, scope: diag, code: null, verifier: null });
        return { rows: [row], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
  };

  const mediator = egress.createMediator({
    db,
    installationId: id,
    expectedSeller: seller,
    expectedClientId: app,
    enforceWindowDb: true,
    requirePolicySync: true,
    getGrant: () => grant,
    transport: async (_url: string, reqOpts: { method: string }) => {
      if (reqOpts.method === 'POST') {
        upstreamTokenCalls++;
        const raw = opts.onTokenResponse
          ? opts.onTokenResponse()
          : JSON.stringify({
              access_token: 'AT_3B4_' + randomUUID(),
              refresh_token: 'RT_3B4_' + randomUUID(),
              token_type: 'bearer',
              expires_in: 21600,
              scope: EMPIRICAL_3B4_SCOPES.join(' '),
              user_id: Number(seller),
            });
        return new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } });
      }
      upstreamMeCalls++;
      return opts.onMeResponse ? opts.onMeResponse() : Response.json({ id: Number(seller) });
    },
  });

  const wrappedTransport = async (url: string, reqOpts: { method: string }, meta: object) => {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    if (opts.egressReview === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
    else process.env.LUMAES_IDENTITY_REVIEW = opts.egressReview;
    try {
      return await mediator.mediate(reqOpts.method, url, reqOpts, meta);
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  };

  const coord = oauth.coordinator(db, { id, app, seller, lab: false, pkce, ring }, 'client-secret-synth', wrappedTransport, grant);

  async function runFlow() {
    const begun = await coord.begin({ owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' });
    const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
    await coord.returned(new URLSearchParams({ state: begun.state, code: 'CODE_3B4' }), prep.browser);
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    if (opts.apiReview === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
    else process.env.LUMAES_IDENTITY_REVIEW = opts.apiReview;
    try {
      const outcome = await coord.finish(begun.key, session);
      return { outcome, row: flows.get(begun.key)!, key: begun.key };
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  }

  return { id, app, seller, ring, flows, mediator, runFlow, getCounts: () => ({ upstreamTokenCalls, upstreamMeCalls, tokenCalls, meCalls }) };
}

describe('F10.2B.3B.4 · allowlist empírica exacta (13 scopes) en modo attested-3b4', () => {
  it('mantiene strict-classic y candidate-3c cerrados ante los 13 scopes reales y solo habilita custodia restringida con attested-3b4', () => {
    const raw375 = EMPIRICAL_3B4_SCOPES.join(' ');
    expect(raw375).toHaveLength(375);

    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    try {
      delete process.env.LUMAES_IDENTITY_REVIEW;
      expect(policy.validateOAuthScopes(raw375)).toEqual({ ok: false, reason: 'scope_unexpected', scopes: [] });
      expect(policy.identityScope(raw375)).toEqual({ ok: false, reason: 'scope_unexpected', scopes: [] });

      process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
      expect(policy.identityScope(raw375)).toEqual({ ok: false, reason: 'scope_unexpected', scopes: [] });

      process.env.LUMAES_IDENTITY_REVIEW = 'attested-3b4';
      expect(policy.getPolicyDescriptor()).toMatchObject({
        policyMode: 'attested-3b4',
        rawReviewValid: true,
        candidateContract: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED',
        capabilitiesContract: 'restricted-none-v1',
      });
      expect(policy.identityScope(raw375)).toEqual({
        ok: true,
        restricted: true,
        canonical: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED',
        scopes: [],
      });

      // Exige read y offline_access obligatorios aunque solo lleguen URNs atestadas
      expect(policy.identityScope(EMPIRICAL_3B4_SCOPES.slice(3).join(' '))).toEqual({
        ok: false,
        reason: 'scope_missing',
        scopes: [],
      });
      expect(policy.identityScope(['read', ...EMPIRICAL_3B4_SCOPES.slice(3)].join(' '))).toEqual({
        ok: false,
        reason: 'scope_missing',
        scopes: [],
      });

      // En attested-3b4 cualquier otro scope no listado falla cerrado (incluso urn:ml genéricas, typo communication, admin extra o MP)
      for (const forbidden of [
        raw375 + ' extra_scope',
        raw375 + ' urn:ml:demo:alpha:/read-only',
        raw375 + ' urn:global:admin:tenant:/read-only',
        raw375 + ' urn:global:admin:test:/read-write',
        raw375 + ' urn:mp:pay:wallet:/read-only',
        raw375.replace('urn:ml:all:comunication:/read-write', 'urn:ml:all:communication:/read-write'),
        raw375 + ' read',
        'URN:GLOBAL:ADMIN:INFO:/read-only read offline_access',
      ]) {
        expect(policy.identityScope(forbidden).ok).toBe(false);
      }
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  });

  it('bloquea asimetría candidate-3c vs attested-3b4 sin consumir llamadas y completa custodia held (capabilities=[]) cuando ambos coinciden', async () => {
    const mismatch = createAttestedHarness({ apiReview: 'attested-3b4', egressReview: 'candidate-3c' });
    const misRes = await mismatch.runFlow();
    expect(misRes.outcome).toBe('rejected');
    expect(misRes.row.reason).toBe('policy_mismatch');
    expect(misRes.row.tokens).toBeUndefined();
    expect(mismatch.getCounts()).toMatchObject({ upstreamTokenCalls: 0, upstreamMeCalls: 0, tokenCalls: 0, meCalls: 0 });

    const aligned = createAttestedHarness({ apiReview: 'attested-3b4', egressReview: 'attested-3b4' });
    const res = await aligned.runFlow();
    expect(res.outcome).toBe('held');
    expect(res.row.identity_id).toBe('663071879');
    expect(res.row.scope).toBe('IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
    expect(aligned.getCounts()).toMatchObject({ upstreamTokenCalls: 1, upstreamMeCalls: 1, tokenCalls: 1, meCalls: 1 });

    // Verifica custodia restringida sin capacidades operativas y lectura diagnóstica local con scope-review --held
    const heldDiag = scopeReview.selectAndOpenHeldDiagnostic({
      installation: { id: aligned.id, app: aligned.app, seller: aligned.seller, lab: false, generation: 1, stopped: false, mode: 'PREPARACION' },
      rows: [{ ...res.row, within_window: true }],
      ring: aligned.ring,
    });
    expect(heldDiag.ok).toBe(true);
    expect(heldDiag.policy).toBe('IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
    expect(heldDiag.capabilities).toEqual([]);
    expect(heldDiag.diagnostic.names).toEqual(EMPIRICAL_3B4_SCOPES.slice(3));

    const aad = [aligned.id, aligned.seller, aligned.app, false, 'https://api.lumaes.store/auth/mercadolibre/callback', 1].join('|') + res.key;
    const plain = common.openKey(aligned.ring, aad, String(res.row.tokens), String(res.row.kid));
    expect(plain.capabilities).toEqual([]);
    expect(admin).toBeDefined();

    // Refresh y rutas operativas permanecen bloqueadas incluso bajo attested-3b4
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    process.env.LUMAES_IDENTITY_REVIEW = 'attested-3b4';
    try {
      await expect(
        aligned.mediator.mediate(
          'POST',
          'https://api.mercadolibre.com/oauth/token',
          { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'RT' }) },
          { apiPolicyMode: 'attested-3b4', apiScopePolicyVersion: 'scopes-3c-v1', apiReviewValid: true },
        ),
      ).rejects.toMatchObject({ blockReason: 'refresh_blocked' });
      await expect(
        aligned.mediator.mediate(
          'GET',
          'https://api.mercadolibre.com/orders/search',
          { headers: { authorization: 'Bearer X' } },
          { apiPolicyMode: 'attested-3b4', apiScopePolicyVersion: 'scopes-3c-v1', apiReviewValid: true },
        ),
      ).rejects.toMatchObject({ blockReason: 'route_denied' });
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  });

  it('verifica overlay compose.commercial.attested-3b4.review.yaml y paridad en commercial-control.ps1', () => {
    const revYaml = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.attested-3b4.review.yaml'), 'utf8');
    const closeYaml = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.close-3c.yaml'), 'utf8');
    const ctrlPs1 = readFileSync(join(repoRoot, 'scripts/commercial-control.ps1'), 'utf8');
    expect(revYaml).toContain('LUMAES_IDENTITY_REVIEW: attested-3b4');
    expect(closeYaml).toContain('lumaescommercial:3c-close-03');
    expect(closeYaml).not.toContain('LUMAES_IDENTITY_REVIEW');
    expect(ctrlPs1).toContain("'attested-3b4'");
    expect(ctrlPs1).toContain("if ($parity.Image -cne 'lumaescommercial:3c-close-03')");
  });
});
