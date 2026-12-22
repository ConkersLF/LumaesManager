import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repoRoot = existsSync('/workspace/infrastructure/commercial/common.cjs')
  ? '/workspace'
  : resolve(__dirname, '../../..');
const req = createRequire(__filename);
const common = req(join(repoRoot, 'infrastructure/commercial/common.cjs'));
const oauth = req(join(repoRoot, 'infrastructure/commercial/oauth.cjs'));
const receiver = req(join(repoRoot, 'infrastructure/commercial/receiver.cjs'));
const egress = req(join(repoRoot, 'infrastructure/commercial/egress.cjs'));
const { presentQuarantineView, sanitizeHeadersForProxy, safeEqualText } = req(
  join(repoRoot, 'infrastructure/commercial/server.cjs'),
);

const tempDirs: string[] = [];
function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'f102b2a-'));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

describe('F10.2B.2A: secretos y custodia criptográfica comercial', () => {
  it('rechaza secretos ausentes, vacíos, permisos amplios, enlaces simbólicos, versión incompatible y claves repetidas', () => {
    const dir = makeTempDir();
    const put = (name: string, val: string, mode = 0o400) =>
      writeFileSync(join(dir, name), val, { mode });

    expect(() => common.file('missing', dir)).toThrow(/ENOENT|closed/);
    put('empty', '');
    expect(() => common.file('empty', dir)).toThrow('closed');
    put('real', 'secret-value', 0o400);
    symlinkSync(join(dir, 'real'), join(dir, 'sym'));
    expect(() => common.file('sym', dir)).toThrow();
    if (process.platform !== 'win32') {
      put('badperm', 'secret-value', 0o444);
      expect(() => common.file('badperm', dir)).toThrow('closed');
    }

    const ring = { active: 'k1', keys: { k1: common.random(), k2: common.random() } };
    const pkce = common.random();
    const id = randomUUID();
    const marker = common.ringMarker(ring, pkce, id);
    put(
      'config',
      JSON.stringify({
        version: 1,
        id,
        lab: false,
        app: '1932960715884204',
        seller: '9007199254740993123',
        role: 'api',
        marker,
      }),
    );
    put('db_pass', common.random());
    put('redis_pass', common.random());
    put('pkce', pkce);
    put('vault_keys', JSON.stringify(ring));

    // Client Secret no impone longitudes o prefijos artificiales.
    for (const secret of ['short_10ch', 'cs_' + 'x'.repeat(29), 'MLM_Secret_' + 'Y'.repeat(64)]) {
      rmSync(join(dir, 'client'), { force: true });
      put('client', secret);
      const loaded = common.loadSecrets('api', dir);
      expect(loaded.client).toBe(secret);
      expect(loaded.app).toBe('1932960715884204');
    }

    // Claves repetidas o versión incompatible rechazadas.
    rmSync(join(dir, 'pkce'), { force: true });
    put('pkce', ring.keys.k1);
    expect(() => common.loadSecrets('api', dir)).toThrow();
    rmSync(join(dir, 'pkce'), { force: true });
    put('pkce', pkce);
    rmSync(join(dir, 'config'), { force: true });
    put(
      'config',
      JSON.stringify({ version: 2, id, lab: false, app: '1932960715884204', seller: '123', role: 'api' }),
    );
    expect(() => common.loadSecrets('api', dir)).toThrow();
  });

  it('cifra y rota con identificador de clave versionado (kid) sin regenerar ante pérdida de clave', () => {
    const k1 = common.random();
    const k2 = common.random();
    const ring1 = { active: 'k1', keys: { k1 } };
    const ringBoth = { active: 'k2', keys: { k1, k2 } };
    const ringOnlyK2 = { active: 'k2', keys: { k2 } };
    const aad = 'inst|seller|app|false|callback|1statehash';
    const payload = { access: 'a1', refresh: 'r1', expires: Date.now() + 60000 };

    const sealed = common.sealKey(ring1, aad, payload);
    expect(sealed.kid).toBe('k1');
    expect(sealed.box.startsWith('v2.k1.')).toBe(true);
    expect(common.openKey(ringBoth, aad, sealed.box, sealed.kid)).toEqual(payload);
    expect(() => common.openKey(ringBoth, aad + 'x', sealed.box, sealed.kid)).toThrow(/authenticate|crypto/);
    expect(() => common.openKey(ringBoth, aad, sealed.box, 'k2')).toThrow('crypto');
    expect(() => common.openKey(ringOnlyK2, aad, sealed.box, sealed.kid)).toThrow('missing-key');

    const rotated = common.sealKey(ringBoth, aad, payload);
    expect(rotated.kid).toBe('k2');
    expect(rotated.box.startsWith('v2.k2.')).toBe(true);
    expect(common.openKey(ringOnlyK2, aad, rotated.box, rotated.kid)).toEqual(payload);
  });
});

