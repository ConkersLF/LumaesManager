'use strict';
const https = require('node:https');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const { file, optionalFile, check, hash, db, random, loadSecrets, parseStrictJson } = require('./common.cjs');
const { receive } = require('./receiver.cjs');
const { states, prepareRequest, callbackRequest, coordinator, AUTH_TTL_SEC, CONFIRM_TTL_SEC } = require('./oauth.cjs');
const { startMediatorProcess, createMediator } = require('./egress.cjs');
const { getPolicyDescriptor } = require('./scope-policy.cjs');

const role = process.argv[2];
const manager = 'manager.lumaes.store';
const apiHost = 'api.lumaes.store';
const demoHost = 'demo.lumaes.store';
const hook = '/webhooks/mercadolibre';
const preparePath = '/auth/mercadolibre/prepare';
const callback = '/auth/mercadolibre/callback';
const home = '/integracion/mercadolibre';
const continuePath = '/integracion/mercadolibre/continue';

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const headers = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
  'strict-transport-security': 'max-age=86400',
  'content-type': 'text/html; charset=utf-8',
};

const ERROR_LABELS = {
  access_denied: 'Autorización cancelada por el usuario',
  provider_error: 'Error devuelto por el proveedor externo',
  identity_missing: 'Identificador de vendedor ausente o inválido en /users/me',
  identity_mismatch: 'Identidad devuelta incompatible con el vendedor autorizado',
  scope_omitted: 'El proveedor omitió los permisos',
  scope_empty: 'Lista de permisos vacía',
  scope_invalid_type: 'Tipo de permisos incompatible',
  scope_invalid_format: 'Caracteres no permitidos en los permisos',
  scope_too_long: 'Lista de permisos demasiado larga',
  scope_missing: 'Permisos OAuth indispensables ausentes en respuesta de Mercado Libre',
  scope_unexpected: 'Permisos OAuth inesperados devueltos por Mercado Libre',
  scope_invalid: 'Formato o valores inválidos en scope devuelto por Mercado Libre',
  refresh_token_missing: 'Refresh Token ausente en respuesta de Mercado Libre',
  token_invalid: 'Credenciales devueltas con formato o vigencia incompatibles',
  token_expired: 'Token expirado antes de completar la verificación',
  response_invalid: 'Respuesta externa ambigua o incompatible',
  policy_mismatch: 'Política OAuth asimétrica entre servicios',
  policy_config_invalid: 'Configuración de política OAuth inválida',
  policy_sync_required: 'Falta verificación de política entre servicios',
  uncertain: 'Resultado incierto en intercambio (sin reintento automático)',
  owner_revoked: 'Revocada por el propietario',
  window_closed: 'Ventana puntual cerrada por el propietario',
  stop: 'Detenida por corte de emergencia',
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function presentQuarantineView(row, flow, mlMode, sameSession = true) {
  const mode = mlMode || row.mode || states[1];
  if (row.stopped || mode === states[0]) {
    return {
      title: 'Integración deshabilitada',
      detail: row.stopped ? 'Corte de emergencia STOP activo. Egreso y OAuth bloqueados.' : 'Estado DESHABILITADO.',
      connectDisabled: true,
    };
  }
  if (!flow) {
    return {
      title: 'Preparación',
      detail: 'Entorno comercial en cuarentena sin autorización vinculada. Integración deshabilitada.',
      connectDisabled: true,
    };
  }
  if (['pending', 'returned', 'exchanging'].includes(flow.status)) {
    const suffix = !sameSession ? ' · Sesión distinta a la original' : '';
    return {
      title: 'Autorización puntual',
      detail: 'Flujo puntual en curso (' + escapeHtml(flow.status) + suffix + '). Sin conexión comercial activa.',
      connectDisabled: true,
    };
  }
  if (flow.status === 'held') {
    const validated = flow.identity_id === row.seller;
    return {
      title: validated ? 'Cuenta en cuarentena · Identidad validada' : 'Cuenta en cuarentena',
      detail: validated
        ? 'Identidad validada (' + escapeHtml(flow.identity_id) + '). Credenciales en cuarentena. Sin conexión comercial activa.'
        : 'Credenciales en cuarentena pendientes de validación.',
      connectDisabled: true,
    };
  }
  if (flow.status === 'revoked') {
    return {
      title: 'Revocación',
      detail: 'Autorización en cuarentena revocada (' + escapeHtml(ERROR_LABELS[flow.reason] || 'revocada') + '). Preparación activa.',
      connectDisabled: true,
    };
  }
  return {
    title: 'Error',
    detail: 'Autorización rechazada o incierta (' + escapeHtml(ERROR_LABELS[flow.reason] || 'revisar auditoría') + ').',
    connectDisabled: true,
  };
}

function safeEqualText(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function sanitizeHeadersForProxy(upstreamHeaders) {
  const out = {};
  for (const [k, v] of Object.entries(upstreamHeaders || {})) {
    if (!HOP_BY_HOP.has(k.toLowerCase()) && v !== undefined) out[k] = v;
  }
  return out;
}

function createMediatedTransport(egressUrl, caPem, clientCertPem = null, clientKeyPem = null) {
  return async function transport(url, opts, meta = {}) {
    const u = new URL(egressUrl);
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify({
        method: opts.method,
        url,
        headers: opts.headers || {},
        formBody: opts.body ? opts.body.toString() : null,
        windowId: meta.windowId,
        correlationId: meta.correlationId,
        attempt: meta.attempt,
        apiPolicyMode: meta.apiPolicyMode,
        apiScopePolicyVersion: meta.apiScopePolicyVersion,
        apiReviewValid: meta.apiReviewValid,

      });
      const req = https.request(
        {
          hostname: u.hostname,
          port: Number(u.port || 443),
          path: '/mediate',
          method: 'POST',
          ca: caPem,
          ...(clientCertPem && clientKeyPem ? { cert: clientCertPem, key: clientKeyPem } : {}),
          servername: u.hostname,
          headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) },
          timeout: 8000,
        },
        res => {
          const chunks = [];
          res.on('data', c => chunks.push(c));
          res.on('end', () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (res.statusCode !== 200) {
                const err = Error(body.error || 'egress_denied');
                err.blockReason = body.error || 'egress_denied';
                return reject(err);
              }
              resolve({
                status: body.status,
                redirected: false,
                headers: { get: k => (String(k).toLowerCase() === 'content-type' ? body.contentType : null) },
                text: async () => body.body,
              });
            } catch (err) {
              reject(err);
            }
          });
        },
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(Error('timeout'));
      });
      req.end(payload);
    });
  };
}

