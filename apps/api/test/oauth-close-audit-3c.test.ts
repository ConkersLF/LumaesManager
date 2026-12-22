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
const oauth = req(join(repoRoot, 'infrastructure/commercial/oauth.cjs'));
const egress = req(join(repoRoot, 'infrastructure/commercial/egress.cjs'));

interface WindowState {
  window_id: string;
  generation: number;
  seller: string;
  status: string;
  close_reason: string | null;
  token_calls: number;
  me_calls: number;
  expires_at: Date;
}

interface CloseFlowRow {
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

function createCloseAuditHarness(opts: {
  verifyPolicySymmetry?: () => Promise<void>;
  onTokenResponse?: () => string;
  onMeResponse?: () => Response;
  onBeforePersistHeld?: () => void;
}) {
  const id = randomUUID();
  const app = '1932960715884204';
  const seller = '9007199254740993123';
  const pkce = common.random();
  const ring = { active: 'k1', keys: { k1: common.random() } };
  const windowId = randomUUID();
  const session = common.random();
  const csrf = common.random();
  const ticket = common.random();
  const flows = new Map<string, CloseFlowRow>();
  let instStopped = false;
  let instMode = 'AUTORIZACION_PUNTUAL';
  let generation = 1;
  let upstreamCalls = 0;

  const win: WindowState = {
    window_id: windowId,
    generation: 1,
    seller,
    status: 'active',
    close_reason: null,
    token_calls: 0,
    me_calls: 0,
    expires_at: new Date(Date.now() + 120000),
  };

  const grant = {
    mode: 'AUTORIZACION_PUNTUAL',
    generation: 1,
    expires: Date.now() + 120000,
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
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('consume_egress_call')) {
        const [wid, op, , , , corr] = args as [string, string, string, number, string, string?];
        if (wid !== win.window_id) return { rows: [], rowCount: 0 };
        if (corr && (!win.close_reason || win.close_reason.slice(0, 29) !== 'flow:' + corr)) {
          return { rows: [], rowCount: 0 };
        }
        if (win.status !== 'active') return { rows: [{ allowed: false, block_reason: 'window_inactive' }], rowCount: 1 };
        if (win.expires_at.getTime() <= Date.now()) {
          win.status = 'expired';
          win.close_reason = 'ttl_expired';
          return { rows: [{ allowed: false, block_reason: 'grant_expired' }], rowCount: 1 };
        }
        if (op === 'oauth_exchange' && win.token_calls === 0) {
          win.token_calls++;
          return { rows: [{ allowed: true, block_reason: null }], rowCount: 1 };
        }
        if (op === 'users_me' && win.token_calls === 1 && win.me_calls === 0) {
          win.me_calls++;
          return { rows: [{ allowed: true, block_reason: null }], rowCount: 1 };
        }
        return { rows: [{ allowed: false, block_reason: 'window_call_limit' }], rowCount: 1 };
      }
      if (sql.startsWith('SELECT stopped,mode,generation')) {
        return { rows: [{ stopped: instStopped, mode: instMode, generation, seller }], rowCount: 1 };
      }
      if (sql.startsWith('SELECT generation,mode FROM installation')) {
        if (instStopped) return { rows: [], rowCount: 0 };
        return { rows: [{ generation, mode: instMode }], rowCount: 1 };
      }
      if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
        if (win.status !== 'active' || win.expires_at.getTime() <= Date.now()) return { rows: [], rowCount: 0 };
        return { rows: [win], rowCount: 1 };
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
      if (sql.includes('WITH claim AS') && sql.includes("SET status='exchanging'")) {
        const [st, sessHash, wid] = args as [string, string, string];
        const row = flows.get(st);
        if (
          instStopped ||
          instMode !== 'AUTORIZACION_PUNTUAL' ||
          wid !== win.window_id ||
          win.status !== 'active' ||
          win.close_reason !== null ||
          win.token_calls !== 0 ||
          win.expires_at.getTime() <= Date.now() ||
          !row ||
          row.session_hash !== sessHash ||
          row.status !== 'returned'
        ) {
          return { rows: [], rowCount: 0 };
        }
        win.close_reason = 'flow:' + st;
        row.status = 'exchanging';
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes("status='held'")) {
        opts.onBeforePersistHeld?.();
        const [st, box, kid, sc, ident] = args as [string, string, string, string, string];
        const row = flows.get(st);
        if (!row || row.status !== 'exchanging' || instStopped || row.generation !== generation) return { rows: [], rowCount: 0 };
        Object.assign(row, { tokens: box, kid, scope: sc, identity_id: ident, status: 'held', code: null, verifier: null, reason: null });
        return { rows: [{ state: st }], rowCount: 1 };
      }
      if (sql.includes('UPDATE flows SET status=$2,reason=$3')) {
        const [st, status, reason, diag] = args as [string, string, string, string | null];
        const row = flows.get(st);
        if (!row || row.status !== 'exchanging' || instStopped || row.generation !== generation) {
          return { rows: [], rowCount: 0 };
        }
        Object.assign(row, { status, reason, scope: diag, code: null, verifier: null });
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes('UPDATE auth_windows SET status=\'consumed\'')) {
        const [wid, reason] = args as [string, string?];
        if (wid === win.window_id && win.status === 'active') {
          win.status = 'consumed';
          win.close_reason = win.close_reason ?? reason ?? 'exchange_held';
        }
        return { rows: [], rowCount: 1 };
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
    getGrant: () => grant,
    transport: async (_url: string, reqOpts: { method: string }) => {
      upstreamCalls++;
      if (reqOpts.method === 'POST') {
        const raw = opts.onTokenResponse
          ? opts.onTokenResponse()
          : JSON.stringify({
              access_token: 'AT_CLOSE_3C_' + randomUUID(),
              refresh_token: 'RT_CLOSE_3C_' + randomUUID(),
              token_type: 'bearer',
              expires_in: 3600,
              scope: 'urn:ml:demo:alpha1:/read-only',
              user_id: seller,
            });
        return new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return opts.onMeResponse ? opts.onMeResponse() : Response.json({ id: seller });
    },
  });

  const coord = oauth.coordinator(
    db,
    { id, app, seller, lab: false, pkce, ring },
    'synth-client-secret',
    (url: string, reqOpts: { method: string }, meta: object) => mediator.mediate(reqOpts.method, url, reqOpts, meta),
    grant,
    null,
    opts.verifyPolicySymmetry ? { verifyPolicySymmetry: opts.verifyPolicySymmetry } : {},
  );

  async function runFlow() {
    const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
    const begun = await coord.begin(actor);
    const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
    await coord.returned(new URLSearchParams({ state: begun.state, code: 'CODE_3C_CLOSE' }), prep.browser);
    const outcome = await coord.finish(begun.key, session);
    return { outcome, flow: flows.get(begun.key)!, win };
  }

  return {
    win,
    flows,
    mediator,
    grant,
    getUpstreamCalls: () => upstreamCalls,
    triggerStop: () => {
      instStopped = true;
      instMode = 'DESHABILITADO';
      generation++;
      win.status = 'revoked';
      win.close_reason = 'emergency_stop';
      for (const f of flows.values()) {
        f.status = 'revoked';
        f.tokens = null;
        f.reason = 'stop';
      }
    },
    runFlow,
  };
}

describe('F10.2B.3B.3C · auditoría independiente cierre transaccional y conciliación', () => {
  it('Sección 11: egresos rechazan windowId no reclamado o correlationId distinto antes de consultar proveedor', async () => {
    const h = createCloseAuditHarness({});
    const postOpts = {
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: '1932960715884204',
        client_secret: 'synth-client-secret',
        code: 'C1',
        code_verifier: 'v'.repeat(43),
        redirect_uri: oauth.callback,
      }),
    };

    await expect(
      h.mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', postOpts, {
        windowId: h.win.window_id,
        correlationId: 'abc'.padEnd(24, 'x'),
      }),
    ).rejects.toMatchObject({ blockReason: 'window_denied' });