describe('F10.2B.2A: política OAuth, egreso, receptor de notificaciones e interfaz', () => {
  it('cumple RFC 7636 S256, lista exacta de 8 estados y bloquea todo egreso comercial fuera de token/me', async () => {
    const challenge = createHash('sha256')
      .update('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
      .digest('base64url');
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');

    expect(oauth.states).toEqual([
      'DESHABILITADO',
      'PREPARACION',
      'AUTORIZACION_PUNTUAL',
      'LECTURA_CONTROLADA',
      'MONITOREO',
      'OBSERVACION',
      'MENSAJERIA',
      'AUTOMATIZACION',
    ]);
    expect(oauth.auth).toBe('https://auth.mercadolibre.com.mx/authorization');
    expect(oauth.callback).toBe('https://api.lumaes.store/auth/mercadolibre/callback');

    expect(() => oauth.policy('POST', 'https://api.mercadolibre.com/oauth/token')).not.toThrow();
    expect(() => oauth.policy('GET', 'https://api.mercadolibre.com/users/me')).not.toThrow();
    for (const [m, u] of [
      ['GET', 'https://api.mercadolibre.com/orders/search'],
      ['GET', 'https://api.mercadolibre.com/orders/123'],
      ['POST', 'https://api.mercadolibre.com/messages/packs/1/sellers/2'],
      ['PUT', 'https://api.mercadolibre.com/items/MLM1'],
      ['GET', 'https://api.mercadolibre.com/users/me?x=1'],
      ['POST', 'https://evil.test/oauth/token'],
    ]) {
      expect(() => oauth.policy(m, u)).toThrow('egress_denied');
    }

    expect(await oauth.callbackRequest({ method: 'GET', headers: {}, url: '/auth/mercadolibre/callback' }, null)).toEqual({
      status: 403,
    });
  });

  it('valida envolvente del receptor comercial sin pérdida numérica y clasifica variantes', () => {
    const b = { app: '1932960715884204', seller: '9007199254740993123', lab: false };
    const validOrder = {
      application_id: '1932960715884204',
      user_id: '9007199254740993123',
      topic: 'orders_v2',
      resource: '/orders/9007199254740993125',
      _id: 'evt-1',
      attempts: 1,
      sent: '2026-12-17T10:00:00Z',
      received: '2026-12-17T10:00:01Z',
    };
    const rawOrder = Buffer.from(
      JSON.stringify(validOrder)
        .replace('"1932960715884204"', '1932960715884204')
        .replace('"9007199254740993123"', '9007199254740993123'),
    );
    const parsed = receiver.parse(rawOrder, b);
    expect(parsed[0]).toBe('orders_v2');
    expect(parsed[2]).toBe('src:evt-1');
    expect(parsed[5]).toBe('unverified');
    expect(parsed[8]).toBe('commercial:production');

    // Variante legítima con campo adicional conserva evento con prefijo var:
    const variantRaw = Buffer.from(JSON.stringify({ ...validOrder, extra_field: 'v2' }));
    const parsedVar = receiver.parse(variantRaw, b);
    expect(parsedVar[2]).toBe('var:evt-1');
    expect(parsedVar[5]).toBe('variant');

    // Sin identificador genera local: único para evitar pérdida silenciosa
    const noId = { ...validOrder };
    delete (noId as { _id?: string })._id;
    const a = receiver.parse(Buffer.from(JSON.stringify(noId)), b);
    const c = receiver.parse(Buffer.from(JSON.stringify(noId)), b);
    expect(a[2]).not.toBe(c[2]);
    expect(a[5]).toBe('missing-id');

    // Rechazos obligatorios
    for (const bad of [
      Buffer.from(JSON.stringify({ ...validOrder, application_id: 7007 })),
      Buffer.from(JSON.stringify({ ...validOrder, user_id: 101 })),
      Buffer.from(JSON.stringify({ ...validOrder, topic: 'items' })),
      Buffer.from(JSON.stringify({ ...validOrder, resource: 'https://bad.test/1' })),
      Buffer.from(JSON.stringify({ ...validOrder, sent: '2026-02-30T10:00:00Z' })),
      Buffer.from(rawOrder.toString('utf8').replace('{', '{"topic":"messages",')),
    ]) {
      expect(() => receiver.parse(bad, b)).toThrow();
    }
  });

  it('presenta los estados administrativos de cuarentena manteniendo deshabilitado el botón real', () => {
    const row = { stopped: false, mode: 'PREPARACION', seller: '555666777888999' };
    expect(presentQuarantineView({ ...row, stopped: true }, null, 'PREPARACION')).toMatchObject({
      title: 'Integración deshabilitada',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, null, 'PREPARACION')).toMatchObject({
      title: 'Preparación',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, { status: 'pending' }, 'PREPARACION')).toMatchObject({
      title: 'Autorización puntual',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, { status: 'held', identity_id: null }, 'PREPARACION')).toMatchObject({
      title: 'Cuenta en cuarentena',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, { status: 'held', identity_id: '555666777888999' }, 'PREPARACION')).toMatchObject({
      title: 'Cuenta en cuarentena · Identidad validada',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, { status: 'rejected', reason: 'identity_mismatch' }, 'PREPARACION')).toMatchObject({
      title: 'Error',
      connectDisabled: true,
    });
    expect(presentQuarantineView(row, { status: 'revoked', reason: 'owner_revoked' }, 'PREPARACION')).toMatchObject({
      title: 'Revocación',
      connectDisabled: true,
    });
  });

  it('verifica invariantes de aislamiento del compose comercial, tunnel.yml y conservación de market_disabled', () => {
    const composeText = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.yaml'), 'utf8');
    expect(composeText).toContain('name: lumaescommercial');
    expect(composeText).toContain('ML_MODE: PREPARACION');
    expect(composeText).toContain('APP_ENV: commercial');
    expect(composeText).not.toMatch(/\bports\s*:/);
    expect(composeText).not.toMatch(/external\s*:\s*true/);
    expect(composeText).not.toMatch(/wiremock|oauthfake|worker|FRONTEND_TEST|D:\\/i);
    expect(composeText).toContain('network_mode: none');
    expect(composeText).toContain('profiles: [future]');

    const tunnelText = readFileSync(join(repoRoot, 'infrastructure/commercial/tunnel.yml'), 'utf8');
    expect(tunnelText).toContain('noTLSVerify: false');
    expect(tunnelText).toContain('originServerName: proxy');
    expect(tunnelText).toContain('caPool: /run/secrets/proxy.crt');
    expect(tunnelText).toContain('hostname: manager.lumaes.store');
    expect(tunnelText).toContain('hostname: api.lumaes.store');
    expect(tunnelText).toContain('path: ^/(auth/mercadolibre/(prepare|callback)|webhooks/mercadolibre)$');
    expect(tunnelText).toContain('hostname: demo.lumaes.store');
    expect(tunnelText).toContain('service: http_status:404');

    const marketMigration = readFileSync(
      join(repoRoot, 'packages/database/prisma/migrations/202612120003_market_connections/migration.sql'),
      'utf8',
    );
    expect(marketMigration).toContain("CONSTRAINT market_disabled CHECK(kind='contract')");
  });
});

describe('F10.2B.2A.1: prepublicación (egreso, auditoría saneada, OAuth subdominios y abuso receptor)', () => {
  it('mediador de egreso rechaza IPs privadas/metadatos/literales, refresh_token y modos no autorizados y registra auditoría sin secretos', async () => {
    for (const priv of ['127.0.0.1', '10.0.0.5', '172.16.4.1', '192.168.1.20', '169.254.169.254', '100.64.0.1', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(egress.isPublicIp(priv)).toBe(false);
    }
    expect(egress.isPublicIp('34.231.10.20')).toBe(true);

    expect(() => egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: new URLSearchParams({ grant_type: 'authorization_code', code: 'c1' }) }, 'PREPARACION')).toThrow('egress_denied');
    expect(() => egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'r1' }) }, 'AUTORIZACION_PUNTUAL')).toThrow('egress_denied');
    expect(() => egress.classifyAndValidate('GET', 'https://127.0.0.1/users/me', { headers: { authorization: 'Bearer x' } }, 'AUTORIZACION_PUNTUAL')).toThrow('egress_denied');
    expect(() => egress.classifyAndValidate('GET', 'https://api.mercadolibre.com/orders/search', { headers: { authorization: 'Bearer x' } }, 'AUTORIZACION_PUNTUAL')).toThrow('egress_denied');

    const auditLog: unknown[] = [];
    const mediator = egress.createMediator({
      getGrant: () => ({ mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 30000 }),
      memoryAudit: auditLog,
      transport: async (_url: string, opts: { headers?: Record<string, string>; body?: URLSearchParams }) => {
        if (opts.body) {
          return Response.json({ access_token: 'SECRET_AT_999', refresh_token: 'SECRET_RT_999', token_type: 'bearer', expires_in: 3600, scope: 'read offline_access', user_id: '123' });
        }
        return Response.json({ id: '123' });
      },
    });

    await expect(
      mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', {
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: '7007',
          client_secret: 'TOP_CLIENT_SECRET',
          code: 'TG-SECRET-CODE',
          code_verifier: 'SECRET_VERIFIER',
          redirect_uri: oauth.callback,
        }),
      }),
    ).resolves.toMatchObject({ status: 200 });

    await expect(
      mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', {
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'SECRET_RT_999' }),
      }),
    ).rejects.toThrow('egress_denied');

    expect(auditLog).toHaveLength(2);
    const serialized = JSON.stringify(auditLog);
    expect(serialized).not.toContain('TOP_CLIENT_SECRET');
    expect(serialized).not.toContain('TG-SECRET-CODE');
    expect(serialized).not.toContain('SECRET_VERIFIER');
    expect(serialized).not.toContain('SECRET_RT_999');
    expect((auditLog[0] as { httpStatus: number; blockReason: string | null }).httpStatus).toBe(200);
    expect((auditLog[1] as { httpStatus: number | null; blockReason: string }).blockReason).toBe('refresh_blocked');
  });

  it('prepareRequest falla cerrado en PREPARACION, aplica vigencias escalonadas y receptor contiene ráfagas missing-id', async () => {
    expect(oauth.PREPARE_TTL_SEC).toBe(30);
    expect(oauth.AUTH_TTL_SEC).toBe(300);
    expect(oauth.CONFIRM_TTL_SEC).toBe(120);
    expect(oauth.prepareRoute).toBe('https://api.lumaes.store/auth/mercadolibre/prepare');
    expect(oauth.continueRoute).toBe('https://manager.lumaes.store/integracion/mercadolibre/continue');
    expect(await oauth.prepareRequest({ method: 'GET', url: '/auth/mercadolibre/prepare?state=x' }, null)).toEqual({
      status: 403,
    });

    const guard = receiver.createBurstGuard();
    for (let i = 0; i < receiver.MAX_MISSING_ID_PER_MIN; i++) {
      expect(guard('missing-id')).toBe(true);
    }
    expect(guard('missing-id')).toBe(false);
    expect(guard('unverified')).toBe(true);

    expect(sanitizeHeadersForProxy({ 'content-type': 'text/html', connection: 'keep-alive', 'transfer-encoding': 'chunked' })).toEqual({
      'content-type': 'text/html',
    });
    expect(safeEqualText('abc', 'abc')).toBe(true);
    expect(safeEqualText('abc', 'abd')).toBe(false);
    expect(safeEqualText('', '')).toBe(false);

    const schemaSql = readFileSync(join(repoRoot, 'infrastructure/commercial/schema.sql'), 'utf8');
    expect(schemaSql).toContain('CREATE TABLE api_audit');
    expect(schemaSql).toContain('capacity_unverified');
    expect(schemaSql).toContain('capacity_variant');
    expect(schemaSql).toContain('SET search_path=pg_catalog,public');
  });
});