function probeEgressPolicy(egressUrl, caPem, clientCertPem = null, clientKeyPem = null) {
  const apiDesc = getPolicyDescriptor();
  if (!apiDesc.rawReviewValid) {
    const err = Error('policy_config_invalid');
    err.blockReason = 'policy_config_invalid';
    return Promise.reject(err);
  }
  const u = new URL(egressUrl);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: u.hostname,
        port: Number(u.port || 443),
        path: '/__policy_status',
        method: 'GET',
        ca: caPem,
        ...(clientCertPem && clientKeyPem ? { cert: clientCertPem, key: clientKeyPem } : {}),
        servername: u.hostname,
        timeout: 2500,
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          try {
            const body = parseStrictJson(Buffer.concat(chunks).toString('utf8'));
            if (res.statusCode === 409 || body.rawReviewValid === false) {
              const err = Error('policy_config_invalid');
              err.blockReason = 'policy_config_invalid';
              return reject(err);
            }
            if (res.statusCode !== 200 || body.ok !== true) {
              const err = Error('policy_sync_required');
              err.blockReason = 'policy_sync_required';
              return reject(err);
            }
            if (body.policyMode !== apiDesc.policyMode || body.scopePolicyVersion !== apiDesc.scopePolicyVersion) {
              const err = Error('policy_mismatch');
              err.blockReason = 'policy_mismatch';
              return reject(err);
            }
            resolve({ api: apiDesc, egress: body });
          } catch {
            const err = Error('policy_sync_required');
            err.blockReason = 'policy_sync_required';
            reject(err);
          }
        });
      },
    );
    req.on('error', () => {
      const err = Error('policy_sync_required');
      err.blockReason = 'policy_sync_required';
      reject(err);
    });
    req.on('timeout', () => {
      req.destroy();
      const err = Error('policy_sync_required');
      err.blockReason = 'policy_sync_required';
      reject(err);
    });
    req.end();
  });
}

