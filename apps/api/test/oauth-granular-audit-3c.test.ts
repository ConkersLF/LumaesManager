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
const { presentQuarantineView } = req(join(repoRoot, 'infrastructure/commercial/server.cjs'));

interface MutableFlowRow {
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

function createOAuthFlowDb(seller: string, windowId: string) {
  let tokenCalls = 0;
  let consumeCalls = 0;
  const flows = new Map<string, MutableFlowRow>();
  const auditRows: unknown[][] = [];

  const db = {
    query: async (sql: string, args: unknown[] = []) => {
      if (sql.includes('INSERT INTO api_audit')) {
        auditRows.push(args);
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('consume_egress_call')) {
        consumeCalls++;
        const op = String(args[1] || '');
        if (op === 'oauth_exchange' && tokenCalls === 0) {
          tokenCalls++;
          return { rows: [{ allowed: true, block_reason: null }] };
        }
        return { rows: [{ allowed: false, block_reason: 'window_call_limit' }] };
      }
      if (sql.startsWith('SELECT stopped,mode,generation') || sql.startsWith('SELECT generation,mode FROM installation')) {
        return { rows: [{ generation: 1, mode: 'AUTORIZACION_PUNTUAL', stopped: false, seller }] };
      }
      if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
        return {
          rows: [{ window_id: windowId, generation: 1, seller, status: 'active', expires_at: new Date(Date.now() + 60000) }],
        };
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
        const row = flows.get(args[0] as string)!;
        if (!row || row.status !== 'returned') return { rows: [], rowCount: 0 };
        row.status = 'exchanging';
        return { rows: [row], rowCount: 1 };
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

  return { db, flows, auditRows, getConsumeCalls: () => consumeCalls };
}

describe('F10.2B.3B.3C · remediación integral de seguridad, diagnóstico, clasificación y rotación (testing)', () => {
  it('mantiene invariante validateOAuthScopes ante todas las categorías clásicas, granulares, MP, duplicados y rechazos', () => {
    const cases: Array<[unknown, { ok: boolean; reason: string | null; canonical?: string; duplicate?: boolean }]> = [
      ['read offline_access', { ok: true, reason: null, canonical: 'offline_access read', duplicate: false }],
      ['offline_access read write', { ok: true, reason: null, canonical: 'offline_access read write', duplicate: false }],
      ['read read offline_access', { ok: true, reason: null, canonical: 'offline_access read', duplicate: true }],
      ['read write', { ok: false, reason: 'scope_missing' }],
      ['read', { ok: false, reason: 'scope_missing' }],
      ['offline_access', { ok: false, reason: 'scope_missing' }],
      ['read urn:ml:demo:alpha:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['read offline_access urn:ml:demo:alpha:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['read offline_access urn:mp:pay:wallet:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['URN:MP:pay:x:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['urn:ml:orders:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['urn:ml:mktp:orders:sub:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['urn:ml:mktp:orders:read', { ok: false, reason: 'scope_unexpected' }],
      ['read offline_access urn:ml:demo:a:/read-only urn:ml:demo:a:/read-only', { ok: false, reason: 'scope_unexpected' }],
      ['read\nurn:ml:demo:alpha:/read-only', { ok: false, reason: 'scope_invalid_format' }],
      ['   ', { ok: false, reason: 'scope_empty' }],
      [undefined, { ok: false, reason: 'scope_omitted' }],
      [null, { ok: false, reason: 'scope_invalid_type' }],
      ['x'.repeat(2048), { ok: false, reason: 'scope_unexpected' }],
      ['x'.repeat(2049), { ok: false, reason: 'scope_too_long' }],
    ];

    for (const [input, expected] of cases) {
      const actual = policy.validateOAuthScopes(input);
      expect(actual.ok).toBe(expected.ok);
      expect(actual.reason).toBe(expected.reason);
      if (expected.ok) {
        expect(actual.canonical).toBe(expected.canonical);
        expect(actual.duplicate).toBe(expected.duplicate);
      } else {
        expect(actual.scopes).toEqual([]);
      }
    }
  });

  it('bloquea en egress.createMediator(enforceWindowDb:true) scopes granulares o MP sin vincular boundTokens y rechaza /users/me posterior', async () => {
    for (const badScope of [
      'read write offline_access urn:ml:mktp:orders-shipments:/read-only',
      'read offline_access urn:mp:pay:wallet:/read-only',
      'read offline_access urn:ml:mktp:invented:/read-write',
    ]) {
      const id = randomUUID();
      const pkce = common.random();
      const ring = { active: 'k1', keys: { k1: common.random() } };
      const seller = '9007199254740993123';
      const windowId = randomUUID();
      const b = { id, app: '1932960715884204', seller, lab: false, pkce, ring };
      const session = common.random();
      const csrf = common.random();
      const ticket = common.random();

      let meCalls = 0;
      const { db, flows, auditRows, getConsumeCalls } = createOAuthFlowDb(seller, windowId);
      const grant = { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000, seller, lab: false, session, csrf, ticket, windowId };
      const outerMediator = egress.createMediator({
        db,
        installationId: id,
        expectedSeller: seller,
        expectedClientId: '1932960715884204',
        enforceWindowDb: true,
        getGrant: () => grant,
        transport: async (url: string, reqOpts: { method: string }) => {
          if (reqOpts.method === 'POST') {
            return Response.json({
              access_token: 'AT_GRANULAR_BLOCKED',
              refresh_token: 'RT_GRANULAR_BLOCKED',
              token_type: 'bearer',
              expires_in: 21600,
              scope: badScope,
              user_id: seller,
            });
          }
          meCalls++;
          throw new Error('Unexpected upstream call to ' + url);
        },
      });

      const coord = oauth.coordinator(
        db,
        b,
        'test-client-secret-placeholder',
        (url: string, opts: object, meta: object) => outerMediator.mediate('POST' === (opts as { method?: string }).method ? 'POST' : 'GET', url, opts, meta),
        grant,
      );

      const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
      const begun = await coord.begin(actor);
      const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
      await coord.returned(new URLSearchParams({ state: begun.state, code: 'TG-CODE-AUDIT' }), prep.browser);

      expect(await coord.finish(begun.key, session)).toBe('rejected');
      const row = flows.get(begun.key)!;
      expect(row.reason).toBe('scope_unexpected');
      expect(row.tokens).toBeUndefined();
      expect(row.scope).toMatch(/^v2\.k1\./);
      expect(meCalls).toBe(0);
      expect(getConsumeCalls()).toBe(1);

      await expect(
        outerMediator.mediate(
          'GET',
          'https://api.mercadolibre.com/users/me',
          { headers: { authorization: 'Bearer AT_GRANULAR_BLOCKED' } },
          { windowId, correlationId: 'replay-check', attempt: 1 },
        ),
      ).rejects.toThrow('egress_denied');

      const blockedMeRow = auditRows.find(r => r[0] === 'users_me');
      expect(blockedMeRow?.[5]).toBe('token_binding_mismatch');
      expect(meCalls).toBe(0);
    }
  });

  it('sella inventario cifrado también ante scope_missing sin tokens ni /users/me y devuelve null en entradas malformadas/largas', async () => {
    const id = randomUUID();
    const pkce = common.random();
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const seller = '9007199254740993123';
    const windowId = randomUUID();
    const { db, flows } = createOAuthFlowDb(seller, windowId);
    let meCalls = 0;

    const session = common.random();
    const csrf = common.random();
    const grant = { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000, seller, lab: false, session, csrf, ticket: common.random(), windowId };
    const coord = oauth.coordinator(
      db,
      { id, app: '1932960715884204', seller, lab: false, pkce, ring },
      'secret',
      async (_u: string, reqOpts: { method: string }) => {
        if (reqOpts.method === 'POST') {
          return Response.json({
            access_token: 'AT_MISSING',
            refresh_token: 'RT_MISSING',
            token_type: 'bearer',
            expires_in: 3600,
            scope: 'read write',
            user_id: seller,
          });
        }
        meCalls++;
        return Response.json({ id: seller });
      },
      grant,
    );

    const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
    const begun = await coord.begin(actor);
    const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
    await coord.returned(new URLSearchParams({ state: begun.state, code: 'CODE' }), prep.browser);

    const warnLines: string[] = [];
    const origWarn = console.warn;
    console.warn = (...parts: unknown[]) => warnLines.push(parts.map(String).join(' '));
    try {
      expect(await coord.finish(begun.key, session)).toBe('rejected');
    } finally {
      console.warn = origWarn;
    }

    const saved = flows.get(begun.key)!;
    expect(meCalls).toBe(0);
    expect(saved.reason).toBe('scope_missing');
    expect(saved.tokens).toBeUndefined();
    expect(saved.scope).toMatch(/^v2\.k1\./);
    const opened = policy.review(ring, `${id}|1932960715884204|${seller}|1|${begun.key}`, saved.scope);
    expect(opened.summary).toMatchObject({ syntax_valid: true, read: true, write: true, offline_access: false });
    expect(opened.names).toEqual([]);
    expect(warnLines).toHaveLength(1);
    expect(JSON.parse(warnLines[0])).toMatchObject({ event: 'oauth_scope', reason: 'scope_missing', read: true, write: true, offline_access: false });

    expect(policy.summary('read\nFORGED')).toMatchObject({ syntax_valid: false, reason: 'scope_invalid_format' });
    expect(policy.summary('a'.repeat(2049))).toMatchObject({ syntax_valid: false, reason: 'scope_too_long', length: 2049 });
    expect(policy.inventory('a'.repeat(2049), ring, 'b', [])).toBeNull();
    expect(policy.inventory('read\nFORGED', ring, 'b', [])).toBeNull();
  });

  it('corrige H-03 en summary(): clasifica URN con variantes de segmentos/sufijos/mayúsculas e indicadores urn:mp: sin habilitar nada', () => {
    const ring = { active: 'k1', keys: { k1: common.random() } };

    // Repeated URN
    const dupUrn = 'read offline_access urn:ml:demo:alpha:/read-only urn:ml:demo:alpha:/read-only';
    expect(policy.summary(dupUrn)).toMatchObject({ syntax_valid: true, duplicate: true, count: 4, unique: 3, ml: 1, ro: 1, malformed: 0 });
    const dupReview = policy.review(ring, 'bind-dup', policy.inventory(dupUrn, ring, 'bind-dup', []));
    expect(dupReview.names).toEqual(['urn:ml:demo:alpha:/read-only']);
    expect(dupReview.fingerprints).toEqual([]);

    // Mixed ML + MP
    const mixedMp = 'read offline_access urn:ml:demo:a:/read-only urn:mp:pay:b:/read-write';
    expect(policy.summary(mixedMp)).toMatchObject({ ml: 1, mp: 1, mp_indicator: true, ro: 1, rw: 1, unique: 4 });
    const mpMinimized = policy.review(ring, 'bind-mp', policy.inventory(mixedMp, ring, 'bind-mp', []));
    expect(mpMinimized.names).toEqual(['urn:ml:demo:a:/read-only']);
    expect(mpMinimized.fingerprints).toHaveLength(1);
    expect(JSON.stringify(mpMinimized.names)).not.toContain('urn:mp:');

    // Non-3-segment / variant suffix / uppercase URN classification fixes
    const variants = 'read offline_access urn:ml:orders:/read-only urn:ml:mktp:orders:sub:/read-only urn:ml:mktp:orders:read';
    expect(policy.summary(variants)).toMatchObject({
      syntax_valid: true, ml: 0, ml_variant: 3, urn_variant: 3, malformed: 3, unique: 5,
    });
    const varReview = policy.review(ring, 'bind-var', policy.inventory(variants, ring, 'bind-var', []));
    expect(varReview.names).toEqual([]);
    expect(varReview.fingerprints).toHaveLength(3);

    expect(policy.summary('URN:MP:pay:x:/read-only')).toMatchObject({
      mp: 1, mp_indicator: true, malformed: 1, urn_variant: 1, case_variant: 1, opaque: 0,
    });
    expect(policy.summary('urn:mp:bad::/read-only')).toMatchObject({
      mp: 1, mp_indicator: true, malformed: 1, urn_variant: 1,
    });
    expect(policy.summary('urn:other:svc:item:/read-only')).toMatchObject({ other: 1, ro: 1, mp: 0 });
    const otherRev = policy.review(ring, 'bind-other', policy.inventory('urn:other:svc:item:/read-only', ring, 'bind-other', []));
    expect(otherRev.names).toEqual([]);
    expect(otherRev.fingerprints).toHaveLength(1);
  });

  it('corrige H-02: protege fragmentos de secretos, variaciones de capitalización, parámetros omitidos/inválidos y payloads de alta entropía', () => {
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const lowerSecret = 'clientsec0123456789abcdef';
    const mixedSecret = 'TG_CodeVerifier_AbC123456XYZ';

    // Exact 2048 vs 2049 boundary
    const at2048 = 'x'.repeat(2048);
    expect(policy.inventory(at2048, ring, 'b2048', [])).toMatch(/^v2\.k1\./);
    expect(policy.inventory('x'.repeat(2049), ring, 'b2049', [])).toBeNull();

    // Omitted excluded defaults cleanly to [] without TypeError
    const noEx = policy.review(ring, 'bind-noex', policy.inventory('read offline_access urn:ml:demo:bravo:/read-only', ring, 'bind-noex'));
    expect(noEx.names).toEqual(['urn:ml:demo:bravo:/read-only']);

    // Empty/whitespace entries in excluded must NOT break or match normal URNs
    const withEmpties = policy.review(
      ring,
      'bind-emp',
      policy.inventory('read offline_access urn:ml:demo:bravo:/read-only', ring, 'bind-emp', ['', '   ', null, 123]),
    );
    expect(withEmpties.names).toEqual(['urn:ml:demo:bravo:/read-only']);

    // Invalid non-array excluded triggers fail-closed redaction (names=[])
    const invalidEx = policy.review(
      ring,
      'bind-inv',
      policy.inventory('read offline_access urn:ml:demo:bravo:/read-only', ring, 'bind-inv', { not: 'an-array' }),
    );
    expect(invalidEx.names).toEqual([]);
    expect(invalidEx.fingerprints).toHaveLength(1);
    expect(invalidEx.minimized).toBe(1);

    // Protects full secret, fragments (>= 6 chars prefix/middle/suffix), and case-insensitive matches
    const probeScopes = [
      'read offline_access urn:ml:demo:' + lowerSecret + ':/read-only',
      'read offline_access urn:ml:demo:' + lowerSecret.slice(0, 12) + ':/read-only',
      'read offline_access urn:ml:demo:' + lowerSecret.slice(8, 16) + ':/read-only',
      'read offline_access urn:ml:demo:codeverifier:/read-only',
      'read offline_access urn:ml:demo:abc123456xyz:/read-only',
      'read offline_access urn:ml:demo:seller-900719925474:/read-only',
      'read offline_access urn:ml:demo:a1b2c3d4e5f67890abcd:/read-only',
      'read offline_access urn:ml:demo:safe-orders-scope:/read-only',
    ].join(' ');

    const reviewed = policy.review(
      ring,
      'bind-frag',
      policy.inventory(probeScopes, ring, 'bind-frag', [lowerSecret, mixedSecret, 'ALPH']),
    );
    expect(reviewed.names).toEqual(['urn:ml:demo:safe-orders-scope:/read-only']);
    expect(reviewed.fingerprints).toHaveLength(7);
    expect(reviewed.minimized).toBe(7);
    expect(JSON.stringify(reviewed)).not.toMatch(/clientsec|codeverifier|abc123|900719|a1b2c3/);

    // Case-insensitive short excluded marker ('ALPH' catches 'alpha' while keeping 'bravo')
    const shortEx = policy.review(
      ring,
      'bind-short',
      policy.inventory('read offline_access urn:ml:demo:alpha:/read-only urn:ml:demo:bravo:/read-only', ring, 'bind-short', ['ALPH']),
    );
    expect(shortEx.names).toEqual(['urn:ml:demo:bravo:/read-only']);
    expect(shortEx.fingerprints).toHaveLength(1);
  });

  it('conserva compatibilidad versionada con sobres históricos scopes-3a-v1 y rechaza alteración/caducidad/binding/llave', () => {
    const k1 = common.random();
    const k2 = common.random();
    const ringBoth = { active: 'k1', keys: { k1, k2 } };
    const ringOnlyK2 = { active: 'k2', keys: { k2 } };
    const binding = `${randomUUID()}|1932960715884204|9007199254740993123|1|${common.random()}`;
    const raw = 'read offline_access urn:ml:demo:alpha:/read-only';

    // New envelope uses scopes-3c-v1
    const box3c = policy.inventory(raw, ringBoth, binding, []);
    expect(policy.review(ringBoth, binding, box3c).version).toBe('scopes-3c-v1');

    // Legacy scopes-3a-v1 envelope remains readable cleanly
    const legacyPayload = {
      version: 'scopes-3a-v1',
      summary: policy.summary(raw),
      names: ['urn:ml:demo:alpha:/read-only'],
      fingerprints: [],
      set: '0'.repeat(64),
      until: Date.now() + 60000,
    };
    const box3a = common.sealKey(ringBoth, 'scopes-3a-v1|' + binding, legacyPayload).box;
    expect(policy.review(ringBoth, binding, box3a).version).toBe('scopes-3a-v1');

    // Tampered version/AAD/tag/kid/until/names still fail closed
    const parts = box3c.split('.');
    expect(() => policy.review(ringBoth, binding, ['v2', 'k2', parts[2], parts[3], parts[4]].join('.'))).toThrow();
    expect(() => policy.review(ringBoth, binding, 'v1.' + parts.slice(2).join('.'))).toThrow('closed');
    const badTag = parts[4].slice(0, -1) + (parts[4].endsWith('A') ? 'B' : 'A');
    expect(() => policy.review(ringBoth, binding, [parts[0], parts[1], parts[2], parts[3], badTag].join('.'))).toThrow();
    expect(() => policy.review(ringBoth, binding + 'x', box3c)).toThrow('closed');
    expect(() => policy.review(ringBoth, binding.replace('|1|', '|2|'), box3c)).toThrow('closed');
    expect(() => policy.review(ringOnlyK2, binding, box3c)).toThrow('missing-key');

    const expiredBox = common.sealKey(ringBoth, 'scopes-3c-v1|' + binding, { ...legacyPayload, version: 'scopes-3c-v1', until: 1 }).box;
    expect(() => policy.review(ringBoth, binding, expiredBox)).toThrow('expired');

    const forgedNames = common.sealKey(ringBoth, 'scopes-3c-v1|' + binding, {
      ...legacyPayload,
      version: 'scopes-3c-v1',
      names: ['arbitrary-unvalidated-text'],
    }).box;
    expect(() => policy.review(ringBoth, binding, forgedNames)).toThrow('closed');
  });

  it('corrige H-04 en scope-review: distingue último rechazo, recupera diagnóstico anterior válido, detecta corruptos/expirados/otra generación y exige PREPARACION sin STOP', () => {
    const id = randomUUID();
    const app = '1932960715884204';
    const seller = '9007199254740993123';
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const inst = { id, app, seller, generation: 2, stopped: false, mode: 'PREPARACION' };

    const stOldValid = common.random();
    const stNewNull = common.random();
    const stCorrupt = common.random();
    const stExpired = common.random();

    const makeBox = (st: string, gen = 2, untilOffset = 86400000) => {
      const bind = [id, app, seller, gen, st].join('|');
      const box = policy.inventory('read offline_access urn:ml:demo:alpha:/read-only', ring, bind, []);
      if (untilOffset <= 0) {
        const opened = policy.review(ring, bind, box);
        return common.sealKey(ring, opened.version + '|' + bind, { ...opened, until: Date.now() + untilOffset }).box;
      }
      return box;
    };

    const validOldRow = {
      state: stOldValid, scope: makeBox(stOldValid), generation: 2, status: 'rejected',
      tokens: null, identity_id: null, reason: 'scope_unexpected', updated: '2026-12-20T10:00:00Z', within_window: true,
    };
    const newNullRow = {
      state: stNewNull, scope: null, generation: 2, status: 'rejected',
      tokens: null, identity_id: null, reason: 'scope_invalid_format', updated: '2026-12-20T11:00:00Z', within_window: true,
    };

    // Latest rejection is scope=NULL, recovers prior valid diagnostic while reporting latestRejection honestly
    const recovered = scopeReview.selectAndOpenDiagnostic({
      installation: inst,
      rows: [newNullRow, validOldRow],
      ring,
    });
    expect(recovered.ok).toBe(true);
    expect(recovered.status).toBe('ok');
    expect(recovered.fallbackFromEarlierRejection).toBe(true);
    expect(recovered.latestRejection).toMatchObject({ statePrefix: stNewNull.slice(0, 12), reason: 'scope_invalid_format', hasScope: false });
    expect(recovered.selectedRejection).toMatchObject({ statePrefix: stOldValid.slice(0, 12), reason: 'scope_unexpected', hasScope: true });
    expect(recovered.diagnostic.names).toEqual(['urn:ml:demo:alpha:/read-only']);

    // Corrupt newest diagnostic fails closed (never falls back silently past corrupt row)
    const corruptRow = { ...validOldRow, state: stCorrupt, scope: makeBox(stCorrupt).slice(0, -4) + 'AAAA', updated: '2026-12-20T12:00:00Z' };
    expect(scopeReview.selectAndOpenDiagnostic({ installation: inst, rows: [corruptRow, validOldRow], ring })).toMatchObject({
      ok: false, status: 'diagnostic_corrupt',
    });

    // Expired by SQL window or envelope TTL
    expect(scopeReview.selectAndOpenDiagnostic({
      installation: inst,
      rows: [{ ...validOldRow, within_window: false }],
      ring,
    })).toMatchObject({ ok: false, status: 'diagnostic_expired' });
    expect(scopeReview.selectAndOpenDiagnostic({
      installation: inst,
      rows: [{ ...validOldRow, state: stExpired, scope: makeBox(stExpired, 2, -1000) }],
      ring,
    })).toMatchObject({ ok: false, status: 'diagnostic_expired' });

    // Other generation (never auto-selected; explicit state returns diagnostic_other_generation)
    expect(scopeReview.selectAndOpenDiagnostic({
      installation: inst,
      rows: [{ ...validOldRow, generation: 1, scope: makeBox(stOldValid, 1) }],
      ring,
    })).toMatchObject({ ok: false, status: 'diagnostic_absent' });
    expect(scopeReview.selectAndOpenDiagnostic({
      installation: inst,
      rows: [],
      otherGenerationMatch: true,
      explicitState: stOldValid,
      ring,
    })).toMatchObject({ ok: false, status: 'diagnostic_other_generation' });

    // Mode and STOP gates enforced
    expect(scopeReview.selectAndOpenDiagnostic({ installation: { ...inst, mode: 'AUTORIZACION_PUNTUAL' }, rows: [validOldRow], ring })).toMatchObject({
      ok: false, status: 'mode_blocked',
    });
    expect(scopeReview.selectAndOpenDiagnostic({ installation: { ...inst, stopped: true }, rows: [validOldRow], ring })).toMatchObject({
      ok: false, status: 'stop_active',
    });
    expect(scopeReview.selectAndOpenDiagnostic({ installation: null, rows: [validOldRow], ring })).toMatchObject({
      ok: false, status: 'installation_mismatch',
    });

    const serverSrc = readFileSync(join(repoRoot, 'infrastructure/commercial/server.cjs'), 'utf8');
    expect(serverSrc).not.toContain('scope-review');
  });

  it('impide usar inventario diagnóstico para autorizar flujos rechazados y mantiene bloqueados PREPARACION, refresh_token y endpoints F13/comerciales', async () => {
    const seller = '9007199254740993123';
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const diagBox = policy.inventory('read write offline_access urn:ml:mktp:orders-shipments:/read-write', ring, 'diag-bind', []);

    expect(
      presentQuarantineView(
        { stopped: false, mode: 'PREPARACION', seller },
        { status: 'rejected', reason: 'scope_unexpected', scope: diagBox, identity_id: null },
        'PREPARACION',
      ),
    ).toMatchObject({ title: 'Error', connectDisabled: true });

    expect(() =>
      egress.classifyAndValidate(
        'POST',
        'https://api.mercadolibre.com/oauth/token',
        {
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: '1932960715884204',
            client_secret: 'secret',
            code: 'code',
            code_verifier: 'v'.repeat(43),
            redirect_uri: oauth.callback,
          }),
        },
        'PREPARACION',
      ),
    ).toThrow('egress_denied');

    let prepBlockReason: string | undefined;
    try {
      egress.classifyAndValidate(
        'GET',
        'https://api.mercadolibre.com/users/me',
        { headers: { authorization: 'Bearer TEST_TOKEN' } },
        'PREPARACION',
      );
    } catch (err) {
      prepBlockReason = (err as { blockReason?: string }).blockReason;
    }
    expect(prepBlockReason).toBe('mode_blocked');

    let refreshReason: string | undefined;
    try {
      egress.classifyAndValidate(
        'POST',
        'https://api.mercadolibre.com/oauth/token',
        { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'RT_1' }) },
        'AUTORIZACION_PUNTUAL',
      );
    } catch (err) {
      refreshReason = (err as { blockReason?: string }).blockReason;
    }
    expect(refreshReason).toBe('refresh_blocked');

    for (const [method, path] of [
      ['GET', '/orders/search'],
      ['GET', '/orders/123'],
      ['GET', '/shipments/456'],
      ['GET', '/shipments/456/orders'],
      ['GET', '/items/MLM1'],
      ['GET', '/messages/packs/1/sellers/' + seller],
      ['POST', '/messages/packs/1/sellers/' + seller],
      ['GET', '/billing/invoices'],
      ['GET', '/advertising/campaigns'],
      ['GET', '/payments/999'],
      ['POST', '/publications'],
      ['GET', '/missed_feeds'],
      ['GET', '/applications/1932960715884204'],
      ['POST', '/agents/F13'],
    ]) {
      let reason: string | undefined;
      try {
        egress.classifyAndValidate(
          method,
          'https://api.mercadolibre.com' + path,
          { headers: { authorization: 'Bearer AT_1' } },
          'AUTORIZACION_PUNTUAL',
        );
      } catch (err) {
        reason = (err as { blockReason?: string }).blockReason;
      }
      expect(reason).toBe('route_denied');
    }
  });
});