describe('F10.2B.2B: cuotas independientes, client diferido y overrides Windows/Cloudflare', () => {
  it('soporta Client Secret diferido unicamente en PREPARACION/DESHABILITADO y falla cerrado en cualquier otro modo', () => {
    const dir = makeTempDir();
    const put = (name: string, val: string, mode = 0o400) => writeFileSync(join(dir, name), val, { mode });
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const pkce = common.random();
    const id = randomUUID();
    const marker = common.ringMarker(ring, pkce, id);

    put('db_pass', common.random());
    put('redis_pass', common.random());
    put('pkce', pkce);
    put('vault_keys', JSON.stringify(ring));
    put(
      'config',
      JSON.stringify({
        version: 1,
        id,
        lab: false,
        app: '1932960715884204',
        seller: '9007199254740993123',
        role: 'api',
        marker,
        client_deferred: true,
      }),
    );

    const prevMode = process.env.ML_MODE;
    try {
      process.env.ML_MODE = 'PREPARACION';
      const loaded = common.loadSecrets('api', dir);
      expect(loaded.client).toBeNull();
      expect(loaded.clientDeferred).toBe(true);

      process.env.ML_MODE = 'DESHABILITADO';
      expect(common.loadSecrets('api', dir).clientDeferred).toBe(true);

      process.env.ML_MODE = 'AUTORIZACION_PUNTUAL';
      expect(() => common.loadSecrets('api', dir)).toThrow('closed');

      delete process.env.ML_MODE;
      expect(() => common.loadSecrets('api', dir)).toThrow('closed');

      // Incluso con client_deferred=true en config, si existe api/client lo valida y entrega.
      process.env.ML_MODE = 'AUTORIZACION_PUNTUAL';
      put('client', 'late-bound-client-secret');
      const late = common.loadSecrets('api', dir);
      expect(late.client).toBe('late-bound-client-secret');
      expect(late.clientDeferred).toBe(false);
    } finally {
      if (prevMode === undefined) delete process.env.ML_MODE;
      else process.env.ML_MODE = prevMode;
    }

    expect(() =>
      oauth.coordinator(
        { query: async () => ({ rows: [] }) },
        { id, app: '7007', seller: '123', lab: true, pkce, ring },
        null,
        async () => ({ status: 500 }),
        { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 1000, seller: '123' },
      ),
    ).toThrow('closed');
  });

  it('separa cuotas por clase respecto al tamano total y mantiene paridad entre schema.sql y guard_v2.sql', () => {
    const schemaSql = readFileSync(join(repoRoot, 'infrastructure/commercial/schema.sql'), 'utf8');
    const guardV2Sql = readFileSync(join(repoRoot, 'infrastructure/commercial/guard_v2.sql'), 'utf8');

    for (const sql of [schemaSql, guardV2Sql]) {
      expect(sql).toContain("SELECT EXISTS(SELECT 1 FROM public.notices WHERE generation=g AND topic=t AND resource=r AND event=e AND action=a) INTO known;");
      expect(sql).toContain("pg_total_relation_size('public.notices')>=268435456");
      expect(sql).toContain("(SELECT count(*) FROM public.notices WHERE reason='missing-id')>=20000");
      expect(sql).toContain("(SELECT count(*) FROM public.notices WHERE reason='variant')>=45000");
      expect(sql).not.toContain('pg_total_relation_size(\'public.notices\')>=33554432');
      expect(sql).not.toContain('pg_total_relation_size(\'public.notices\')>=100663296');
    }
  });

  it('mantiene aislamiento en overrides Windows/tunel y reglas seguras en scripts PowerShell', () => {
    const winCompose = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.windows.yaml'), 'utf8');
    expect(winCompose).toContain('10.247.145.0/28');
    expect(winCompose).not.toContain('10.247.134.');
    expect(winCompose).not.toContain('10.247.142.');
    expect(winCompose).not.toMatch(/\bports\s*:/);

    const tunCompose = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.tunnel.yaml'), 'utf8');
    expect(tunCompose).toContain('user: "65532:65532"');
    expect(tunCompose).toContain('read_only: true');
    expect(tunCompose).toContain('network_mode: !reset null');
    expect(tunCompose).toContain('networks: [edge, tunnel_out]');
    expect(tunCompose).toContain('tunnelkey:/run/secrets:ro');
    expect(tunCompose).toContain('${LUMAES_TUNNEL_ID:-lumaes-commercial}');
    expect(tunCompose).not.toMatch(/pgdata|pgkey|rediskey|apikey|admin|proxykey|noTLSVerify|ports\s*:/i);

    const provScript = readFileSync(join(repoRoot, 'scripts/commercial-provision.ps1'), 'utf8');
    const bkpScript = readFileSync(join(repoRoot, 'scripts/commercial-backup.ps1'), 'utf8');
    const ctlScript = readFileSync(join(repoRoot, 'scripts/commercial-control.ps1'), 'utf8');
    const adminJs = readFileSync(join(repoRoot, 'infrastructure/commercial/admin.cjs'), 'utf8');
    expect(provScript).toContain('-AsSecureString');
    expect(provScript).toContain('ZeroFreeBSTR');
    expect(provScript).toContain('Prohibido ubicar secretos o respaldos dentro del repositorio.');
    expect(bkpScript).toContain('[System.IO.FileMode]::CreateNew');
    expect(bkpScript).toContain('Prohibido guardar o leer respaldos dentro del repositorio.');
    expect(bkpScript).toContain('Test-WritableDestination');
    expect(bkpScript).toContain('IsPathRooted');
    expect(bkpScript).toContain("^[a-z0-9][a-z0-9_-]*$");
    expect(ctlScript).not.toMatch(/docker[^\n]*\bdown\b[^\n]*(\s-v\b|--volumes\b)/i);
    expect(ctlScript).not.toMatch(/--entrypoint[^\n]*sh[^\n]*-c/);
    expect(ctlScript).toContain("'/workspace/commercial/provision.cjs', 'check-tunnel'");
    expect(ctlScript).toContain("--format '{{json .}}'");
    expect(ctlScript).not.toContain('{{if eq . "ML_MODE=PREPARACION"}}');
    expect(ctlScript).toContain("'--profile', 'prepare', '--profile', 'tunnel', 'run'");
    expect(adminJs).toContain('DROP DATABASE IF EXISTS ');
    expect(adminJs).toContain('backup_version: 2');
    expect(adminJs).toContain('client_deferred: Boolean(b.client_deferred)');
    expect(adminJs).toContain("replace(/^\\uFEFF/, '')");
  });
});