async function start() {
  const mlMode = process.env.ML_MODE;
  const syntheticHarness = process.env.ML_SYNTHETIC_OAUTH_HARNESS === 'isolated-browser-test';

  check(
    process.env.APP_ENV === 'commercial' &&
      !process.env.FRONTEND_TEST &&
      !process.env.SIM_BASE_URL &&
      !process.env.SIM_KEY &&
      !process.env.F05_SECRET &&
      !process.env.F07_SECRET,
  );

  if (['migrate', 'guard', 'upgrade_v2', 'upgrade_v3', 'open-auth', 'close-auth', 'drain-status', 'update-seller', 'rekey', 'stop', 'backup', 'verify', 'rehydrate'].includes(role)) {
    const b = loadSecrets('admin');
    return require('./admin.cjs')(b, role);
  }

  const b = loadSecrets(role);
  check(role === b.role);

  const allowSyntheticAuth = syntheticHarness && b.lab === true && mlMode === states[2];
  const allowRealPunctualAuth = !syntheticHarness && b.lab === false && mlMode === states[2];
  const allowAuth = allowSyntheticAuth || allowRealPunctualAuth;
  check([states[0], states[1]].includes(mlMode) || allowAuth);
  if (role === 'api' || role === 'egress') check(getPolicyDescriptor().rawReviewValid, 'policy_config_invalid');

  const sql = { web: 'panel', receiver: 'intake', api: 'oauth', egress: 'egress_mediator' }[role];
  const pool = sql ? db(sql, b.password) : null;
  if (pool) {
    const row = (await pool.query('SELECT id,app,seller,version,lab FROM installation')).rows[0];
    for (const k of Object.keys(row)) check(row[k] === b[k]);
  }

  if (role === 'egress') {
    check(!syntheticHarness);
    const selfCert = file('cert');
    const selfKey = file('key');
    const apiPeer = file('api');
    const mediator = createMediator({
      db: pool,
      installationId: b.id,
      expectedSeller: b.seller,
      expectedClientId: b.app,
      expectedRedirectUri: 'https://api.lumaes.store/auth/mercadolibre/callback',
      enforceWindowDb: true,
      requirePolicySync: true,
      component: 'egress_mediator',
      getGrant: async () => {
        if (mlMode !== states[2]) return { mode: mlMode, generation: 0, expires: 0, enforceWindow: true };
        const inst = (await pool.query('SELECT generation,mode,stopped FROM installation WHERE id=$1', [b.id])).rows[0];
        const win = (
          await pool.query(
            "SELECT window_id,expires_at FROM auth_windows WHERE status='active' AND expires_at > now() ORDER BY opened_at DESC LIMIT 1",
          )
        ).rows[0];
        return {
          mode: inst?.stopped ? states[0] : (inst?.mode || mlMode),
          generation: inst?.generation ?? 0,
          expires: win ? new Date(win.expires_at).getTime() : 0,
          enforceWindow: true,
        };
      },
    });
    return startMediatorProcess(mediator, {
      host: '0.0.0.0',
      port: 8443,
      allowedPeerCn: 'api',
      tlsOptions: {
        cert: selfCert,
        key: selfKey,
        minVersion: 'TLSv1.2',
        requestTimeout: 20000,
    headersTimeout: 10000,
    
        requestCert: true,
        rejectUnauthorized: true,
        ca: [selfCert, apiPeer],
      },
    });
  }

  let redis = null;
  if (role === 'api') {
    await pool.query('SELECT ticket FROM permissions LIMIT 0');
    const Redis = require(require.resolve('ioredis', { paths: ['/workspace/apps/api'] }));
    redis = new Redis({ host: 'redis', password: b.redis, maxRetriesPerRequest: 1, connectTimeout: 2000 });
    redis.on('error', () => {});
    check((await redis.ping()) === 'PONG');
  }

  const trust = {};
  if (role === 'proxy') {
    for (const n of ['web', 'api', 'receiver']) trust[n] = file(n);
  }

  const selfCert = file('cert');
  const selfKey = file('key');
  const peerCas = [selfCert];
  const proxyPeer = optionalFile('proxy');
  if (proxyPeer) peerCas.push(proxyPeer);
  const webPeer = role === 'api' ? optionalFile('web') : null;
  if (webPeer) peerCas.push(webPeer);
  const apiPeer = role === 'web' ? optionalFile('api') : null;
  const enforceMtls = role !== 'proxy' && proxyPeer !== null;

  let oauthHarnessCfg = null;
  if (role === 'api' && allowSyntheticAuth) {
    const authUrl = process.env.SYNTHETIC_AUTH_URL;
    const egressUrl = process.env.SYNTHETIC_EGRESS_URL;
    const synthCa = optionalFile('synth_ca');
    check(
      typeof authUrl === 'string' &&
        authUrl.startsWith('https://') &&
        !authUrl.includes('mercadolibre.com.mx') &&
        typeof egressUrl === 'string' &&
        egressUrl.startsWith('https://') &&
        !egressUrl.includes('api.mercadolibre.com') &&
        synthCa,
    );
    oauthHarnessCfg = {
      authUrl,
      transport: createMediatedTransport(egressUrl, synthCa),
    };
  } else if (role === 'api' && allowRealPunctualAuth) {
    const egressUrl = process.env.EGRESS_URL;
    const egressCa = optionalFile('egress');
    check(egressUrl === 'https://egress:8443' && egressCa && typeof b.client === 'string', 'closed');
    const rawTransport = createMediatedTransport(egressUrl, egressCa, selfCert, selfKey);
    const verifyPolicySymmetry = () => probeEgressPolicy(egressUrl, egressCa, selfCert, selfKey);
    oauthHarnessCfg = {
      authUrl: null,
      transport: rawTransport,
      verifyPolicySymmetry,
    };
  }

  async function getActiveRealWindow(instGen) {
    const res = await pool.query(
      "SELECT window_id,generation,seller,expires_at,token_calls FROM auth_windows WHERE status='active' AND expires_at > now() AND generation=$1 AND seller=$2 ORDER BY opened_at DESC LIMIT 1",
      [instGen, b.seller],
    );
    return res.rows[0] || null;
  }

  async function buildOAuthService(sessionSecret, csrf, instGen) {
    if (!allowAuth || !oauthHarnessCfg) return null;
    if (allowRealPunctualAuth) {
      const win = await getActiveRealWindow(instGen);
      check(win && win.token_calls === 0, 'no_active_window');
      const grant = {
        mode: states[2],
        session: sessionSecret,
        csrf,
        ticket: random(),
        generation: instGen,
        expires: Math.min(Date.now() + (AUTH_TTL_SEC + CONFIRM_TTL_SEC) * 1000, new Date(win.expires_at).getTime()),
        seller: b.seller,
        lab: false,
        windowId: win.window_id,
      };
      return {
        grant,
        coord: coordinator(pool, b, b.client, oauthHarnessCfg.transport, grant, redis, {
          verifyPolicySymmetry: oauthHarnessCfg.verifyPolicySymmetry,
        }),
      };
    }
    const grant = {
      mode: states[2],
      session: sessionSecret,
      csrf,
      ticket: random(),
      generation: instGen,
      expires: Date.now() + CONFIRM_TTL_SEC * 3000,
      seller: b.seller,
      lab: true,
    };
    return {
      grant,
      coord: coordinator(pool, b, b.client, oauthHarnessCfg.transport, grant, redis, { authUrl: oauthHarnessCfg.authUrl }),
    };
  }

  const grantsBySessionHash = new Map();
  const grantsByStateHash = new Map();

  function callApiInternal(method, internalPath, payload) {
    return new Promise((resolve, reject) => {
      const data = JSON.stringify(payload || {});
      const req = https.request(
        {
          hostname: 'api',
          servername: 'api',
          port: 8443,
          path: internalPath,
          method,
          ca: apiPeer,
          cert: selfCert,
          key: selfKey,
          headers: { host: 'api', 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) },
          timeout: 17000,
        },
        res => {
          const chunks = [];
          res.on('data', c => chunks.push(c));
          res.on('end', () => {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') });
            } catch {
              resolve({ status: res.statusCode, data: {} });
            }
          });
        },
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(Error('timeout'));
      });
      req.end(data);
    });
  }

  let count = 0;
  let logins = 0;
  setInterval(() => { count = 0; }, 1000).unref();
  setInterval(() => { logins = 0; }, 60000).unref();

  const tlsOptions = {
    cert: selfCert,
    key: selfKey,
    minVersion: 'TLSv1.2',
    requestTimeout: 20000,
    headersTimeout: 10000,

    ...(enforceMtls ? { requestCert: true, rejectUnauthorized: true, ca: peerCas } : {}),
  };

  const server = https.createServer(tlsOptions, async (req, res) => {
    function send(s, body = '', extra = {}) {
      if (!res.headersSent) {
        res.writeHead(s, { ...headers, ...extra });
        res.end(body);
      }
    }
    try {
      const host = req.headers.host;
      const path = req.url;
      const cleanPath = path.split('?')[0];
      const method = req.method;
      if (role !== 'proxy' && path === '/__health_probe' && method === 'GET' && host === role) {
        return send(200, '');
      }
      if (role === 'proxy' && path === '/__health_probe' && method === 'GET' && host === 'proxy') {
        return send(200, '');
      }
      if (++count > 300) return send(429);

      if (host === demoHost) return send(404);

      if (role === 'api' && host === 'api' && method === 'POST' && path.startsWith('/internal/oauth/')) {
        if (!allowAuth) return send(403);
        const parts = [];
        let len = 0;
        for await (const c of req) {
          len += c.length;
          if (len > 8192) return send(413);
          parts.push(c);
        }
        const body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
        const inst = (await pool.query('SELECT generation,stopped,mode FROM installation WHERE id=$1', [b.id])).rows[0];
        if (!inst || inst.stopped || inst.mode !== states[2]) return send(403, JSON.stringify({ error: 'blocked' }), { 'content-type': 'application/json' });

        if (path === '/internal/oauth/start') {
          let built;
          try {
            built = await buildOAuthService(body.sessionToken, body.csrf, inst.generation);
            if (typeof oauthHarnessCfg?.verifyPolicySymmetry === 'function') {
              await oauthHarnessCfg.verifyPolicySymmetry();
            }
          } catch (err) {
            return send(
              403,
              JSON.stringify({ error: err?.blockReason || err?.message || 'no_active_window' }),
              { 'content-type': 'application/json' },
            );
          }
          grantsBySessionHash.set(hash(body.sessionToken), built.grant);
          const started = await built.coord.begin({
            owner: true,
            session: body.sessionToken,
            origin: 'https://' + manager,
            site: 'same-origin',
            csrf: body.csrf,
          });
          grantsByStateHash.set(started.key, built.grant);
          return send(200, JSON.stringify({ prepareUrl: started.prepareUrl, state: started.key }), { 'content-type': 'application/json' });
        }
        if (path === '/internal/oauth/confirm') {
          const flowRow = (
            await pool.query("SELECT state FROM flows WHERE session_hash=$1 AND generation=$2 AND status='returned' ORDER BY created DESC LIMIT 1", [
              hash(body.sessionToken),
              inst.generation,
            ])
          ).rows[0];
          const activeGrant = (flowRow && grantsByStateHash.get(flowRow.state)) || grantsBySessionHash.get(hash(body.sessionToken));
          if (!activeGrant || activeGrant.session !== body.sessionToken || activeGrant.generation !== inst.generation) {
            return send(403, JSON.stringify({ error: 'session_mismatch' }), { 'content-type': 'application/json' });
          }
          if (!flowRow) return send(400, JSON.stringify({ error: 'no_flow' }), { 'content-type': 'application/json' });
          const tx = oauthHarnessCfg.transport;
          const svc = coordinator(
            pool,
            b,
            b.client,
            tx,
            activeGrant,
            redis,
            allowSyntheticAuth
              ? { authUrl: oauthHarnessCfg.authUrl }
              : { verifyPolicySymmetry: oauthHarnessCfg.verifyPolicySymmetry },
          );
          const outcome = await svc.finish(flowRow.state, body.sessionToken);
          grantsByStateHash.delete(flowRow.state);
          return send(200, JSON.stringify({ outcome }), { 'content-type': 'application/json' });
        }
        if (path === '/internal/oauth/revoke') {
          const flowRow = (
            await pool.query(
              "SELECT state,session_hash FROM flows WHERE generation=$1 AND (status IN ('pending','returned','held','uncertain','rejected') OR (status='exchanging' AND updated < now() - interval '30 seconds')) ORDER BY (status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC LIMIT 1",
              [inst.generation],
            )
          ).rows[0];
          if (!flowRow || flowRow.session_hash !== hash(body.sessionToken)) {
            return send(403, JSON.stringify({ error: 'session_mismatch' }), { 'content-type': 'application/json' });
          }
          const activeGrant = grantsByStateHash.get(flowRow.state) || grantsBySessionHash.get(hash(body.sessionToken));
          const svc = coordinator(pool, b, b.client, oauthHarnessCfg.transport, {
            ...(activeGrant || {}),
            ticket: activeGrant?.ticket || random(),
            session: body.sessionToken,
            generation: inst.generation,
            expires: Date.now() + 60000,
            mode: states[2],
            seller: b.seller,
            lab: b.lab,
          }, redis, allowSyntheticAuth ? { authUrl: oauthHarnessCfg.authUrl } : {});
          const outcome = await svc.revoke(flowRow.state, body.sessionToken);
          grantsByStateHash.delete(flowRow.state);
          return send(200, JSON.stringify({ outcome }), { 'content-type': 'application/json' });
        }
        return send(404);
      }

      const target =
        host === manager &&
        ((path === home && method === 'GET') ||
          (path === continuePath && method === 'GET') ||
          (path === '/login' && method === 'POST') ||
          (path === '/logout' && method === 'POST') ||
          ((path === home + '/start' || path === home + '/confirm' || path === home + '/revoke') && method === 'POST'))
          ? 'web'
          : host === apiHost && path === hook && method === 'POST'
            ? 'receiver'
            : host === apiHost && method === 'GET' && (cleanPath === callback || cleanPath === preparePath)
              ? 'api'
              : null;

      if (!target || (role !== 'proxy' && role !== target)) return send(404);
      if (target === 'api' && path.length > 4096) return send(414);
      if (target === 'receiver' && !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || '')) {
        return send(415);
      }
      const cl = Number(req.headers['content-length']);
      if (Number.isFinite(cl) && cl > 8192) return send(413);

      const parts = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 8192) return send(413);
        parts.push(part);
      }
      const raw = Buffer.concat(parts);

      if (role === 'proxy') {
        const h = { host };
        for (const k of ['accept', 'cookie', 'content-type', 'origin', 'sec-fetch-site', 'x-csrf-token']) {
          if (req.headers[k]) h[k] = req.headers[k];
        }
        const out = https.request(
          {
            hostname: target,
            servername: target,
            port: 8443,
            path,
            method,
            ca: trust[target],
            cert: selfCert,
            key: selfKey,
            headers: h,
            timeout: 18500,
          },
          r => {
            res.writeHead(r.statusCode, sanitizeHeadersForProxy(r.headers));
            r.pipe(res);
          },
        );
        out.on('error', () => send(503));
        out.on('timeout', () => out.destroy());
        out.end(raw);
        return;
      }

      if (role === 'receiver') {
        const result = await receive(pool, raw, b);
        return send(result.status, '', b.lab && result.ms ? { 'server-timing': 'db;dur=' + result.ms } : {});
      }

      if (role === 'api') {
        if (!allowAuth) {
          const reply = cleanPath === preparePath ? await prepareRequest(req, null) : await callbackRequest(req, null);
          return send(reply.status, '', reply.headers);
        }
        const inst = (await pool.query('SELECT generation,stopped,mode FROM installation WHERE id=$1', [b.id])).rows[0];
        if (!inst || inst.stopped || inst.mode !== states[2]) {
          const reply = cleanPath === preparePath ? await prepareRequest(req, null) : await callbackRequest(req, null);
          return send(reply.status, '', reply.headers);
        }
        const reqUrl = new URL(req.url, 'https://' + apiHost);
        const rawState = reqUrl.searchParams.get('state');
        const stateKey = rawState && /^[\w-]{43}$/.test(rawState) ? hash(rawState) : null;
        const flowLookup = stateKey
          ? (await pool.query('SELECT session_hash FROM flows WHERE state=$1', [stateKey])).rows[0]
          : null;
        const activeGrant =
          (stateKey && grantsByStateHash.get(stateKey)) ||
          (flowLookup && grantsBySessionHash.get(flowLookup.session_hash)) ||
          (allowSyntheticAuth
            ? {
                mode: states[2],
                generation: inst.generation,
                expires: Date.now() + 60000,
                seller: b.seller,
                lab: true,
                session: 'none',
                ticket: 'none',
              }
            : null);
        if (!activeGrant || activeGrant.generation !== inst.generation) {
          const reply = cleanPath === preparePath ? await prepareRequest(req, null) : await callbackRequest(req, null);
          return send(reply.status, '', reply.headers);
        }
        const svc = coordinator(pool, b, b.client, oauthHarnessCfg.transport, activeGrant, redis, allowSyntheticAuth ? { authUrl: oauthHarnessCfg.authUrl } : {});
        const reply = cleanPath === preparePath ? await prepareRequest(req, svc) : await callbackRequest(req, svc);
        return send(reply.status, '', reply.headers);
      }

      // role === 'web'
      const inst = (await pool.query('SELECT stopped,mode,seller,generation FROM installation')).rows[0];

      if (path === continuePath && method === 'GET') {
        return send(
          200,
          '<h1>Retorno OAuth</h1><p>Regreso seguro registrado sin parámetros en URL.</p><a id="continue-panel" href="/integracion/mercadolibre">Continuar en Lumaes</a>',
        );
      }

      if (path === '/login' && method === 'POST') {
        if (++logins > 6) return send(429);
        if (
          req.headers.origin !== 'https://' + manager ||
          req.headers['sec-fetch-site'] !== 'same-origin' ||
          req.headers['content-type'] !== 'application/x-www-form-urlencoded'
        ) {
          return send(403);
        }
        if (inst.stopped || mlMode === states[0]) return send(403);
        const form = new URLSearchParams(raw.toString());
        if (
          form.size !== 2 ||
          form.get('user') !== 'OWNER' ||
          !form.get('password') ||
          !crypto.timingSafeEqual(crypto.scryptSync(form.get('password'), b.salt, 32), Buffer.from(b.digest, 'hex'))
        ) {
          return send(401);
        }
        const session = random();
        const csrf = random();
        await pool.query(
          "INSERT INTO panel_sessions(digest,csrf,generation,expires) VALUES($1,$2,$3,now()+interval '15 minutes')",
          [hash(session), csrf, inst.generation],
        );
        return send(303, '', {
          'set-cookie': '__Host-owner=' + session + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=900',
          location: home,
        });
      }

      const matches = [...(req.headers.cookie || '').matchAll(/(?:^|; *)__Host-owner=([\w-]{43})(?:$|(?=;))/g)];
      if (matches.length !== 1) {
        return send(
          401,
          '<form action="/login" method="post"><input name="user"><input name="password" type="password"><button type="submit">Entrar</button></form>',
          { 'referrer-policy': 'same-origin' },
        );
      }
      const sessionToken = matches[0][1];
      const sessDigest = hash(sessionToken);
      const sessRow = (
        await pool.query(
          'SELECT csrf,generation,expires,revoked FROM panel_sessions WHERE digest=$1',
          [sessDigest],
        )
      ).rows[0];
      if (!sessRow || sessRow.revoked || new Date(sessRow.expires) <= new Date() || sessRow.generation !== inst.generation || inst.stopped) {
        return send(
          401,
          '<form action="/login" method="post"><input name="user"><input name="password" type="password"><button type="submit">Entrar</button></form>',
          { 'referrer-policy': 'same-origin' },
        );
      }

      if (method === 'POST') {
        if (req.headers.origin !== 'https://' + manager || req.headers['sec-fetch-site'] !== 'same-origin') {
          return send(403);
        }
        const form = /^application\/x-www-form-urlencoded/i.test(req.headers['content-type'] || '')
          ? new URLSearchParams(raw.toString())
          : null;
        const providedCsrf = req.headers['x-csrf-token'] || form?.get('csrf');

        if (!allowAuth) {
          if (path === '/logout') {
            // Backward compat if existing trial has no form CSRF on logout when !allowSyntheticAuth, OR require CSRF when sent:
            if (providedCsrf && !safeEqualText(String(providedCsrf), sessRow.csrf)) return send(403);
            await pool.query('UPDATE panel_sessions SET revoked=true WHERE digest=$1', [sessDigest]);
            return send(303, '', {
              'set-cookie': '__Host-owner=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict',
              location: home,
            });
          }
          // In PREPARACION / DESHABILITADO all authorization start/confirm/revoke mutations remain blocked.
          return send(403, 'Integración en preparación');
        }

        if (!safeEqualText(String(providedCsrf || ''), sessRow.csrf)) return send(403, 'CSRF inválido');

        if (path === '/logout') {
          await pool.query('UPDATE panel_sessions SET revoked=true WHERE digest=$1', [sessDigest]);
          return send(303, '', {
            'set-cookie': '__Host-owner=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict',
            location: home,
          });
        }

        const actionMap = {
          [home + '/start']: '/internal/oauth/start',
          [home + '/confirm']: '/internal/oauth/confirm',
          [home + '/revoke']: '/internal/oauth/revoke',
        };
        const upstreamPath = actionMap[path];
        if (!upstreamPath) return send(404);
        const reply = await callApiInternal('POST', upstreamPath, { sessionToken, csrf: sessRow.csrf });
        if (reply.status !== 200) return send(reply.status, escapeHtml(reply.data.error || 'blocked'));
        if (reply.data.prepareUrl) {
          if (req.headers.accept === 'application/json' || req.headers['content-type'] === 'application/json') {
            return send(200, JSON.stringify({ prepareUrl: reply.data.prepareUrl }), {
              'content-type': 'application/json; charset=utf-8',
              'referrer-policy': 'same-origin',
            });
          }
          return send(303, '', { location: reply.data.prepareUrl });
        }
        return send(303, '', { location: home });
      }

      const flow = (
        await pool.query(
          "SELECT status,reason,identity_id,created,updated,session_hash,(status='exchanging' AND updated < now() - interval '30 seconds') AS stale_exchanging FROM flows ORDER BY (status IN ('held','returned','exchanging')) DESC, updated DESC, created DESC LIMIT 1",
        )
      ).rows[0];
      const sameSession = !flow || flow.session_hash === sessDigest;
      const view = presentQuarantineView(inst, flow, mlMode, sameSession);
      let controls = '<button type="button" disabled>Conectar</button>';
      let extraCsp = {};
      if (allowAuth && !inst.stopped && inst.mode === states[2]) {
        let hasWindow = b.lab === true;
        if (allowRealPunctualAuth) {
          try {
            const win = (
              await pool.query(
                "SELECT window_id,token_calls FROM auth_windows WHERE status='active' AND expires_at > now() AND generation=$1 AND seller=$2 LIMIT 1",
                [inst.generation, inst.seller],
              )
            ).rows[0];
            hasWindow = Boolean(win && win.token_calls === 0);
          } catch {
            hasWindow = false;
          }
        }
        const scriptNonce = random();
        const csrfInput = '<input type="hidden" name="csrf" value="' + escapeHtml(sessRow.csrf) + '">';
        extraCsp = {
          'content-security-policy':
            "default-src 'none'; script-src 'nonce-" + scriptNonce + "'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
        };
        controls =
          (hasWindow
            ? '<button id="btn-start" type="button">Autorizar puntual</button>' +
              '<script nonce="' + scriptNonce + '">document.getElementById("btn-start").onclick=async()=>{const r=await fetch("/integracion/mercadolibre/start",{method:"POST",redirect:"error",headers:{"accept":"application/json","content-type":"application/json","x-csrf-token":' +
              JSON.stringify(sessRow.csrf) +
              '},body:"{}"});if(r.ok){const d=await r.json();location.assign(d.prepareUrl);}};</script>'
            : '<button type="button" disabled>Conectar</button>') +
          (flow && flow.status === 'returned' && sameSession
            ? '<form action="/integracion/mercadolibre/confirm" method="post">' + csrfInput + '<button id="btn-confirm" type="submit">Confirmar canje</button></form>'
            : '') +
          (flow && (['pending', 'returned', 'held', 'uncertain', 'rejected'].includes(flow.status) || flow.stale_exchanging) && sameSession
            ? '<form action="/integracion/mercadolibre/revoke" method="post">' + csrfInput + '<button id="btn-revoke" type="submit">Revocar</button></form>'
            : '') +
          '<form action="/logout" method="post">' + csrfInput + '<button id="btn-logout" type="submit">Cerrar sesión</button></form>';
      }
      return send(
        200,
        '<h1>Mercado Libre</h1><p id="view-title">' +
          escapeHtml(view.title) +
          '</p><p id="view-detail">' +
          escapeHtml(view.detail) +
          '</p>' +
          controls,
        { 'referrer-policy': 'same-origin', ...extraCsp },
      );
    } catch {
      send(503);
    }
  });
  server.listen(8443, '0.0.0.0');
}

if (require.main === module) {
  start().catch(() => {
    console.error('Commercial startup refused');
    process.exit(1);
  });
}

module.exports = {
  presentQuarantineView,
  sanitizeHeadersForProxy,
  safeEqualText,
  createMediator,
  startMediatorProcess,
  createMediatedTransport,
  probeEgressPolicy,
};