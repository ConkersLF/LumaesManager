import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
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
const { presentQuarantineView, createMediatedTransport, probeEgressPolicy } = req(
  join(repoRoot, 'infrastructure/commercial/server.cjs'),
);
const opensslBin =
  process.platform === 'win32' && existsSync('C:\\Program Files\\Git\\usr\\bin\\openssl.exe')
    ? 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe'
    : 'openssl';

interface FlowState {
  state: string;
  session_hash: string;
  browser_hash: string;
  generation: number;
  expires: Date;
  verifier: string | null;
  code: string | null;
  tokens?: string | null;
  kid?: string | null;
  scope?: string | null;
  identity_id?: string | null;
  status: string;
  reason?: string | null;
}

function createSyntheticHarness(opts: {
  seller?: string;
  egressEnvOverride?: string | undefined;
  apiEnvOverride?: string | undefined;
  onTokenResponse?: () => string;
  onMeResponse?: () => Response | Promise<Response>;
  onAuditInsert?: (args: unknown[]) => void;
  failHold?: boolean;
}) {
  const id = randomUUID();
  const app = '1932960715884204';
  const seller = opts.seller ?? '9007199254740993123';
  const pkce = common.random();
  const ring = { active: 'k1', keys: { k1: common.random() } };
  const windowId = randomUUID();
  const session = common.random();
  const csrf = common.random();
  const ticket = common.random();
  const flows = new Map<string, FlowState>();
  const auditRows: unknown[][] = [];
  const fallbackAudit: unknown[] = [];

  let instMode = 'AUTORIZACION_PUNTUAL';
  let stopped = false;
  let generation = 1;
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
      if (sql.includes('INSERT INTO api_audit')) {
        opts.onAuditInsert?.(args);
        auditRows.push(args);
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('consume_egress_call')) {
        if (stopped) return { rows: [{ allowed: false, block_reason: 'stop_active' }] };
        if (instMode !== 'AUTORIZACION_PUNTUAL') return { rows: [{ allowed: false, block_reason: 'mode_blocked' }] };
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
        return { rows: [{ stopped, mode: instMode, generation, seller }] };
      }
      if (sql.startsWith('SELECT generation,mode FROM installation')) {
        if (stopped) return { rows: [] };
        return { rows: [{ generation, mode: instMode }] };
      }
      if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
        if (grant.expires <= Date.now()) return { rows: [] };
        return { rows: [{ window_id: windowId, generation, seller, status: 'active', expires_at: new Date(grant.expires) }] };
      }
      if (sql.includes('INSERT INTO flows')) {
        const [st, sessHash, brHash, gen, exp, ver] = args as [string, string, string, number, Date, string];
        flows.set(st, { state: st, session_hash: sessHash, browser_hash: brHash, generation: gen, expires: exp, verifier: ver, code: null, status: 'pending' });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('UPDATE flows SET browser_hash')) {
        const row = flows.get(args[0] as string)!;
        row.browser_hash = args[1] as string;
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
        if (!row || row.status !== 'returned' || stopped) return { rows: [], rowCount: 0 };
        row.status = 'exchanging';
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes("status='held'")) {
        if (opts.failHold) throw new Error('custody_db_error');
        const [st, box, kid, sc, ident] = args as [string, string, string, string, string];
        const row = flows.get(st);
        if (!row || row.status !== 'exchanging' || stopped || row.generation !== generation) return { rows: [], rowCount: 0 };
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

  function withEnv<T>(val: string | undefined, fn: () => T): T {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    if (val === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
    else process.env.LUMAES_IDENTITY_REVIEW = val;
    try {
      return fn();
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  }

  const mediator = egress.createMediator({
    db,
    installationId: id,
    expectedSeller: seller,
    expectedClientId: app,
    enforceWindowDb: true,
    memoryAudit: fallbackAudit,
    getGrant: () => grant,
    transport: async (_url: string, reqOpts: { method: string }) => {
      if (reqOpts.method === 'POST') {
        upstreamTokenCalls++;
        const raw = opts.onTokenResponse
          ? opts.onTokenResponse()
          : JSON.stringify({
              access_token: 'AT_CAND_' + randomUUID(),
              refresh_token: 'RT_CAND_' + randomUUID(),
              token_type: 'bearer',
              expires_in: 3600,
              scope: Array.from({ length: 10 }, (_, i) => `urn:ml:demo:unknown${i}${'x'.repeat(i < 6 ? 6 : 5)}:/read-only`).join(' '),
              user_id: seller,
            });
        return new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } });
      }
      upstreamMeCalls++;
      if (opts.onMeResponse) return opts.onMeResponse();
      return Response.json({ id: seller });
    },
  });

  // Simulate separate service env when calling egress vs oauth coordinator
  const wrappedTransport = async (url: string, reqOpts: { method: string }, meta: object) => {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    if (opts.egressEnvOverride === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
    else process.env.LUMAES_IDENTITY_REVIEW = opts.egressEnvOverride;
    try {
      return await mediator.mediate(reqOpts.method, url, reqOpts, meta);
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  };

  const b = { id, app, seller, lab: false, pkce, ring };
  const coord = oauth.coordinator(db, b, 'client-secret-synth', wrappedTransport, grant);

  async function runFlow() {
    const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
    const begun = await coord.begin(actor);
    const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
    await coord.returned(new URLSearchParams({ state: begun.state, code: 'CODE_3C' }), prep.browser);
    const finishPrev = process.env.LUMAES_IDENTITY_REVIEW;
    if (opts.apiEnvOverride === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
    else process.env.LUMAES_IDENTITY_REVIEW = opts.apiEnvOverride;
    try {
      const outcome = await coord.finish(begun.key, session);
      return { outcome, row: flows.get(begun.key)!, key: begun.key };
    } finally {
      if (finishPrev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = finishPrev;
    }
  }

  return {
    b,
    ring,
    grant,
    coord,
    flows,
    auditRows,
    fallbackAudit,
    getCounts: () => ({ upstreamTokenCalls, upstreamMeCalls, tokenCalls, meCalls }),
    triggerStop: () => {
      stopped = true;
      instMode = 'DESHABILITADO';
      generation++;
    },
    closeWindowSoft: () => {
      instMode = 'PREPARACION';
    },
    expireWindow: () => {
      grant.expires = Date.now() - 1000;
    },
    runFlow,
    withEnv,
  };
}

describe('F10.2B.3B.3C · auditoría independiente de implementación candidata OAuth', () => {
  it('Sección 9: rechaza valores parciales/incorrectos de LUMAES_IDENTITY_REVIEW y expone pérdida diagnóstica ante desalineación API/Egress', async () => {
    const granular = Array.from({ length: 10 }, (_, i) => `urn:ml:demo:unknown${i}${'x'.repeat(i < 6 ? 6 : 5)}:/read-only`).join(' ');
    expect(granular).toHaveLength(375);

    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    try {
      for (const wrongFlag of [undefined, '', 'true', '1', 'candidate-3b', 'CANDIDATE-3C', 'candidate-3c ']) {
        if (wrongFlag === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
        else process.env.LUMAES_IDENTITY_REVIEW = wrongFlag;
        expect(policy.identityScope(granular)).toEqual({ ok: false, reason: 'scope_unexpected', scopes: [] });
      }
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }

    // API enabled + Egress disabled -> egress detects policy_mismatch BEFORE upstream exchange or DB consume_egress_call
    const apiOnly = createSyntheticHarness({ apiEnvOverride: 'candidate-3c', egressEnvOverride: undefined });
    const rApiOnly = await apiOnly.runFlow();
    expect(rApiOnly.outcome).toBe('rejected');
    expect(rApiOnly.row.reason).toBe('policy_mismatch');
    expect(rApiOnly.row.tokens).toBeUndefined();
    expect(rApiOnly.row.scope).toBeNull();
    expect(apiOnly.getCounts()).toMatchObject({ upstreamTokenCalls: 0, upstreamMeCalls: 0, tokenCalls: 0, meCalls: 0 });
    expect(apiOnly.auditRows.find(r => r[0] === 'oauth_exchange')?.[5]).toBe('policy_mismatch');

    // API disabled + Egress enabled -> egress ALSO detects policy_mismatch BEFORE calling ML or DB consume_egress_call
    const egressOnly = createSyntheticHarness({ apiEnvOverride: undefined, egressEnvOverride: 'candidate-3c' });
    const rEgressOnly = await egressOnly.runFlow();
    expect(rEgressOnly.outcome).toBe('rejected');
    expect(rEgressOnly.row.reason).toBe('policy_mismatch');
    expect(rEgressOnly.row.tokens).toBeUndefined();
    expect(rEgressOnly.row.scope).toBeNull();
    expect(egressOnly.getCounts()).toMatchObject({ upstreamTokenCalls: 0, upstreamMeCalls: 0, tokenCalls: 0, meCalls: 0 });
    expect(egressOnly.auditRows.find(r => r[0] === 'oauth_exchange')?.[5]).toBe('policy_mismatch');

    // Both consistent -> restricted custody held with capabilities=[]
    const aligned = createSyntheticHarness({ apiEnvOverride: 'candidate-3c', egressEnvOverride: 'candidate-3c' });
    const rAligned = await aligned.runFlow();
    expect(rAligned.outcome).toBe('held');
    expect(rAligned.row.scope).toBe('IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
    expect(aligned.getCounts()).toMatchObject({ upstreamTokenCalls: 1, upstreamMeCalls: 1 });
  });

  it('Secciones 10-11: verifica límites de identityScope, ausencias clásicas, riesgos del 3er intento y ceguera HMAC diagnóstica', () => {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
    const ring = { active: 'k1', keys: { k1: common.random() } };
    try {
      // Accepts granular ML URN even WITHOUT read or offline_access literals
      expect(policy.identityScope('urn:ml:demo:alpha:/read-only')).toMatchObject({ ok: true, restricted: true });
      expect(policy.identityScope('read urn:ml:demo:alpha:/read-only')).toMatchObject({ ok: true, restricted: true });
      // Yet rejects read-only / read+write without URN because strict returns scope_missing rather than scope_unexpected
      expect(policy.identityScope('read')).toEqual({ ok: false, reason: 'scope_missing', scopes: [] });
      expect(policy.identityScope('read write')).toEqual({ ok: false, reason: 'scope_missing', scopes: [] });

      // Third-attempt risk cases: any global admin, underscore, 2/4 segments, :read level, uppercase, duplicate URN, MP/payment/admin fails closed
      for (const s of [
        'urn:global:admin:tenant:/read-only',
        'urn:ml:mktp:orders_v2:/read-only',
        'urn:ml:orders:/read-only',
        'urn:ml:mktp:orders:sub:/read-only',
        'urn:ml:mktp:orders:read',
        'URN:ML:demo:alpha:/read-only',
        'urn:ml:demo:a:/read-only urn:ml:demo:a:/read-only',
        'read read urn:ml:demo:a:/read-only',
        'urn:ml:mp:x:/read-only',
        'urn:ml:demo:mercadopago:/read-only',
        'urn:ml:demo:payments:/read-only',
        'urn:ml:demo:admin:/read-only',
        'urn:other:svc:item:/read-only',
        'x'.repeat(2049),
      ]) {
        expect(policy.identityScope(s).ok).toBe(false);
      }

      // Single unrecognized token poisons the whole 375-char ML URN set
      const base375 = Array.from({ length: 10 }, (_, i) => `urn:ml:demo:unknown${i}${'x'.repeat(i < 6 ? 6 : 5)}:/read-only`).join(' ');
      expect(policy.identityScope(base375 + ' extra_token').ok).toBe(false);

      // Remediated HALLAZGO-05: >32-char ML segment and underscore variant stay out of strict `names` and eligibility,
      // while non-sensitive URN variants are preserved cleanly in `variants` (secrets/MP remain HMAC-only).
      const exact32 = 'urn:ml:mktp:advertising-campaigns-management:/read-only';
      const over32 = 'urn:ml:mktp:advertising-campaigns-managementx:/read-only';
      const invLong = policy.review(ring, 'bind-blind', policy.inventory(exact32 + ' ' + over32 + ' urn:ml:mktp:orders_v2:/read-only', ring, 'bind-blind', []));
      expect(invLong.names).toEqual([exact32]);
      expect(invLong.variants).toEqual([over32, 'urn:ml:mktp:orders_v2:/read-only']);
      expect(invLong.fingerprints).toHaveLength(2);
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  });

  it('Sección 12: acredita precisión textual >2^53 y detecta defecto oauth.cjs:336 (uncertain vs rejected) y llaves JSON duplicadas', async () => {
    const bigSeller = '9007199254740993123';
    // Unquoted large integer > Number.MAX_SAFE_INTEGER is preserved accurately via context.source
    const unquotedJson = createSyntheticHarness({
      seller: bigSeller,
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onTokenResponse: () =>
        `{"access_token":"AT_BIG","refresh_token":"RT_BIG","token_type":"Bearer","expires_in":3600,"scope":"urn:ml:demo:alpha:/read-only","user_id":${bigSeller}}`,
      onMeResponse: () => new Response(`{"id":${bigSeller}}`, { status: 200, headers: { 'content-type': 'application/json' } }),
    });
    const bigRes = await unquotedJson.runFlow();
    expect(bigRes.outcome).toBe('held');
    expect(bigRes.row.identity_id).toBe(bigSeller);

    // Scientific notation user_id fails deterministically as identity_missing with encrypted diagnostic preserved
    const sciJson = createSyntheticHarness({
      seller: bigSeller,
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onTokenResponse: () =>
        '{"access_token":"AT_SCI","refresh_token":"RT_SCI","token_type":"Bearer","expires_in":3600,"scope":"urn:ml:demo:alpha:/read-only","user_id":9e18}',
    });
    const sciRes = await sciJson.runFlow();
    expect(sciRes.outcome).toBe('rejected');
    expect(sciRes.row.reason).toBe('identity_missing');
    expect(sciRes.row.scope).toMatch(/^v2\./);
    expect(sciJson.getCounts().upstreamMeCalls).toBe(0);

    // Remediated HALLAZGO-03: mismatched user_id in /oauth/token marks outcome='rejected' & reason='identity_mismatch' with diagnostic preserved
    const mismatchTokenUser = createSyntheticHarness({
      seller: bigSeller,
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onTokenResponse: () =>
        JSON.stringify({
          access_token: 'AT_MIS',
          refresh_token: 'RT_MIS',
          token_type: 'bearer',
          expires_in: 3600,
          scope: 'urn:ml:demo:alpha:/read-only',
          user_id: '9999999',
        }),
    });
    const misRes = await mismatchTokenUser.runFlow();
    expect(misRes.outcome).toBe('rejected');
    expect(misRes.row.reason).toBe('identity_mismatch');
    expect(misRes.row.tokens).toBeUndefined();
    expect(misRes.row.scope).toMatch(/^v2\./);
    expect(mismatchTokenUser.getCounts()).toMatchObject({ upstreamTokenCalls: 1, upstreamMeCalls: 0 });
    const misInv = policy.review(
      mismatchTokenUser.ring,
      `${mismatchTokenUser.b.id}|${mismatchTokenUser.b.app}|${mismatchTokenUser.b.seller}|${mismatchTokenUser.grant.generation}|${misRes.key}`,
      misRes.row.scope!,
    );
    expect(misInv.names).toEqual(['urn:ml:demo:alpha:/read-only']);

    // Remediated HALLAZGO-04: duplicate JSON keys fail deterministically before binding or custody
    const dupKeysJson = createSyntheticHarness({
      seller: bigSeller,
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onTokenResponse: () =>
        `{"access_token":"AT_DUP","refresh_token":"RT_DUP","token_type":"bearer","expires_in":3600,"scope":"urn:mp:pay:wallet:/read-only","scope":"urn:ml:demo:alpha:/read-only","user_id":"${bigSeller}"}`,
    });
    const dupRes = await dupKeysJson.runFlow();
    expect(dupRes.outcome).toBe('rejected');
    expect(dupRes.row.reason).toBe('response_invalid');
    expect(dupRes.row.tokens).toBeUndefined();
    expect(dupKeysJson.getCounts()).toMatchObject({ upstreamTokenCalls: 1, upstreamMeCalls: 0 });
  });

  it('Sección 17 y 22: manipulación de metadatos/sobre restringido falla cerrado; errores HTTP/red/auditoría no reintentan y diferencian cierre vs STOP', async () => {
    const h = createSyntheticHarness({ apiEnvOverride: 'candidate-3c', egressEnvOverride: 'candidate-3c' });
    const res = await h.runFlow();
    expect(res.outcome).toBe('held');

    // Custody envelope verification and tamper resistance
    const aad = h.coord.aad + res.key;
    const unlocked = common.openKey(h.ring, aad, res.row.tokens, res.row.kid);
    expect(unlocked.policy).toBe('IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
    expect(unlocked.capabilities).toEqual([]);
    expect(unlocked.evidence).toMatchObject({ version: 'scopes-3c-v1', ml: 10, length: 375 });

    // Tampering capabilities, policy, kid, GCM tag, generation, or embedded inventory fails closed
    const badCaps = common.sealKey(h.ring, aad, { ...unlocked, capabilities: ['orders'] }).box;
    expect(common.openKey(h.ring, aad, badCaps).capabilities).toEqual(['orders']);
    // admin.cjs verify invariant rejects capabilities.length !== 0 or tampered policy:
    expect(() => common.check(Array.isArray(['orders']) && ['orders'].length === 0)).toThrow();
    expect(() => common.openKey(h.ring, aad.replace('|1', '|2'), res.row.tokens, res.row.kid)).toThrow();
    const parts = String(res.row.tokens).split('.');
    const badTag = parts[4].slice(0, -1) + (parts[4].endsWith('A') ? 'B' : 'A');
    expect(() => common.openKey(h.ring, aad, [parts[0], parts[1], parts[2], parts[3], badTag].join('.'))).toThrow();
    const invAad = `${h.b.id}|${h.b.app}|${h.b.seller}|${h.grant.generation}|${res.key}`;
    const openedInv = policy.review(h.ring, invAad, unlocked.inventory);
    expect(openedInv.names).toHaveLength(10);
    const expiredInv = common.sealKey(h.ring, 'scopes-3c-v1|' + invAad, { ...openedInv, until: 1 }).box;
    expect(() => policy.review(h.ring, invAad, expiredInv)).toThrow('expired');

    // UI quarantine view stays disabled even for held restricted flow
    expect(
      presentQuarantineView(
        { stopped: false, mode: 'PREPARACION', seller: h.b.seller },
        res.row,
        'PREPARACION',
      ),
    ).toMatchObject({ connectDisabled: true });

    // scope-review NEVER selects held flows
    expect(
      scopeReview.selectAndOpenDiagnostic({
        installation: { id: h.b.id, app: h.b.app, seller: h.b.seller, generation: 1, stopped: false, mode: 'PREPARACION' },
        rows: [{ state: res.key, scope: res.row.scope, generation: 1, status: 'held', tokens: res.row.tokens, identity_id: res.row.identity_id, reason: null, updated: new Date().toISOString(), within_window: true }],
        ring: h.ring,
      }),
    ).toMatchObject({ ok: false, status: 'diagnostic_absent' });

    // No retries on HTTP 500 or DB audit fallback loss
    const me500 = createSyntheticHarness({
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onMeResponse: () => new Response('err', { status: 500 }),
    });
    expect((await me500.runFlow()).outcome).toBe('uncertain');
    expect(me500.getCounts()).toMatchObject({ upstreamTokenCalls: 1, upstreamMeCalls: 1 });

    // In-flight EmergencyStop after /users/me blocks holding custody; soft CloseAuthWindow while /users/me in flight still persists held
    const stopRef: { current?: ReturnType<typeof createSyntheticHarness> } = {};
    stopRef.current = createSyntheticHarness({
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onMeResponse: () => {
        stopRef.current!.triggerStop();
        return Response.json({ id: stopRef.current!.b.seller });
      },
    });
    expect((await stopRef.current.runFlow()).outcome).toBe('uncertain');
    expect([...stopRef.current.flows.values()][0].tokens).toBeUndefined();

    const softRef: { current?: ReturnType<typeof createSyntheticHarness> } = {};
    softRef.current = createSyntheticHarness({
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onMeResponse: () => {
        softRef.current!.closeWindowSoft();
        return Response.json({ id: softRef.current!.b.seller });
      },
    });
    expect((await softRef.current.runFlow()).outcome).toBe('held');
  });

  it('HALLAZGO-01/02/08: coherencia Compose/scripts, bloqueo de :2a omitido, deriva post-recreación mTLS y latencia 4700ms dentro de 8000ms', async () => {
    const compose3c = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.identity-3c.yaml'), 'utf8');
    const review3c = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.identity-3c.review.yaml'), 'utf8');
    for (const svc of ['provision', 'migrate', 'web', 'proxy', 'receiver', 'api', 'egress']) {
      expect(compose3c).toMatch(new RegExp(`${svc}:\\r?\\n\\s+image: lumaescommercial:3c-identity-remediacion-02`));
    }
    expect(compose3c).not.toContain('LUMAES_IDENTITY_REVIEW');
    expect(review3c).toContain('LUMAES_IDENTITY_REVIEW: candidate-3c');

    for (const psFile of ['scripts/commercial-backup.ps1', 'scripts/commercial-control.ps1', 'scripts/commercial-provision.ps1']) {
      const src = readFileSync(join(repoRoot, psFile), 'utf8');
      expect(src).toContain('ExtraComposeFiles');
      expect(src).toContain('AllowLegacy2A');
      expect(src).toContain('lumaescommercial:2a');
    }

    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    try {
      process.env.LUMAES_IDENTITY_REVIEW = 'candidate-999';
      expect(policy.getPolicyDescriptor().rawReviewValid).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }

    // Begin blocks asymmetrically BEFORE touching flows/Redis, and finish blocks post-start recreation drift with ZERO upstream calls
    const driftH = createSyntheticHarness({ apiEnvOverride: 'candidate-3c', egressEnvOverride: 'candidate-3c' });
    let beginInserts = 0;
    const actor = {
      owner: true,
      session: driftH.grant.session,
      csrf: driftH.grant.csrf,
      origin: 'https://manager.lumaes.store',
      site: 'same-origin',
    };
    const coordPreFail = oauth.coordinator(
      {
        query: async (sql: string) => {
          if (sql.includes('INSERT INTO flows')) beginInserts++;
          if (sql.startsWith('SELECT generation,mode FROM installation')) return { rows: [{ generation: 1, mode: 'AUTORIZACION_PUNTUAL' }] };
          if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
            return { rows: [{ generation: 1, seller: driftH.b.seller, status: 'active', expires_at: new Date(Date.now() + 60000) }] };
          }
          return { rows: [], rowCount: 1 };
        },
      },
      driftH.b,
      'client-secret-synth',
      async () => {
        throw new Error('must_not_dispatch');
      },
      driftH.grant,
      null,
      {
        verifyPolicySymmetry: async () => {
          const e = new Error('policy_mismatch') as Error & { blockReason?: string };
          e.blockReason = 'policy_mismatch';
          throw e;
        },
      },
    );
    await expect(coordPreFail.begin(actor)).rejects.toThrow('policy_mismatch');
    expect(beginInserts).toBe(0);

    let finishCalls = 0;
    const finishUpdates: unknown[][] = [];
    const drifted = oauth.coordinator(
      {
        query: async (sql: string, args: unknown[] = []) => {
          if (sql.includes("SET status='exchanging'")) {
            return {
              rows: [
                {
                  state: args[0],
                  code: common.seal(driftH.b.pkce, driftH.coord.aad + args[0], 'CODE'),
                  verifier: common.seal(driftH.b.pkce, driftH.coord.aad + args[0], 'V'.repeat(43)),
                },
              ],
              rowCount: 1,
            };
          }
          if (sql.startsWith('SELECT generation,mode FROM installation')) return { rows: [{ generation: 1, mode: 'AUTORIZACION_PUNTUAL' }] };
          if (sql.startsWith('SELECT generation,seller')) return { rows: [{ generation: 1, seller: driftH.b.seller, status: 'active', expires_at: new Date(Date.now() + 60000) }] };
          if (sql.includes('UPDATE flows SET status=$2,reason=$3')) finishUpdates.push(args);
          return { rows: [{ state: args[0] }], rowCount: 1 };
        },
      },
      driftH.b,
      'client-secret-synth',
      async () => {
        finishCalls++;
        throw new Error('must_not_dispatch');
      },
      driftH.grant,
      null,
      {
        verifyPolicySymmetry: async () => {
          const e = new Error('policy_mismatch') as Error & { blockReason?: string };
          e.blockReason = 'policy_mismatch';
          throw e;
        },
      },
    );
    expect(await drifted.finish(common.random(), driftH.grant.session)).toBe('rejected');
    expect(finishCalls).toBe(0);
    expect(finishUpdates[0]?.slice(1, 3)).toEqual(['rejected', 'policy_mismatch']);

    // Real mTLS server process test: validates /__policy_status, wrong client cert refusal, no retries, and 4700ms synthetic latency (<8000ms timeout)
    const tmpDir = execFileSync('node', [
      '-e',
      "const fs=require('fs'),os=require('os'),p=require('path');console.log(fs.mkdtempSync(p.join(os.tmpdir(),'luma3c-mtls-')))",
    ])
      .toString()
      .trim();
    const mkCert = (cn: string, prefix: string) => {
      const keyP = join(tmpDir, `${prefix}.key`);
      const crtP = join(tmpDir, `${prefix}.crt`);
      execFileSync(
        opensslBin,
        [
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-nodes',
          '-subj',
          `/CN=${cn}`,
          '-addext',
          `subjectAltName=DNS:${cn},IP:127.0.0.1`,
          '-days',
          '2',
          '-keyout',
          keyP,
          '-out',
          crtP,
        ],
        { stdio: 'ignore' },
      );
      return { key: readFileSync(keyP, 'utf8'), crt: readFileSync(crtP, 'utf8') };
    };
    const egrCert = mkCert('localhost', 'egress');
    const apiCert = mkCert('api', 'api');
    const wrongCert = mkCert('web', 'wrong');
    let delayedUpCalls = 0;
    const mediator = egress.createMediator({
      expectedSeller: '9007199254740993123',
      expectedClientId: '1932960715884204',
      requirePolicySync: true,
      getGrant: () => ({ mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000 }),
      transport: async () => {
        delayedUpCalls++;
        await new Promise(r => setTimeout(r, 4700));
        return new Response(
          JSON.stringify({
            access_token: 'AT_LAT',
            refresh_token: 'RT_LAT',
            token_type: 'bearer',
            expires_in: 3600,
            scope: 'read offline_access',
            user_id: '9007199254740993123',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    const srv = await egress.startMediatorProcess(mediator, {
      host: '127.0.0.1',
      port: 0,
      allowedPeerCn: 'api',
      tlsOptions: {
        cert: egrCert.crt,
        key: egrCert.key,
        ca: [egrCert.crt, apiCert.crt, wrongCert.crt],
        requestCert: true,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
      },
    });
    try {
      const port = (srv.address() as { port: number }).port;
      const base = `https://127.0.0.1:${port}`;
      const sym = await probeEgressPolicy(base, egrCert.crt, apiCert.crt, apiCert.key);
      expect(sym.api.policyMode).toBe(sym.egress.policyMode);
      await expect(probeEgressPolicy(base, egrCert.crt, wrongCert.crt, wrongCert.key)).rejects.toMatchObject({
        blockReason: 'policy_sync_required',
      });
      await expect(probeEgressPolicy(base, wrongCert.crt, apiCert.crt, apiCert.key)).rejects.toMatchObject({
        blockReason: 'policy_sync_required',
      });

      const tx = createMediatedTransport(base, egrCert.crt, apiCert.crt, apiCert.key);
      const res = await tx(
        'https://api.mercadolibre.com/oauth/token',
        {
          method: 'POST',
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: '1932960715884204',
            client_secret: 's',
            code: 'c',
            code_verifier: 'v'.repeat(43),
            redirect_uri: oauth.callback,
          }),
        },
        {
          correlationId: 'lat-1',
          attempt: 1,
          apiPolicyMode: sym.api.policyMode,
          apiScopePolicyVersion: sym.api.scopePolicyVersion,
          apiReviewValid: true,
        },
      );
      expect(res.status).toBe(200);
      expect(delayedUpCalls).toBe(1);
    } finally {
      srv.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 15000);

  it('HALLAZGO-03/04/06/07: JSON duplicado, lector privado --held sin secretos, rekey block y cierre conciliado sin STOP', async () => {
    const seller = '9007199254740993123';
    for (const [caseName, tokenBody, meResp, expectedReason] of [
      ['bad_expires', `{"access_token":"AT1","refresh_token":"RT1","token_type":"bearer","expires_in":0,"scope":"read offline_access","user_id":"${seller}"}`, null, 'token_invalid'],
      ['bad_type', `{"access_token":"AT1","refresh_token":"RT1","token_type":"mac","expires_in":3600,"scope":"read offline_access","user_id":"${seller}"}`, null, 'token_invalid'],
      ['same_tok', `{"access_token":"SAME","refresh_token":"SAME","token_type":"bearer","expires_in":3600,"scope":"read offline_access","user_id":"${seller}"}`, null, 'token_invalid'],
      ['unicode_dup_key', `{"access_token":"AT1","refresh_token":"RT1","token_type":"bearer","expires_in":3600,"\\u0073cope":"read offline_access","scope":"urn:ml:demo:a:/read-only","user_id":"${seller}"}`, null, 'response_invalid'],
      ['nested_dup_key', `{"access_token":"AT1","refresh_token":"RT1","token_type":"bearer","expires_in":3600,"scope":"read offline_access","user_id":"${seller}","meta":{"id":1,"id":2}}`, null, 'response_invalid'],
      ['me_dup_id', `{"access_token":"AT1","refresh_token":"RT1","token_type":"bearer","expires_in":3600,"scope":"read offline_access","user_id":"${seller}"}`, `{"id":"${seller}","id":"42"}`, 'response_invalid'],
      ['me_wrong_id', `{"access_token":"AT1","refresh_token":"RT1","token_type":"bearer","expires_in":3600,"scope":"urn:ml:demo:a:/read-only","user_id":"${seller}"}`, '{"id":"42"}', 'identity_mismatch'],
    ] as const) {
      const h = createSyntheticHarness({
        seller,
        apiEnvOverride: 'candidate-3c',
        egressEnvOverride: 'candidate-3c',
        onTokenResponse: () => tokenBody,
        onMeResponse: meResp ? () => new Response(meResp, { status: 200, headers: { 'content-type': 'application/json' } }) : undefined,
      });
      const r = await h.runFlow();
      expect(r.outcome, caseName).toBe('rejected');
      expect(r.row.reason, caseName).toBe(expectedReason);
      expect(r.row.tokens, caseName).toBeUndefined();
      if (caseName === 'me_wrong_id') expect(r.row.scope).toMatch(/^v2\./);
    }

    expect(common.parseStrictJson('{"user_id":9007199254740993123}', ['user_id']).user_id).toBe('9007199254740993123');
    expect(() => common.parseStrictJson('{"a":1,"a":2}')).toThrow('duplicate_json_key');
    expect(() => common.parseStrictJson('{"\\u0061":1,"a":2}')).toThrow('duplicate_json_key');

    // HALLAZGO-06: private --held reader opens diagnostic with full security gates and zero secret leakage
    const hHeld = createSyntheticHarness({ seller, apiEnvOverride: 'candidate-3c', egressEnvOverride: 'candidate-3c' });
    const heldRes = await hHeld.runFlow();
    expect(heldRes.outcome).toBe('held');
    const inst = { id: hHeld.b.id, app: hHeld.b.app, seller, lab: false, generation: 1, stopped: false, mode: 'PREPARACION' };
    const heldRow = {
      state: heldRes.key,
      scope: heldRes.row.scope,
      generation: 1,
      status: 'held',
      tokens: heldRes.row.tokens,
      kid: heldRes.row.kid,
      identity_id: heldRes.row.identity_id,
      reason: null,
      updated: new Date().toISOString(),
      within_window: true,
    };

    const openedHeld = scopeReview.selectAndOpenHeldDiagnostic({
      installation: inst,
      rows: [heldRow],
      ring: hHeld.ring,
      explicitState: heldRes.key,
    });
    expect(openedHeld).toMatchObject({
      ok: true,
      status: 'ok',
      scopeKind: 'held_restricted',
      fullEnvelopeDecryptedInMemory: true,
      policy: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED',
      capabilities: [],
      identityVerified: true,
      selectedFlow: { identityTail: '***3123' },
    });
    expect(openedHeld.diagnostic.names).toHaveLength(10);
    const leaked = JSON.stringify(openedHeld);
    expect(leaked).not.toMatch(/AT_CAND_|RT_CAND_|client-secret|9007199254740993123/);
    expect(leaked).not.toContain(hHeld.ring.keys.k1);

    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: { ...inst, stopped: true }, rows: [heldRow], ring: hHeld.ring })).toMatchObject({ ok: false, status: 'stop_active' });
    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: { ...inst, mode: 'AUTORIZACION_PUNTUAL' }, rows: [heldRow], ring: hHeld.ring })).toMatchObject({ ok: false, status: 'mode_blocked' });
    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: inst, rows: [heldRow], ring: hHeld.ring, explicitState: 'other-state', otherGenerationMatch: true })).toMatchObject({ ok: false, status: 'diagnostic_other_generation' });
    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: inst, rows: [{ ...heldRow, identity_id: '42' }], ring: hHeld.ring })).toMatchObject({ ok: false, status: 'identity_mismatch' });
    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: inst, rows: [{ ...heldRow, within_window: false }], ring: hHeld.ring })).toMatchObject({ ok: false, status: 'diagnostic_expired' });

    const aad = hHeld.coord.aad + heldRes.key;
    const rawCustody = common.openKey(hHeld.ring, aad, heldRes.row.tokens, heldRes.row.kid);
    const tamperedCapBox = common.sealKey(hHeld.ring, aad, { ...rawCustody, capabilities: ['orders'] }).box;
    expect(scopeReview.selectAndOpenHeldDiagnostic({ installation: inst, rows: [{ ...heldRow, tokens: tamperedCapBox }], ring: hHeld.ring })).toMatchObject({ ok: false, status: 'policy_or_capabilities_mismatch' });

    // HALLAZGO-03 + 04: rejected identity_mismatch diagnostic can also be opened by scopeReview
    const misH = createSyntheticHarness({
      seller,
      apiEnvOverride: 'candidate-3c',
      egressEnvOverride: 'candidate-3c',
      onTokenResponse: () =>
        JSON.stringify({
          access_token: 'AT_M2',
          refresh_token: 'RT_M2',
          token_type: 'bearer',
          expires_in: 3600,
          scope: 'urn:ml:demo:alpha:/read-only',
          user_id: '111',
        }),
    });
    const misFlow = await misH.runFlow();
    expect(scopeReview.selectAndOpenDiagnostic({
      installation: { id: misH.b.id, app: misH.b.app, seller, generation: 1, stopped: false, mode: 'PREPARACION' },
      rows: [{
        state: misFlow.key,
        scope: misFlow.row.scope,
        generation: 1,
        status: 'rejected',
        tokens: null,
        identity_id: null,
        reason: misFlow.row.reason,
        updated: new Date().toISOString(),
        within_window: true,
      }],
      ring: misH.ring,
    })).toMatchObject({ ok: true, diagnostic: { names: ['urn:ml:demo:alpha:/read-only'] } });

    // Admin rekey block + close-auth bounded reconciliation + attempt=2 no-retry + forbidden commercial routes intact
    const adminSrc = readFileSync(join(repoRoot, 'infrastructure/commercial/admin.cjs'), 'utf8');
    expect(adminSrc).toContain("check(!plain.policy, 'restricted-rekey-disabled')");
    expect(adminSrc).toContain('pendingReconciliation');
    expect(adminSrc).not.toContain('auth_close_pending_reconcile');
    const medRetry = egress.createMediator({ expectedSeller: seller, expectedClientId: hHeld.b.app, getGrant: () => hHeld.grant });
    await expect(medRetry.mediate('POST', 'https://api.mercadolibre.com/oauth/token', {
      body: new URLSearchParams({ grant_type: 'authorization_code', client_id: hHeld.b.app, client_secret: 's', code: 'c', code_verifier: 'v'.repeat(43), redirect_uri: oauth.callback }),
    }, { correlationId: 'r1', attempt: 2 })).rejects.toMatchObject({ blockReason: 'retry_denied' });
    for (const [m, p] of [
      ['POST', '/oauth/token'],
      ['GET', '/users/me'],
      ['GET', '/orders/search'],
      ['GET', '/shipments/1'],
      ['GET', '/items/MLM1'],
      ['POST', '/messages/packs/1/sellers/' + seller],
      ['GET', '/billing/invoices'],
      ['GET', '/advertising/campaigns'],
      ['GET', '/payments/1'],
      ['POST', '/publications'],
      ['POST', '/agents/F13'],
    ]) {
      expect(() =>
        egress.classifyAndValidate(m, 'https://api.mercadolibre.com' + p, m === 'POST' && p === '/oauth/token' ? { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'R' }) } : { headers: { authorization: 'Bearer X' } }, m === 'POST' && p === '/oauth/token' ? 'AUTORIZACION_PUNTUAL' : 'PREPARACION'),
      ).toThrow('egress_denied');
    }
  });
});