describe('F10.2B.3A: mediador mTLS, aislamiento egress, modo real acotado y cierre normal', () => {
  it('verifica manifiestos compose.commercial.egress, subredes no solapadas y guard_v3 SQL seguro', () => {
    const egressCompose = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.egress.yaml'), 'utf8');
    expect(egressCompose).toContain('EGRESS_URL: https://egress:8443');
    expect(egressCompose).toContain('egress_net: {internal: true}');
    expect(egressCompose).toContain('egresskey:/run/secrets:ro');
    expect(egressCompose).toContain('cap_drop: [ALL]');
    expect(egressCompose).toContain('read_only: true');
    expect(egressCompose).not.toMatch(/\bports\s*:/);

    const egressWin = readFileSync(join(repoRoot, 'infrastructure/docker/compose.commercial.egress.windows.yaml'), 'utf8');
    expect(egressWin).toContain('10.247.145.160/28');
    expect(egressWin).toContain('10.247.145.176/28');
    expect(egressWin).not.toContain('10.247.134.');
    expect(egressWin).not.toContain('10.247.142.');

    const guardV3 = readFileSync(join(repoRoot, 'infrastructure/commercial/guard_v3.sql'), 'utf8');
    expect(guardV3).toContain('CREATE TABLE IF NOT EXISTS auth_windows');
    expect(guardV3).toContain('CREATE OR REPLACE FUNCTION consume_egress_call');
    expect(guardV3).toContain('SET search_path=pg_catalog,public');
    expect(guardV3).toContain('GRANT EXECUTE ON FUNCTION consume_egress_call(uuid, text, uuid, int, text) TO egress_mediator');
    expect(guardV3).toContain("'auth_opened','auth_closed','grant_revoked'");
  });

  it('aisla secretos de egress, sanea cabeceras salientes y deja fallback de auditoria ante caida de PostgreSQL', async () => {
    const dir = makeTempDir();
    const put = (name: string, val: string) => writeFileSync(join(dir, name), val, { mode: 0o400 });
    const id = randomUUID();
    put(
      'config',
      JSON.stringify({
        version: 1,
        id,
        lab: false,
        app: '1932960715884204',
        seller: '9007199254740993123',
        role: 'egress',
      }),
    );
    put('db_pass', common.random());
    expect(common.loadSecrets('egress', dir).role).toBe('egress');

    // Egress nunca debe poseer client_secret, ring ni pkce.
    put('client', 'forbidden-secret');
    expect(() => common.loadSecrets('egress', dir)).toThrow('isolated');
    rmSync(join(dir, 'client'), { force: true });
    put('pkce', common.random());
    expect(() => common.loadSecrets('egress', dir)).toThrow('isolated');

    expect(
      egress.buildSafeUpstreamHeaders(
        { operation: 'oauth_exchange' },
        { cookie: 'evil=1', authorization: 'Bearer leak', host: 'evil.test', 'x-custom': '1' },
      ),
    ).toEqual({
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
    });

    expect(
      egress.buildSafeUpstreamHeaders(
        { operation: 'users_me' },
        { Authorization: 'Bearer OK_TOKEN', cookie: 'evil=1', host: 'evil.test' },
      ),
    ).toEqual({
      accept: 'application/json',
      authorization: 'Bearer OK_TOKEN',
    });

    const fallback: unknown[] = [];
    const logged: string[] = [];
    const origErr = console.error;
    console.error = (...args: unknown[]) => logged.push(args.map(String).join(' '));
    try {
      await egress.recordAudit(
        { query: async () => { throw new Error('pg_down'); } },
        {
          operation: 'oauth_exchange',
          method: 'POST',
          normalizedPath: '/oauth/token?code=SECRET_LEAK',
          durationMs: 12,
          httpStatus: 200,
          blockReason: null,
          component: 'egress_mediator',
          correlationId: 'corr-pg-down',
          attempt: 1,
        },
        fallback,
      );
    } finally {
      console.error = origErr;
    }
    expect(fallback).toHaveLength(1);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain('api_audit_fallback');
    expect(logged[0]).not.toContain('SECRET_LEAK');
  });

  it('soporta modo comercial real acotado (lab=false) bloqueando overrides authUrl y conservando held en close-auth', async () => {
    const id = randomUUID();
    const pkce = common.random();
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const seller = '9007199254740993123';
    const session = common.random();
    const csrf = common.random();
    const ticket = common.random();
    const windowId = randomUUID();
    const b = { id, app: '1932960715884204', seller, lab: false, pkce, ring };

    const state = {
      mode: 'PREPARACION',
      stopped: false,
      generation: 1,
      windowActive: true,
      flows: new Map<string, Record<string, unknown>>(),
    };
    const fakeDb = {
      query: async (sql: string, args: unknown[] = []) => {
        if (sql.startsWith('SELECT generation,mode FROM installation') || sql.startsWith('SELECT stopped,mode,generation')) {
          return { rows: [{ generation: state.generation, mode: state.mode, stopped: state.stopped, seller }] };
        }
        if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
          return state.windowActive
            ? { rows: [{ window_id: windowId, generation: state.generation, seller, status: 'active', expires_at: new Date(Date.now() + 60000) }] }
            : { rows: [] };
        }
        if (sql.includes('INSERT INTO flows')) {
          const [st, sessHash, brHash, gen, exp, ver] = args as [string, string, string, number, Date, string];
          state.flows.set(st, { state: st, session_hash: sessHash, browser_hash: brHash, generation: gen, expires: exp, verifier: ver, status: 'pending' });
          return { rows: [], rowCount: 1 };
        }
        if (sql.includes('SET code=$3,status=$4') && sql.includes('UPDATE flows')) {
          const [st, brHash, code, status, reason] = args as [string, string, string | null, string, string | null];
          const row = state.flows.get(st);
          if (!row || row.status !== 'pending') return { rows: [], rowCount: 0 };
          Object.assign(row, { browser_hash: brHash, code, status, reason });
          return { rows: [row], rowCount: 1 };
        }
        if (sql.includes('UPDATE flows SET browser_hash')) {
          const [st, brHash] = args as [string, string];
          const row = state.flows.get(st);
          if (!row || row.status !== 'pending') return { rows: [], rowCount: 0 };
          row.browser_hash = brHash;
          return { rows: [row], rowCount: 1 };
        }
        if (sql.includes("SET status='exchanging'")) {
          const [st] = args as [string];
          const row = state.flows.get(st);
          if (!row || row.status !== 'returned') return { rows: [], rowCount: 0 };
          row.status = 'exchanging';
          return { rows: [row], rowCount: 1 };
        }
        if (sql.includes("status='held'") && sql.includes('UPDATE flows')) {
          const [st, box, kid, scope, ident] = args as [string, string, string, string, string];
          const row = state.flows.get(st);
          if (!row || row.status !== 'exchanging') return { rows: [], rowCount: 0 };
          Object.assign(row, { tokens: box, kid, scope, identity_id: ident, status: 'held', code: null, verifier: null });
          return { rows: [row], rowCount: 1 };
        }
        if (sql.includes('UPDATE auth_windows')) {
          state.windowActive = false;
          return { rows: [], rowCount: 1 };
        }
        return { rows: [], rowCount: 1 };
      },
    };

    const grant = { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000, seller, lab: false, session, csrf, ticket, windowId };
    const coord = oauth.coordinator(
      fakeDb,
      b,
      'real-client-secret-placeholder',
      async (url: string, opts: { method: string }) => {
        if (opts.method === 'POST') {
          return Response.json({
            access_token: 'APP_USR_SIM',
            refresh_token: 'TG_SIM',
            token_type: 'bearer',
            expires_in: 21600,
            scope: 'offline_access read write',
            user_id: seller,
          });
        }
        expect(url).toBe('https://api.mercadolibre.com/users/me');
        return new Response(`{"id":${seller}}`, { status: 200, headers: { 'content-type': 'application/json' } });
      },
      grant,
      null,
      { authUrl: 'https://override-must-be-ignored.test/auth' },
    );

    const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
    // En PREPARACION rechaza incluso lab=false.
    await expect(coord.begin(actor)).rejects.toThrow();

    // Al abrir AUTORIZACION_PUNTUAL, begin() fija URL real de ML ignorando options.authUrl.
    state.mode = 'AUTORIZACION_PUNTUAL';
    const begun = await coord.begin(actor);
    expect(begun.url.startsWith('https://auth.mercadolibre.com.mx/authorization?')).toBe(true);
    const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
    expect(prep.location.startsWith('https://auth.mercadolibre.com.mx/authorization?')).toBe(true);

    const ret = await coord.returned(new URLSearchParams({ state: begun.state, code: 'TG-CODE-1' }), prep.browser);
    expect(ret.status).toBe('returned');

    const fin = await coord.finish(begun.key, session);
    expect(fin).toBe('held');
    const saved = state.flows.get(begun.key) as { status: string; identity_id: string; tokens: string; kid: string };
    expect(saved.status).toBe('held');
    expect(saved.identity_id).toBe(seller);
    const opened = common.openKey(ring, coord.aad + begun.key, saved.tokens, saved.kid);
    expect(opened.refresh).toBe('TG_SIM');
    // Ventana consumida tras intercambio real.
    expect(state.windowActive).toBe(false);
    await expect(coord.begin(actor)).rejects.toThrow();

    // Controles PowerShell mantienen invariantes y acciones aditivas.
    const ctlScript = readFileSync(join(repoRoot, 'scripts/commercial-control.ps1'), 'utf8');
    const provScript = readFileSync(join(repoRoot, 'scripts/commercial-provision.ps1'), 'utf8');
    expect(provScript).toContain('AddEgress');
    expect(ctlScript).toContain('OpenAuthWindow');
    expect(ctlScript).toContain('CloseAuthWindow');
    expect(ctlScript).toContain('EgressUp');
    expect(ctlScript).not.toMatch(/--entrypoint[^\n]*sh[^\n]*-c/);
    expect(ctlScript).not.toMatch(/docker[^\n]*\bdown\b[^\n]*(\s-v\b|--volumes\b)/i);
  });
});

