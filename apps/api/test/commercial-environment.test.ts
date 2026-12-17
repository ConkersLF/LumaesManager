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
    expect(tunCompose).not.toMatch(/pgdata|pgkey|rediskey|apikey|admin|proxykey|noTLSVerify|ports\s*:/i);

    const provScript = readFileSync(join(repoRoot, 'scripts/commercial-provision.ps1'), 'utf8');
    const bkpScript = readFileSync(join(repoRoot, 'scripts/commercial-backup.ps1'), 'utf8');
    const ctlScript = readFileSync(join(repoRoot, 'scripts/commercial-control.ps1'), 'utf8');
    expect(provScript).toContain('-AsSecureString');
    expect(provScript).toContain('ZeroFreeBSTR');
    expect(provScript).toContain('Prohibido ubicar secretos o respaldos dentro del repositorio.');
    expect(bkpScript).toContain('[System.IO.FileMode]::CreateNew');
    expect(bkpScript).toContain('Prohibido guardar o leer respaldos dentro del repositorio.');
    expect(ctlScript).not.toMatch(/docker[^\n]*\bdown\b[^\n]*(\s-v\b|--volumes\b)/i);
  });
});