    h.win.close_reason = 'flow:aaaaabbbbbcccccdddddeeeeefffff00001111222233';
    await expect(
      h.mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', postOpts, {
        windowId: h.win.window_id,
        correlationId: 'WRONG_CORR_1234567890123',
      }),
    ).rejects.toMatchObject({ blockReason: 'window_denied' });

    await expect(
      h.mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', postOpts, {
        windowId: randomUUID(),
        correlationId: 'aaaaabbbbbcccccdddddeeee',
      }),
    ).rejects.toMatchObject({ blockReason: 'window_denied' });

    expect(h.win.token_calls).toBe(0);
    expect(h.win.me_calls).toBe(0);
    expect(h.getUpstreamCalls()).toBe(0);
  });

  it('Sección 13: distingue rechazo determinístico post-token vs rechazo pre-token tras reclamo CTE', async () => {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
    try {
      const hPost = createCloseAuditHarness({
        onMeResponse: () => Response.json({ id: '8888888888888' }),
      });
      const resPost = await hPost.runFlow();
      expect(resPost.outcome).toBe('rejected');
      expect(resPost.flow.status).toBe('rejected');
      expect(resPost.flow.reason).toBe('identity_mismatch');
      expect(resPost.win.token_calls).toBe(1);
      expect(resPost.win.me_calls).toBe(1);
      expect(resPost.win.close_reason).toBe('flow:' + resPost.flow.state);

      let symCount = 0;
      const hPre = createCloseAuditHarness({
        verifyPolicySymmetry: async () => {
          symCount++;
          if (symCount > 1) {
            const err = Error('policy_mismatch') as Error & { blockReason?: string };
            err.blockReason = 'policy_mismatch';
            throw err;
          }
        },
      });
      const resPre = await hPre.runFlow();
      expect(resPre.outcome).toBe('rejected');
      expect(resPre.flow.status).toBe('rejected');
      expect(resPre.flow.reason).toBe('policy_mismatch');
      expect(resPre.win.token_calls).toBe(0);
      expect(resPre.win.me_calls).toBe(0);
      expect(resPre.win.close_reason).toBe('flow:' + resPre.flow.state);
      // oauth.cjs:503 fija status='consumed' pese a token_calls=0, dejando la ventana en UNRESOLVED en admin.cjs
      expect(resPre.win.status).toBe('consumed');
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  });

  it('Sección 15 y 21: STOP bloquea persistencia tardía y la política OAuth permanece intacta', async () => {
    const prev = process.env.LUMAES_IDENTITY_REVIEW;
    process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
    try {
      const hStop = createCloseAuditHarness({
        onBeforePersistHeld: () => {
          hStop.triggerStop();
        },
      });
      const resStop = await hStop.runFlow();
      expect(resStop.outcome).toBe('uncertain');
      expect(resStop.flow.status).toBe('revoked');
      expect(resStop.flow.tokens).toBeNull();
      expect(resStop.win.close_reason).toBe('emergency_stop');

      delete process.env.LUMAES_IDENTITY_REVIEW;
      expect(policy.identityScope('urn:ml:demo:alpha1:/read-only')).toEqual({
        ok: false,
        reason: 'scope_unexpected',
        scopes: [],
      });
    } finally {
      if (prev === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = prev;
    }
  });

  it('Sección 20: verifica compose.commercial.close-3c.yaml sin activación automática, perfil egress explícito y paridad CT-03', () => {
    const closeYaml = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.close-3c.yaml'), 'utf8');
    const identityYaml = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.identity-3c.yaml'), 'utf8');
    for (const svc of ['provision', 'migrate', 'web', 'proxy', 'receiver', 'api', 'egress']) {
      expect(closeYaml).toContain(svc + ':');
    }
    expect(closeYaml).toContain('lumaescommercial:3c-close-03');
    expect(closeYaml).toMatch(/egress:\r?\n\s+image: lumaescommercial:3c-close-03\r?\n\s+profiles: \[egress\]/);
    expect(identityYaml).toMatch(/egress:\r?\n\s+image: lumaescommercial:3c-identity-remediacion-02\r?\n\s+profiles: \[egress\]/);
    expect(closeYaml).not.toContain('LUMAES_IDENTITY_REVIEW');

    const ctrlPs1 = readFileSync(join(repoRoot, 'scripts/commercial-control.ps1'), 'utf8');
    const bkpPs1 = readFileSync(join(repoRoot, 'scripts/commercial-backup.ps1'), 'utf8');
    const provPs1 = readFileSync(join(repoRoot, 'scripts/commercial-provision.ps1'), 'utf8');
    const serverCjs = readFileSync(join(repoRoot, 'infrastructure/commercial/server.cjs'), 'utf8');

    expect(ctrlPs1).toContain("if ($parity.Image -cne 'lumaescommercial:3c-close-03')");
    expect(ctrlPs1).toContain("if ($Action -ne 'CloseAuthWindow') { Assert-Drained (Read-DrainReport 'drain-status') }");
    expect(ctrlPs1).toContain('compose.commercial.close-3c.yaml');
    expect(bkpPs1).toContain('compose.commercial.close-3c.yaml');
    expect(provPs1).toContain('compose.commercial.close-3c.yaml');
    expect(provPs1).toContain("'UpdateSeller'");
    expect(serverCjs).toContain("'update-seller'");
  });

  it('UpdateSeller / set-seller: actualiza las 5 configs comerciales preservando marker/id/vault_kid y rechaza APP ID o egress', () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = req('node:fs') as typeof import('node:fs');
    const { tmpdir } = req('node:os') as typeof import('node:os');
    const provision = req(join(repoRoot, 'infrastructure/commercial/provision.cjs')) as {
      runSetSeller: (input: { seller: string }, root: string, opts: { strictPosix?: boolean; quiet?: boolean }) => {
        ok: boolean;
        changed: boolean;
        id: string;
        app: string;
        seller: string;
        client_deferred: boolean;
      };
      runCheckSeller: (root: string, opts: { strictPosix?: boolean; quiet?: boolean }) => {
        ok: boolean;
        id: string;
        app: string;
        seller: string;
      };
    };

    const dir = mkdtempSync(join(tmpdir(), 'lumaes-seller-'));
    const installId = randomUUID();
    const baseCfg = {
      version: 1,
      id: installId,
      lab: false,
      app: '1932960715884204',
      seller: '1932960715884204',
    };
    try {
      for (const role of ['admin', 'api', 'web', 'proxy', 'receiver']) {
        mkdirSync(join(dir, role));
      }
      writeFileSync(
        join(dir, 'admin/config'),
        JSON.stringify({ ...baseCfg, marker: 'm-fixed', vault_kid: 'k1', client_deferred: true }),
      );
      writeFileSync(
        join(dir, 'api/config'),
        JSON.stringify({ ...baseCfg, role: 'api', vault_kid: 'k1', client_deferred: true }),
      );
      writeFileSync(join(dir, 'web/config'), JSON.stringify({ ...baseCfg, role: 'web' }));
      writeFileSync(join(dir, 'proxy/config'), JSON.stringify({ ...baseCfg, role: 'proxy' }));
      writeFileSync(join(dir, 'receiver/config'), JSON.stringify({ ...baseCfg, role: 'receiver' }));

      // No acepta Seller igual a APP ID ni formatos inválidos
      expect(() => provision.runSetSeller({ seller: '1932960715884204' }, dir, { strictPosix: false, quiet: true })).toThrow();
      expect(() => provision.runSetSeller({ seller: '01234' }, dir, { strictPosix: false, quiet: true })).toThrow();
      expect(() => provision.runCheckSeller(dir, { strictPosix: false, quiet: true })).toThrow();

      // Actualiza las 5 configs a Seller ID real e idempotente en segunda ejecución
      const res = provision.runSetSeller({ seller: '663071879' }, dir, { strictPosix: false, quiet: true });
      expect(res).toEqual({
        ok: true,
        changed: true,
        id: installId,
        app: '1932960715884204',
        seller: '663071879',
        client_deferred: true,
      });
      const again = provision.runSetSeller({ seller: '663071879' }, dir, { strictPosix: false, quiet: true });
      expect(again.changed).toBe(false);
      expect(provision.runCheckSeller(dir, { strictPosix: false, quiet: true }).seller).toBe('663071879');

      const adminAfter = JSON.parse(readFileSync(join(dir, 'admin/config'), 'utf8'));
      expect(adminAfter.marker).toBe('m-fixed');
      expect(adminAfter.vault_kid).toBe('k1');
      expect(adminAfter.seller).toBe('663071879');

      // Bloquea si egress ya existe
      mkdirSync(join(dir, 'egress'));
      writeFileSync(join(dir, 'egress/config'), JSON.stringify({ ...baseCfg, seller: '663071879', role: 'egress' }));
      expect(() => provision.runCheckSeller(dir, { strictPosix: false, quiet: true })).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