describe('F10.2B.3A.1: auditoría OAuth scopes, vinculación egress, ventanas de carrera y recuperación', () => {
  it('valida estrictamente scopes OAuth de Mercado Libre en distintos órdenes y rechaza ausencias, desconocidos y formatos inválidos', async () => {
    for (const validScope of [
      'read offline_access',
      'offline_access read',
      'offline_access read write',
      'read write offline_access',
      'write read offline_access',
      'write offline_access read',
    ]) {
      const res = oauth.validateOAuthScopes(validScope);
      expect(res.ok).toBe(true);
      expect(res.scopes).toContain('read');
      expect(res.scopes).toContain('offline_access');
    }

    for (const [badScope, expectedReason] of [
      ['read', 'scope_missing'],
      ['offline_access', 'scope_missing'],
      ['write offline_access', 'scope_missing'],
      ['read offline_access admin', 'scope_unexpected'],
      ['read offline_access delete', 'scope_unexpected'],
      [undefined, 'scope_omitted'],
      ['   ', 'scope_empty'],
      [{}, 'scope_invalid_type'],
      ['read offline_access ' + 'x'.repeat(2048), 'scope_too_long'],
      ['read offline_access X:Y/2.0', 'scope_unexpected'],
      ['read offline_access orders:read', 'scope_unexpected'],
      ['read offline_access' + String.fromCharCode(0), 'scope_invalid_format'],
      ['read offline_access\n', 'scope_invalid_format'],
      ['read offline_access\\', 'scope_invalid_format'],
      ['read "offline_access"', 'scope_invalid_format'],
      ['read\u00a0offline_access', 'scope_invalid_format'],
      ['read\toffline_access', 'scope_invalid_format'],
      ['read\noffline_access', 'scope_invalid_format'],
      ['read,offline_access', 'scope_unexpected'],
      ['READ offline_access', 'scope_unexpected'],
      ['', 'scope_empty'],
      [null, 'scope_invalid_type'],
      [['read', 'offline_access'], 'scope_invalid_type'],
    ] as const) {
      const res = oauth.validateOAuthScopes(badScope);
      expect(res.ok).toBe(false);
      expect(res.reason).toBe(expectedReason);
    }
  });

  it.each(['read read offline_access', 'offline_access read write read', ' read offline_access', 'read offline_access ', 'read  offline_access'])('normaliza SP y acepta duplicados clásicos con advertencia (%s)', scope => {
    const result = oauth.validateOAuthScopes(scope);
    expect(result.ok).toBe(true);
    expect(result.duplicate).toBe(scope.includes('read read') || scope.includes('write read'));
    expect(result.canonical).toBe(scope.includes('write') ? 'offline_access read write' : 'offline_access read');
  });

  it.each([
    ['offline_access urn:ml:mktp:orders-shipments:/read-only', 'ml'],
    ['read write offline_access urn:global:admin:oauth:/read-only', 'admin'],
    ['urn:mp:pay:invented:/read-write', 'mp'],
    ['read offline_access urn:ml:mktp:invented:/read-write', 'ml'],
    ['urn:other:service:unknown:/read-only', 'other'],
    ['urn:ml:::/read-only', 'malformed'],
    ['read offline_access arbitrary-sensitive-text', 'opaque'],
  ])('clasifica sin habilitar %s', (raw, family) => {
    const policy = req(join(repoRoot, 'infrastructure/commercial/scope-policy.cjs'));
    expect(policy.summary(raw)[family]).toBe(1);
    expect(policy.validateOAuthScopes(raw)).toMatchObject({ ok: false, reason: 'scope_unexpected', scopes: [] });
    for (const path of ['/orders/search','/orders/1','/items','/messages','/shipments','/missed_feeds','/billing','/payments','/publications','/advertising','/agents/F13']) {
      for (const method of ['GET','POST','PUT','DELETE']) {
        expect(() => egress.classifyAndValidate(method, 'https://api.mercadolibre.com' + path, { scope: raw }, 'AUTORIZACION_PUNTUAL')).toThrow();
      }
    }
  });

  describe('F10.2B.3B.3C - preparación sintética sin autorización granular', () => {
    const policy = req(join(repoRoot, 'infrastructure/commercial/scope-policy.cjs'));
    const base = 'read offline_access';
    const ro = 'urn:ml:demo:alpha:/read-only';
    const rw = 'urn:ml:demo:alpha:/read-write';

    it('distingue inventarios de 375 caracteres aunque coincidan todos los contadores', () => {
      const sample = (name: string) =>
        [base, ...Array.from({ length: 10 }, (_, i) =>
          'urn:ml:demo:' + name + i + 'x'.repeat(i < 6 ? 6 : 5) + ':/read-only',
        )].join(' ');
      const left = sample('alpha');
      const right = sample('bravo');
      expect(left).toHaveLength(375);
      expect(policy.summary(left)).toMatchObject({ ml: 10, ro: 10, unique: 12 });
      expect(policy.summary(left)).toEqual(policy.summary(right));
      const ring = { active: 'demo', keys: { demo: common.random() } };
      const inspect = (raw: string) => {
        expect(policy.validateOAuthScopes(raw)).toMatchObject({ ok: false, reason: 'scope_unexpected', scopes: [] });
        return policy.review(ring, 'demo', policy.inventory(raw, ring, 'demo', []));
      };
      const a = inspect(left);
      const b = inspect(right);
      expect(a.names).toHaveLength(10);
      expect(b.names).toHaveLength(10);
      expect(a.names).not.toEqual(b.names);
      expect(a.set).not.toBe(b.set);
    });

    it.each([
      base + ' ' + ro + ' ' + rw,
      rw + ' write ' + base + ' ' + rw,
      base + ' ' + ro + ' urn:mp:demo:alpha:/read-only',
      base + ' ' + ro + ' urn:global:admin:alpha:/read-write',
      'read ' + ro,
      'offline_access ' + rw,
    ])('rechaza el conjunto completo sin concesión parcial (%#)', raw => {
      expect(policy.validateOAuthScopes(raw)).toMatchObject({ ok: false, scopes: [], reason: 'scope_unexpected' });
    });

    it('mantiene fuera de los nombres las coincidencias parciales con material excluido', () => {
      const ring = { active: 'demo', keys: { demo: common.random() } };
      const raw = [base, ro, rw, 'urn:ml:demo:bravo:/read-only'].join(' ');
      const item = policy.review(ring, 'demo', policy.inventory(raw, ring, 'demo', ['alph']));
      expect(item.names).toEqual(['urn:ml:demo:bravo:/read-only']);
      expect(item.fingerprints).toHaveLength(2);
      expect(JSON.stringify(item)).not.toContain('alpha');
    });
  });

  it('aísla el inventario, rechaza inyección, cambio de flujo, generación, llave, caducidad y alteración', () => {
    const p = req(join(repoRoot, 'infrastructure/commercial/scope-policy.cjs'));
    const ring = { active: 'k2', keys: { k2: common.random() } };
    const urn = 'urn:ml:mktp:invented:/read-only';
    const raw = ('read offline_access ' + urn + ' ').padEnd(375,'a');
    const binding = 'installation|app|seller|1|original';
    const box = p.inventory(raw, ring, binding, []);
    expect(box).not.toContain(urn);
    expect(p.summary(raw)).toMatchObject({ length: 375, count: 4, unique: 4, ml: 1, ro: 1, opaque: 1 });
    const item = p.review(ring, binding, box);
    expect(item.names).toEqual([urn]);
    expect(item.fingerprints).toHaveLength(1);
    expect(item.set).toBe(p.review(ring,binding,p.inventory(raw.split(' ').reverse().join(' '),ring,binding,[])).set);
    expect(item.set).toMatch(/^[0-9a-f]{64}$/);
    expect(p.review(ring,binding,p.inventory(urn,ring,binding,[urn])).names).toEqual([]);
    expect(p.inventory('read\nFORGED',ring,binding,[])).toBeNull();
    expect(p.inventory('a'.repeat(2049),ring,binding,[])).toBeNull();
    expect(() => p.review(ring,binding+'x',box)).toThrow();
    expect(() => p.review(ring,binding.replace('|1|','|2|'),box)).toThrow();
    expect(() => p.review(ring,binding,box+'a')).toThrow();
    expect(() => p.review({active:'k2',keys:{k2:common.random()}},binding,box)).toThrow();
    expect(() => p.review(ring,binding,common.sealKey(ring,item.version+'|'+binding,{...item,until:1}).box)).toThrow();
    expect(() => common.openKey(ring,binding,box)).toThrow();
  });

  it.each(['urn:mp:demo:foo:/read-only','urn:ml:mp:test:/read-only','opaque','urn:global:admin:test:/read-write'])('3C mantiene denegación de %s', scope => {
    const p = req(join(repoRoot, 'infrastructure/commercial/scope-policy.cjs'));
    const previous = process.env.LUMAES_IDENTITY_REVIEW;
    try {
      process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
      expect(p.identityScope('read offline_access ' + scope).ok).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = previous;
    }
  });

  it('calcula expiración dinámica desde expires_in, rechaza refresh_token ausente y scopes inválidos sin guardar tokens ni reintentar', async () => {
    const id = randomUUID();
    const pkce = common.random();
    const ring = { active: 'k1', keys: { k1: common.random() } };
    const seller = '9007199254740993123';
    const b = { id, app: '1932960715884204', seller, lab: false, pkce, ring };

    const runExchange = async (tokenPayload: Record<string, unknown>, opts: { expireDuringExchange?: boolean; meStatus?: number; meId?: string; timeout?: boolean; custodyFault?: boolean; stopDuring?: boolean } = {}) => {
      const session = common.random();
      const csrf = common.random();
      const ticket = common.random();
      const windowId = randomUUID();
      const flows = new Map<string, Record<string, unknown>>();
      let instMode = 'AUTORIZACION_PUNTUAL';
      let windowActive = true;
      let stopped = false;
      let meCalls = 0, tokenCalls = 0;

      const fakeDb = {
        query: async (sql: string, args: unknown[] = []) => {
          if (sql.startsWith('SELECT generation,mode FROM installation') || sql.startsWith('SELECT stopped,mode,generation')) {
            return { rows: stopped ? [] : [{ generation: 1, mode: instMode, seller }] };
          }
          if (sql.startsWith('SELECT generation,seller,status,expires_at FROM auth_windows')) {
            return windowActive
              ? { rows: [{ window_id: windowId, generation: 1, seller, status: 'active', expires_at: new Date(Date.now() + 60000) }] }
              : { rows: [] };
          }
          if (sql.includes('INSERT INTO flows')) {
            const [st, sessHash, brHash, gen, exp, ver] = args as [string, string, string, number, Date, string];
            flows.set(st, { state: st, session_hash: sessHash, browser_hash: brHash, generation: gen, expires: exp, verifier: ver, status: 'pending' });
            return { rows: [], rowCount: 1 };
          }
          if (sql.includes('UPDATE flows SET browser_hash')) {
            const [st, brHash] = args as [string, string];
            const row = flows.get(st)!;
            row.browser_hash = brHash;
            return { rows: [row], rowCount: 1 };
          }
          if (sql.includes('SET code=$3,status=$4')) {
            const [st, brHash, code, status, reason] = args as [string, string, string | null, string, string | null];
            const row = flows.get(st)!;
            Object.assign(row, { browser_hash: brHash, code, status, reason });
            return { rows: [row], rowCount: 1 };
          }
          if (sql.includes("SET status='exchanging'")) {
            const [st] = args as [string];
            const row = flows.get(st)!;
            if (row.status !== 'returned') return { rows: [], rowCount: 0 };
            row.status = 'exchanging';
            return { rows: [row], rowCount: 1 };
          }
          if (sql.includes("status='held'") && sql.includes('UPDATE flows')) {
            if (opts.custodyFault) throw Error('custody');
            if (stopped) return { rows: [], rowCount: 0 };
            const [st, box, kid, scope, ident] = args as [string, string, string, string, string];
            const row = flows.get(st)!;
            Object.assign(row, { tokens: box, kid, scope, identity_id: ident, status: 'held', code: null, verifier: null, reason: null });
            return { rows: [row], rowCount: 1 };
          }
          if (sql.includes('UPDATE flows SET status=$2,reason=$3')) {
            const [st, status, reason] = args as [string, string, string];
            const row = flows.get(st)!;
            Object.assign(row, { status, reason, scope: args[3], code: null, verifier: null });
            return { rows: [row], rowCount: 1 };
          }
          if (sql.includes('UPDATE auth_windows')) {
            windowActive = false;
            return { rows: [], rowCount: 1 };
          }
          return { rows: [], rowCount: 1 };
        },
      };

      const grant = { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000, seller, lab: false, session, csrf, ticket, windowId };
      const coord = oauth.coordinator(
        fakeDb,
        b,
        'client-secret-test',
        async (url: string, reqOpts: { method: string }) => {
          if (reqOpts.method === 'POST') { tokenCalls++; return Response.json(tokenPayload); }
          meCalls++;
          expect(url).toBe('https://api.mercadolibre.com/users/me');
          if (opts.stopDuring) stopped = true;
          if (opts.timeout) throw Error('timeout');
          if (opts.meStatus) return new Response('', { status: opts.meStatus });
          if (opts.meId !== undefined) return Response.json({ id: opts.meId });
          if (opts.expireDuringExchange) {
            windowActive = false;
            instMode = 'PREPARACION';
            grant.expires = Date.now() - 1000;
          }
          return Response.json({ id: seller });
        },
        grant,
      );
      const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };
      const begun = await coord.begin(actor);
      const prep = await coord.prepare(new URLSearchParams({ state: begun.state }));
      await coord.returned(new URLSearchParams({ state: begun.state, code: 'TG-CODE' }), prep.browser);
      const before = Date.now();
      const outcome = await coord.finish(begun.key, session);
      const after = Date.now();
      const row = flows.get(begun.key)!;
      return { outcome, row, meCalls, tokenCalls, before, after, coord, key: begun.key, session, markStopped: () => { stopped = true; } };
    };

    // Expiraciones distintas válidas (1800s y 21600s) y scope con write aceptado sin habilitar escrituras.
    for (const expSec of [1800, 21600, 43200]) {
      const ok = await runExchange({
        access_token: 'AT_' + expSec,
        refresh_token: 'RT_' + expSec,
        token_type: 'Bearer',
        expires_in: expSec,
        scope: 'offline_access read write',
        user_id: seller,
      });
      expect(ok.outcome).toBe('held');
      expect(ok.meCalls).toBe(1);
      expect(ok.row.scope).toBe('offline_access read write');
      const opened = common.openKey(ring, ok.coord.aad + ok.key, ok.row.tokens, ok.row.kid);
      expect(opened.expires).toBeGreaterThanOrEqual(ok.before + expSec * 1000);
      expect(opened.expires).toBeLessThanOrEqual(ok.after + expSec * 1000 + 100);
      // Revocar tras intercambio consumido funciona cuando windowActive=false.
      await expect(ok.coord.revoke(ok.key, ok.session)).resolves.toBe('revoked');
    }

    // Si la ventana o CloseAuthWindow cierran en vuelo después de recibir tokens válidos, se conserva custodia held.
    const inFlight = await runExchange(
      {
        access_token: 'AT_FLIGHT',
        refresh_token: 'RT_FLIGHT',
        token_type: 'bearer',
        expires_in: 21600,
        scope: 'read offline_access',
        user_id: seller,
      },
      { expireDuringExchange: true },
    );
    expect(inFlight.outcome).toBe('held');
    expect(inFlight.row.status).toBe('held');

    // Ausencia de refresh_token o scope inválido/inesperado rechaza sin llamar /users/me ni guardar tokens.
    const noRefresh = await runExchange({
      access_token: 'AT_NORT',
      token_type: 'bearer',
      expires_in: 21600,
      scope: 'read offline_access',
      user_id: seller,
    });
    expect(noRefresh.outcome).toBe('rejected');
    expect(noRefresh.row.reason).toBe('refresh_token_missing');
    expect(noRefresh.row.tokens).toBeUndefined();
    expect(noRefresh.meCalls).toBe(0);

    // Synthetic HTTP 200 rejected by the legacy grammar. The actual response is unknown.
    const variant = '  read  offline_access read ';
    expect(/^[a-z_]+(?: [a-z_]+)*$/.test(variant)).toBe(false);
    const payload = { access_token: 'SYN_A', refresh_token: 'SYN_R', token_type: 'bearer', expires_in: 1800, user_id: seller };
    for (const options of [{ meStatus: 401 },{ meStatus: 403 },{ meStatus: 429 },{ timeout: true },{ meId: '' },{ meId: '42' },{ custodyFault: true },{ stopDuring: true }]) {
      const failed = await runExchange({ ...payload, scope: 'read offline_access' },options);
      expect(failed.meCalls).toBe(1);
      expect(failed.outcome).toBe(options.meId !== undefined ? 'rejected' : 'uncertain');
      expect(failed.row.tokens).toBeUndefined();
      await expect(failed.coord.finish(failed.key,failed.session)).rejects.toThrow();
    }
    const expired = await runExchange({ ...payload, expires_in: 0, scope: 'read offline_access' });
    expect(expired.meCalls).toBe(0);
    expect(expired.row.tokens).toBeUndefined();
    const captured: string[] = [];
    const originalWarn = console.warn;
    try {
      console.warn = line => captured.push(String(line));
      for (const scope of ['read offline_access SYN_A','read offline_access\nINJECT','urn:ml:mktp:invented:/read-write'.padEnd(375,' ')]) {
        const result = await runExchange({ ...payload, scope });
        expect(result.outcome).toBe('rejected');
        expect(result.meCalls).toBe(0);
        expect(result.row.tokens).toBeUndefined();
        if (!scope.includes('\n')) expect(result.row.scope).toMatch(/^v2\./);
        await expect(result.coord.finish(result.key,result.session)).rejects.toThrow();
        await expect(result.coord.finish(result.key,'other-session')).rejects.toThrow();
      }
    } finally { console.warn = originalWarn; }
    expect(captured).toHaveLength(3);
    expect(captured.join('')).not.toMatch(/SYN_A|SYN_R|INJECT|invented|client-secret-test|TG-CODE/);
    expect(JSON.parse(captured[2])).toMatchObject({ length: 375, ml: 1, rw: 1 });
    const previous = process.env.LUMAES_IDENTITY_REVIEW;
    try {
      process.env.LUMAES_IDENTITY_REVIEW = 'candidate-3c';
      const granular = Array.from({ length: 10 }, (_, i) =>
        'urn:ml:demo:unknown' + i + 'x'.repeat(i < 6 ? 6 : 5) + ':/read-only').join(' ');
      expect(granular).toHaveLength(375);
      const held = await runExchange({ ...payload, scope: granular });
      expect(held.outcome).toBe('held');
      expect(held.meCalls).toBe(1);
      expect(held.tokenCalls).toBe(1);
      expect(held.row.scope).toBe('IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
      const opened = common.openKey(ring, held.coord.aad + held.key, held.row.tokens, held.row.kid);
      expect(opened).toMatchObject({ policy: held.row.scope, capabilities: [], evidence: { ml: 10, length: 375 } });
      await expect(held.coord.finish(held.key,held.session)).rejects.toThrow();
      for (const scope of ['URN:MP:demo:test:/read-only', granular + 'opaque', 'urn:ml:payments:test:/read-only']) {
        expect((await runExchange({ ...payload, scope })).meCalls).toBe(0);
      }
      for (const opts of [{ meStatus: 500 }, { meId: '42' }, { stopDuring: true }, { custodyFault: true }]) {
        expect((await runExchange({ ...payload, scope: granular }, opts)).row.tokens).toBeUndefined();
      }
    } finally {
      if (previous === undefined) delete process.env.LUMAES_IDENTITY_REVIEW;
      else process.env.LUMAES_IDENTITY_REVIEW = previous;
    }
    const compatible = await runExchange({ ...payload, scope: variant });
    expect(compatible.outcome).toBe('held');
    expect(compatible.meCalls).toBe(1);
    expect(compatible.row.tokens).toBeTruthy();
    for (const scope of [undefined, null, [], 'read offline_access\n', 'read offline_access orders:read']) {
      const denied = await runExchange({ ...payload, scope });
      expect(denied.outcome).toBe('rejected');
      expect(denied.row.tokens).toBeUndefined();
      expect(denied.meCalls).toBe(0);
      await expect(denied.coord.finish(denied.key, denied.session)).rejects.toThrow();
    }
    const badScope = await runExchange({
      access_token: 'AT_BADSCOPE',
      refresh_token: 'RT_BADSCOPE',
      token_type: 'bearer',
      expires_in: 21600,
      scope: 'read offline_access admin',
      user_id: seller,
    });
    expect(badScope.outcome).toBe('rejected');
    expect(badScope.row.reason).toBe('scope_unexpected');
    expect(badScope.row.tokens).toBeUndefined();
    expect(badScope.meCalls).toBe(0);
  });

  it.each(['ok', 'http', 'timeout', 'internal', 'db-before', 'db-after', 'closed', 'stop', 'retry', 'race'])('conciliación de egreso %s', async scenario => {
    const rows: unknown[][] = [];
    const fallback: { component: string; httpStatus: number }[] = [];
    const grant = { mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 60000 };
    const db = {
      query: async (sql: string, values: unknown[]) => {
        if (sql.includes('INSERT INTO api_audit')) {
          if (scenario === 'db-after' && values[6] === 'egress_mediator') throw Error('unavailable');
          rows.push(values);
          return { rows: [] };
        }
        if (scenario === 'db-before') throw Error('unavailable');
        if (sql.includes('consume_egress_call')) {
          const allowed = scenario !== 'closed' && !spent;
          spent ||= allowed;
          return { rows: [{ allowed, block_reason: allowed ? null : 'window_call_limit' }] };
        }
        return { rows: [{ generation: 1, stopped: scenario === 'stop' }] };
      },
    };
    let spent = false;
    let calls = 0;
    const outer = egress.createMediator({
      db, installationId: randomUUID(), enforceWindowDb: true, memoryAudit: fallback, getGrant: () => grant,
      transport: async () => {
        calls++;
        if (scenario === 'timeout') throw Object.assign(Error('timeout'), { blockReason: 'upstream_timeout' });
        return Response.json({}, { status: scenario === 'http' ? 403 : 200 });
      },
    });
    const inner = egress.createMediator({
      db, component: 'oauth_internal', getGrant: () => grant,
      transport: async (url: string, opts: object, meta: object) => {
        if (scenario === 'internal') throw Error('unavailable');
        return outer.mediate('POST', url, opts, meta);
      },
    });
    const body = new URLSearchParams({
      grant_type: 'authorization_code', client_id: '7007', client_secret: 'dummy', code: 'fixture',
      code_verifier: 'x'.repeat(48), redirect_uri: oauth.callback,
    });
    const meta = { windowId: randomUUID(), correlationId: randomUUID(), attempt: scenario === 'retry' ? 2 : 1 };
    const invoke = () => inner.mediate('POST', 'https://api.mercadolibre.com/oauth/token', { body }, meta);
    const results = await Promise.allSettled(scenario === 'race' ? [invoke(), invoke()] : [invoke()]);
    const success = ['ok', 'http', 'race', 'db-after'].includes(scenario);
    expect(results.filter(x => x.status === 'fulfilled')).toHaveLength(Number(success));
    expect(calls).toBe(Number(success || scenario === 'timeout'));
    expect(spent).toBe(calls === 1);
    expect(rows.every(r => r[7] === meta.correlationId && r[8] === meta.attempt)).toBe(true);
    expect(rows.filter(r => r[6] === 'oauth_internal')).toHaveLength(results.length);
    const responses = rows.filter(r => r[6] === 'egress_mediator' && r[4] !== null);
    expect(responses.length + fallback.length).toBe(Number(success));
    if (scenario === 'http') expect(responses[0][4]).toBe(403);
    if (scenario === 'db-after') expect(fallback[0]).toMatchObject({ component: 'egress_mediator', httpStatus: 200 });
    if (scenario === 'timeout') expect(rows[0][6]).toBe('egress_uncertain');
    if (['race', 'closed', 'db-before', 'stop'].includes(scenario)) expect(rows.some(r => r[6] === 'egress_blocked')).toBe(true);
  });

  it('mediador de egreso exige client_id/redirect_uri exactos, vincula GET /users/me al token emitido y emite fallback en fallo de getGrant()', async () => {
    const validForm = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: '1932960715884204',
      client_secret: 'SYNTH_SECRET',
      code: 'TG-CODE-123',
      code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      redirect_uri: oauth.callback,
    });

    for (const path of ['/orders/search', '/orders/1', '/items', '/shipments', '/messages', '/missed_feeds', '/agents/F13']) {
      for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
        expect(() => egress.classifyAndValidate(method, 'https://api.mercadolibre.com' + path, {}, 'AUTORIZACION_PUNTUAL')).toThrow();
      }
    }
    // Rechaza client_id incompatible, redirect_uri alterada, parámetros faltantes y rutas de lectura/escritura.
    expect(() =>
      egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: validForm }, 'AUTORIZACION_PUNTUAL', {
        expectedClientId: '1932960715884204',
      }),
    ).not.toThrow();

    const badClientForm = new URLSearchParams(validForm);
    badClientForm.set('client_id', '9999');
    expect(() =>
      egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: badClientForm }, 'AUTORIZACION_PUNTUAL', {
        expectedClientId: '1932960715884204',
      }),
    ).toThrow('egress_denied');

    const badRedirectForm = new URLSearchParams(validForm);
    badRedirectForm.set('redirect_uri', 'https://evil.test/cb');
    expect(() =>
      egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: badRedirectForm }, 'AUTORIZACION_PUNTUAL', {
        expectedClientId: '1932960715884204',
      }),
    ).toThrow('egress_denied');

    const missingVerifierForm = new URLSearchParams(validForm);
    missingVerifierForm.delete('code_verifier');
    expect(() =>
      egress.classifyAndValidate('POST', 'https://api.mercadolibre.com/oauth/token', { body: missingVerifierForm }, 'AUTORIZACION_PUNTUAL'),
    ).toThrow('egress_denied');

    for (const [m, u] of [
      ['GET', 'https://api.mercadolibre.com/orders/123'],
      ['GET', 'https://api.mercadolibre.com/messages/packs/1/sellers/2'],
      ['POST', 'https://api.mercadolibre.com/messages/packs/1/sellers/2'],
      ['GET', 'https://api.mercadolibre.com/users/me?access_token=leak'],
    ]) {
      expect(() => egress.classifyAndValidate(m, u, { headers: { authorization: 'Bearer x' } }, 'AUTORIZACION_PUNTUAL')).toThrow('egress_denied');
    }

    // Vinculación token de intercambio -> /users/me y prohibición de tokens arbitrarios.
    const auditLog: Array<{ blockReason: string | null; httpStatus: number | null; normalizedPath: string }> = [];
    const mediator = egress.createMediator({
      expectedClientId: '1932960715884204',
      getGrant: () => ({ mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 30000 }),
      memoryAudit: auditLog,
      transport: async (_url: string, opts: { body?: URLSearchParams }) => {
        if (opts.body) {
          return Response.json({
            access_token: 'BOUND_AT_001',
            refresh_token: 'BOUND_RT_001',
            token_type: 'bearer',
            expires_in: 21600,
            scope: 'offline_access read write',
            user_id: '123',
          });
        }
        return Response.json({ id: '123' });
      },
    });

    // /users/me sin intercambio previo debe bloquearse con token_binding_mismatch.
    await expect(
      mediator.mediate('GET', 'https://api.mercadolibre.com/users/me', { headers: { authorization: 'Bearer ARBITRARY_AT' } }),
    ).rejects.toThrow('egress_denied');
    expect(auditLog[0].blockReason).toBe('token_binding_mismatch');

    // Intercambio seguido de /users/me con token distinto también falla y consume la vinculación.
    await mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', { body: validForm });
    await expect(
      mediator.mediate('GET', 'https://api.mercadolibre.com/users/me', { headers: { authorization: 'Bearer OTHER_AT' } }),
    ).rejects.toThrow('egress_denied');
    expect(auditLog[2].blockReason).toBe('token_binding_mismatch');

    // Intercambio seguido de /users/me con el token exacto emitido sí pasa una sola vez.
    await mediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token', { body: validForm });
    const meRes = await mediator.mediate('GET', 'https://api.mercadolibre.com/users/me', { headers: { authorization: 'Bearer BOUND_AT_001' } });
    expect(meRes.status).toBe(200);
    await expect(
      mediator.mediate('GET', 'https://api.mercadolibre.com/users/me', { headers: { authorization: 'Bearer BOUND_AT_001' } }),
    ).rejects.toThrow('egress_denied');

    // Si getGrant() falla (p. ej. PostgreSQL caído), se registra fallback de auditoría sin filtrar secretos ni abrir socket.
    const fallbackLog: Array<{ blockReason: string | null; normalizedPath: string }> = [];
    const logged: string[] = [];
    const origErr = console.error;
    console.error = (...args: unknown[]) => logged.push(args.map(String).join(' '));
    try {
      const brokenDbMediator = egress.createMediator({
        db: { query: async () => { throw new Error('pg_down'); } },
        getGrant: async () => { throw new Error('pg_down'); },
        memoryAudit: fallbackLog,
      });
      await expect(
        brokenDbMediator.mediate('POST', 'https://api.mercadolibre.com/oauth/token?code=SECRET_Q', { body: validForm }),
      ).rejects.toThrow('egress_denied');
    } finally {
      console.error = origErr;
    }
    expect(fallbackLog).toHaveLength(1);
    expect(fallbackLog[0].blockReason).toBe('audit_db_unavailable');
    expect(fallbackLog[0].normalizedPath).toBe('/oauth/token');
    expect(logged[0]).toContain('api_audit_fallback');
    expect(logged[0]).not.toContain('SECRET_Q');
  });
});
