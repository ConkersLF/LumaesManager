'use strict';
const https = require('node:https');
const http = require('node:http');
const net = require('node:net');
const dns = require('node:dns');
const crypto = require('node:crypto');
const { check, parseStrictJson } = require('./common.cjs');
const { identityScope, getPolicyDescriptor } = require('./scope-policy.cjs');

const ORIGIN = 'https://api.mercadolibre.com';
const DEFAULT_REDIRECT_URI = 'https://api.lumaes.store/auth/mercadolibre/callback';
const ALLOWED_EXCHANGE_KEYS = new Set(['grant_type', 'client_id', 'client_secret', 'code', 'code_verifier', 'redirect_uri']);
const REQUIRED_EXCHANGE_KEYS = ['grant_type', 'client_id', 'client_secret', 'code', 'code_verifier', 'redirect_uri'];

function isPublicIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a >= 224) return false;
  return true;
}

function isPublicIp(rawIp) {
  if (typeof rawIp !== 'string') return false;
  const ip = rawIp.trim().toLowerCase();
  const ver = net.isIP(ip);
  if (ver === 4) return isPublicIpv4(ip);
  if (ver === 6) {
    if (ip === '::' || ip === '::1') return false;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isPublicIpv4(mapped);
    }
    const first = parseInt(ip.split(':')[0] || '0', 16);
    if (!Number.isFinite(first)) return false;
    if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7 ULA
    if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return false; // ff00::/8 multicast
    if ((first & 0xe000) !== 0x2000) return false; // Require global unicast 2000::/3
    return true;
  }
  return false;
}

function createPinnedLookup(resolver = dns.promises.lookup) {
  return async function pinnedLookup(hostname, options, cb) {
    const callback = typeof options === 'function' ? options : cb;
    try {
      const wantAll = typeof options === 'object' && options?.all === true;
      const results = await resolver(hostname, { all: true, verbatim: true });
      const list = Array.isArray(results) ? results : [results];
      check(list.length > 0, 'dns_empty');
      for (const entry of list) {
        if (!isPublicIp(entry.address)) throw Object.assign(Error('egress_denied'), { blockReason: 'private_ip_denied' });
      }
      if (wantAll) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    } catch (e) {
      callback(e instanceof Error ? e : Error('egress_denied'));
    }
  };
}

function classifyAndValidate(method, rawUrl, opts = {}, stateMode = 'PREPARACION', policyConfig = {}) {
  const m = String(method || '').toUpperCase();
  if (stateMode !== 'AUTORIZACION_PUNTUAL') {
    const err = Error('egress_denied');
    err.blockReason = stateMode === 'DESHABILITADO' ? 'stop_active' : 'mode_blocked';
    err.operation = 'blocked_mode';
    err.normalizedPath = '/';
    throw err;
  }

  let parsed;
  try {
    parsed = new URL(String(rawUrl));
  } catch {
    const err = Error('egress_denied');
    err.blockReason = 'invalid_url';
    err.operation = 'invalid';
    err.normalizedPath = '/';
    throw err;
  }

  const hostWithoutBrackets = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostWithoutBrackets)) {
    const err = Error('egress_denied');
    err.blockReason = 'ip_literal_denied';
    err.operation = 'unknown';
    err.normalizedPath = parsed.pathname;
    throw err;
  }

  if (parsed.origin !== ORIGIN || parsed.username || parsed.password || parsed.hash || String(rawUrl) !== parsed.href) {
    const err = Error('egress_denied');
    err.blockReason = 'host_denied';
    err.operation = 'unknown';
    err.normalizedPath = parsed.pathname;
    throw err;
  }

  if (parsed.search || parsed.searchParams.size > 0) {
    const err = Error('egress_denied');
    err.blockReason = 'query_denied';
    err.operation = 'unknown';
    err.normalizedPath = parsed.pathname;
    throw err;
  }

  if (m === 'POST' && parsed.pathname === '/oauth/token') {
    const form = opts.body instanceof URLSearchParams ? opts.body : new URLSearchParams(String(opts.body || ''));
    const gt = form.get('grant_type');
    if (gt === 'refresh_token') {
      const err = Error('egress_denied');
      err.blockReason = 'refresh_blocked';
      err.operation = 'oauth_renew';
      err.normalizedPath = '/oauth/token';
      throw err;
    }
    const keys = [...form.keys()];
    const keySet = new Set(keys);
    const allAllowed =
      keys.length === REQUIRED_EXCHANGE_KEYS.length &&
      keySet.size === REQUIRED_EXCHANGE_KEYS.length &&
      keys.every(k => ALLOWED_EXCHANGE_KEYS.has(k)) &&
      REQUIRED_EXCHANGE_KEYS.every(k => keySet.has(k) && String(form.get(k) || '').length > 0);
    if (gt !== 'authorization_code' || !allAllowed) {
      const err = Error('egress_denied');
      err.blockReason = 'invalid_grant_params';
      err.operation = 'oauth_exchange';
      err.normalizedPath = '/oauth/token';
      throw err;
    }
    const clientId = form.get('client_id');
    const redirectUri = form.get('redirect_uri');
    const expectedRedirect = policyConfig.expectedRedirectUri || DEFAULT_REDIRECT_URI;
    if (
      !/^[1-9]\d{0,19}$/.test(clientId) ||
      (policyConfig.expectedClientId && clientId !== policyConfig.expectedClientId)
    ) {
      const err = Error('egress_denied');
      err.blockReason = 'invalid_client_id';
      err.operation = 'oauth_exchange';
      err.normalizedPath = '/oauth/token';
      throw err;
    }
    if (redirectUri !== expectedRedirect) {
      const err = Error('egress_denied');
      err.blockReason = 'invalid_redirect_uri';
      err.operation = 'oauth_exchange';
      err.normalizedPath = '/oauth/token';
      throw err;
    }
    if (
      !/^[!-~]{1,4096}$/.test(form.get('client_secret')) ||
      !/^[\w.-]{1,2048}$/.test(form.get('code')) ||
      !(policyConfig.strictPkce ? /^[\w.~-]{43,128}$/ : /^[\w.~-]{1,256}$/).test(form.get('code_verifier'))
    ) {
      const err = Error('egress_denied');
      err.blockReason = 'invalid_grant_params';
      err.operation = 'oauth_exchange';
      err.normalizedPath = '/oauth/token';
      throw err;
    }
    return { operation: 'oauth_exchange', method: 'POST', normalizedPath: '/oauth/token', url: ORIGIN + '/oauth/token' };
  }

  if (m === 'GET' && parsed.pathname === '/users/me') {
    const auth = opts.headers?.authorization || opts.headers?.Authorization;
    if (typeof auth !== 'string' || !/^Bearer [!-~]{1,4096}$/.test(auth)) {
      const err = Error('egress_denied');
      err.blockReason = 'missing_bearer';
      err.operation = 'users_me';
      err.normalizedPath = '/users/me';
      throw err;
    }
    return { operation: 'users_me', method: 'GET', normalizedPath: '/users/me', url: ORIGIN + '/users/me' };
  }

  const err = Error('egress_denied');
  err.blockReason = 'route_denied';
  err.operation = 'denied_' + parsed.pathname.slice(0, 64);
  err.normalizedPath = parsed.pathname.slice(0, 128);
  throw err;
}

function buildSafeUpstreamHeaders(plan, rawHeaders = {}) {
  const h = rawHeaders && typeof rawHeaders === 'object' ? rawHeaders : {};
  if (plan.operation === 'oauth_exchange') {
    return {
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
    };
  }
  if (plan.operation === 'users_me') {
    const auth = h.authorization || h.Authorization;
    return {
      accept: 'application/json',
      authorization: auth,
    };
  }
  return { accept: 'application/json' };
}

function sanitizeAuditEntry(entry) {
  const cleanText = v => String(v || '').replace(/[\x00-\x1f\x7f]/g, '');
  return {
    operation: cleanText(entry.operation || 'unknown').slice(0, 64),
    method: entry.method === 'POST' ? 'POST' : 'GET',
    normalizedPath: cleanText(entry.normalizedPath || '/').split('?')[0].slice(0, 128),
    durationMs: Math.max(0, Math.round(Number(entry.durationMs || 0))),
    httpStatus: Number.isInteger(entry.httpStatus) ? entry.httpStatus : null,
    blockReason: entry.blockReason ? cleanText(entry.blockReason).slice(0, 64) : null,
    component: cleanText(entry.component || 'api').slice(0, 32),
    correlationId: cleanText(entry.correlationId || crypto.randomUUID()).slice(0, 64),
    attempt: Math.max(1, Math.round(Number(entry.attempt || 1))),
  };
}

async function recordAudit(db, entry, fallbackLog = null) {
  const safe = sanitizeAuditEntry(entry);
  if (db) {
    try {
      await db.query(
        'INSERT INTO api_audit(operation,method,normalized_path,duration_ms,http_status,block_reason,component,correlation_id,attempt) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [
          safe.operation,
          safe.method,
          safe.normalizedPath,
          safe.durationMs,
          safe.httpStatus,
          safe.blockReason,
          safe.component,
          safe.correlationId,
          safe.attempt,
        ],
      );
    } catch {
      console.error(JSON.stringify({ event: 'api_audit_fallback', ...safe }));
      if (fallbackLog) fallbackLog.push(safe);
    }
  } else if (fallbackLog) {
    fallbackLog.push(safe);
  }
  return safe;
}

function createMediator(config = {}) {
  const {
    db = null,
    installationId = null,
    expectedSeller = null,
    expectedClientId = null,
    expectedRedirectUri = DEFAULT_REDIRECT_URI,
    enforceWindowDb = false,
    bindUserToken = true,
    requirePolicySync = false,
    getGrant = () => ({ mode: 'PREPARACION', generation: 0, expires: 0 }),
    transport = null,
    resolver = dns.promises.lookup,
    ca = null,
    component = 'egress_mediator',
    memoryAudit = [],
  } = config;

  const pinnedLookup = createPinnedLookup(resolver);
  const boundTokens = new Map();

  async function mediate(method, rawUrl, opts = {}, meta = {}) {
    const start = performance.now();
    const correlationId = meta.correlationId || crypto.randomUUID();
    const attempt = meta.attempt ?? 1;
    let safeFallbackPath = '/';
    try {
      safeFallbackPath = new URL(String(rawUrl)).pathname.slice(0, 128) || '/';
    } catch {
      safeFallbackPath = '/';
    }
    let plan;
    let dispatched = false;
    let observedStatus = null;
    try {
      let grant;
      try {
        grant = typeof getGrant === 'function' ? await getGrant() : getGrant;
      } catch {
        const err = Error('egress_denied');
        err.blockReason = 'audit_db_unavailable';
        err.normalizedPath = safeFallbackPath;
        throw err;
      }
      plan = classifyAndValidate(method, rawUrl, opts, grant?.mode, {
        expectedClientId,
        expectedRedirectUri,
        strictPkce: Boolean(enforceWindowDb),
      });
      if (attempt !== 1) throw Object.assign(Error('egress_denied'), { blockReason: 'retry_denied' });
      const egressPolicy = getPolicyDescriptor();
      if (!egressPolicy.rawReviewValid || meta.apiReviewValid === false) {
        const err = Error('egress_denied');
        err.blockReason = 'policy_config_invalid';
        throw err;
      }
      if (requirePolicySync && (typeof meta.apiPolicyMode !== 'string' || typeof meta.apiScopePolicyVersion !== 'string')) {
        const err = Error('egress_denied');
        err.blockReason = 'policy_sync_required';
        throw err;
      }
      if (
        (meta.apiPolicyMode !== undefined && meta.apiPolicyMode !== egressPolicy.policyMode) ||
        (meta.apiScopePolicyVersion !== undefined && meta.apiScopePolicyVersion !== egressPolicy.scopePolicyVersion)
      ) {
        const err = Error('egress_denied');
        err.blockReason = 'policy_mismatch';
        throw err;
      }
      const safeHeaders = buildSafeUpstreamHeaders(plan, opts.headers);
      const bindKey = enforceWindowDb ? String(meta.windowId || '') : '__default__';
      if (bindUserToken && plan.operation === 'users_me') {
        const bearer = String(safeHeaders.authorization || '').slice('Bearer '.length);
        const bearerHash = crypto.createHash('sha256').update(bearer, 'utf8').digest();
        const bound = boundTokens.get(bindKey);
        boundTokens.delete(bindKey);
        if (!bound || (enforceWindowDb && bound.flow !== correlationId) || bound.expiresAt <= Date.now() || !crypto.timingSafeEqual(bearerHash, bound.hash)) {
          const err = Error('egress_denied');
          err.blockReason = 'token_binding_mismatch';
          throw err;
        }
      }
      if (db && installationId) {
        let inst;
        try {
          inst = (await db.query('SELECT stopped,mode,generation,seller FROM installation WHERE id=$1', [installationId])).rows[0];
        } catch {
          const err = Error('egress_denied');
          err.blockReason = 'audit_db_unavailable';
          throw err;
        }
        if (!inst || inst.stopped || inst.generation !== grant.generation || grant.expires <= Date.now()) {
          const err = Error('egress_denied');
          err.blockReason = inst?.stopped ? 'stop_active' : 'grant_invalid';
          throw err;
        }
        if (enforceWindowDb) {
          if (typeof meta.windowId !== 'string' || !/^[0-9a-f-]{36}$/i.test(meta.windowId)) {
            const err = Error('egress_denied');
            err.blockReason = 'window_missing';
            throw err;
          }
          let checkWin;
          try {
            checkWin = await db.query(`SELECT allowed, block_reason FROM consume_egress_call($1,$2,$3,$4,$5) WHERE EXISTS (SELECT 1 FROM auth_windows WHERE window_id=$1 AND left(close_reason,29)='flow:'||$6)`, [
              meta.windowId,
              plan.operation,
              installationId,
              inst.generation,
              expectedSeller || inst.seller, correlationId,
            ]);
          } catch {
            const err = Error('egress_denied');
            err.blockReason = 'audit_db_unavailable';
            throw err;
          }
          const decision = checkWin.rows[0];
          if (!decision || decision.allowed !== true) {
            const err = Error('egress_denied');
            err.blockReason = decision?.block_reason || 'window_denied';
            throw err;
          }
        }
      } else if (!grant || grant.expires <= Date.now()) {
        const err = Error('egress_denied');
        err.blockReason = 'grant_expired';
        throw err;
      }

      let res;
      if (transport) {
        dispatched = true;
        res = await transport(plan.url, {
          method: plan.method,
          redirect: 'error',
          signal: opts.signal || AbortSignal.timeout(3000),
          body: opts.body,
          headers: safeHeaders,
        }, {
          correlationId,
          attempt,
          windowId: meta.windowId,
          apiPolicyMode: meta.apiPolicyMode,
          apiScopePolicyVersion: meta.apiScopePolicyVersion,
          apiReviewValid: meta.apiReviewValid,
        });
      } else {
        const urlObj = new URL(plan.url);
        const bodyText = opts.body ? opts.body.toString() : null;
        if (bodyText !== null) safeHeaders['content-length'] = Buffer.byteLength(bodyText);
        res = await new Promise((resolve, reject) => {
          let settled = false;
          const finishErr = err => {
            if (settled) return;
            settled = true;
            clearTimeout(deadline);
            reject(err);
          };
          const req = https.request(
            {
              agent: false,
              hostname: urlObj.hostname,
              port: 443,
              path: urlObj.pathname,
              method: plan.method,
              servername: urlObj.hostname,
              minVersion: 'TLSv1.2',
              lookup: pinnedLookup,
              ...(ca ? { ca } : {}),
              headers: safeHeaders,
              timeout: 3000,
            },
            r => {
              observedStatus = r.statusCode;
              if (r.statusCode >= 300 && r.statusCode < 400) {
                r.destroy();
                const err = Error('egress_denied');
                err.blockReason = 'redirect_denied';
                return finishErr(err);
              }
              const chunks = [];
              let bytes = 0;
              r.on('data', chunk => {
                bytes += chunk.length;
                if (bytes > 65536) {
                  r.destroy();
                  const err = Error('oversize');
                  err.blockReason = 'response_oversize';
                  finishErr(err);
                  return;
                }
                chunks.push(chunk);
              });
              r.on('end', () => {
                if (settled) return;
                settled = true;
                clearTimeout(deadline);
                const rawText = Buffer.concat(chunks).toString('utf8');
                resolve({
                  status: r.statusCode,
                  redirected: false,
                  headers: { get: k => r.headers[String(k).toLowerCase()] || null },
                  text: async () => rawText,
                });
              });
            },
          );
          const deadline = setTimeout(() => {
            req.destroy();
            const err = Error('timeout');
            err.blockReason = 'upstream_timeout';
            finishErr(err);
          }, 3500);
          req.on('error', err => {
            if (!err.blockReason && err.message === 'egress_denied') err.blockReason = 'egress_denied';
            finishErr(err);
          });
          req.on('timeout', () => {
            req.destroy();
            const err = Error('timeout');
            err.blockReason = 'upstream_timeout';
            finishErr(err);
          });
          dispatched = true;
          if (bodyText !== null) req.end(bodyText);
          else req.end();
        });
      }

      observedStatus = res.status;
      if (res.redirected || (res.status >= 300 && res.status < 400)) {
        const err = Error('egress_denied');
        err.blockReason = 'redirect_denied';
        throw err;
      }

      const rawBodyText = await res.text();
      if (bindUserToken && plan.operation === 'oauth_exchange' && res.status === 200) {
        try {
          const parsedToken = parseStrictJson(rawBodyText, ['user_id']);

          if (enforceWindowDb) {
            check(identityScope(parsedToken.scope).ok && parsedToken.user_id === expectedSeller &&
              parsedToken.token_type?.toLowerCase() === 'bearer' &&
              typeof parsedToken.refresh_token === 'string' && /^[!-~]{1,4096}$/.test(parsedToken.refresh_token) &&
              parsedToken.refresh_token !== parsedToken.access_token &&
              Number.isSafeInteger(parsedToken.expires_in) && parsedToken.expires_in > 0 && parsedToken.expires_in <= 86400);
          }
          if (parsedToken && typeof parsedToken.access_token === 'string' && /^[!-~]{1,4096}$/.test(parsedToken.access_token)) {
            boundTokens.set(bindKey, {
              flow: correlationId,
              hash: crypto.createHash('sha256').update(parsedToken.access_token, 'utf8').digest(),
              expiresAt: Date.now() + (enforceWindowDb ? Math.min(60000, parsedToken.expires_in * 1000 - (performance.now() - start)) : 60000),
            });
          }
        } catch {
          /* Upstream malformed JSON is rejected downstream by oauth.cjs without binding. */
        }
      }
      const wrappedRes = {
        status: res.status,
        redirected: Boolean(res.redirected),
        headers: res.headers,
        text: async () => rawBodyText,
      };

      await recordAudit(
        db,
        {
          operation: plan.operation,
          method: plan.method,
          normalizedPath: plan.normalizedPath,
          durationMs: performance.now() - start,
          httpStatus: res.status,
          blockReason: null,
          component,
          correlationId,
          attempt,
        },
        memoryAudit,
      );
      return wrappedRes;
    } catch (e) {
      const reason = e?.blockReason || (e?.message === 'egress_denied' ? 'egress_denied' : 'transport_error');
      await recordAudit(
        db,
        {
          operation: plan?.operation || e?.operation || 'denied',
          method: String(method || '').toUpperCase() === 'POST' ? 'POST' : 'GET',
          normalizedPath: plan?.normalizedPath || e?.normalizedPath || safeFallbackPath,
          durationMs: performance.now() - start,
          httpStatus: observedStatus,
          blockReason: reason,
          // A transport invocation alone does not prove receipt by the provider.
          component: component !== 'egress_mediator' || observedStatus !== null
            ? component : dispatched && reason !== 'private_ip_denied' ? 'egress_uncertain' : 'egress_blocked',
          correlationId,
          attempt,
        },
        memoryAudit,
      );
      throw e;
    }
  }

  return { mediate, memoryAudit };
}

function startMediatorProcess(mediator, options = {}) {
  const { tlsOptions = null, host = '127.0.0.1', port = 0, allowedPeerCn = null } = options;
  const handler = async (req, res) => {
    const respond = (code, data) => {
      if (!res.headersSent) {
        res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify(data));
      }
    };
    try {
      if (tlsOptions?.requestCert && !req.socket?.authorized) return respond(401, { error: 'mtls_required' });
      if (req.method === 'GET' && req.url === '/__health_probe') return respond(200, { ok: true });
      if (allowedPeerCn && tlsOptions?.requestCert) {
        const peer = req.socket.getPeerCertificate?.();
        if (!peer || peer.subject?.CN !== allowedPeerCn) return respond(401, { error: 'peer_denied' });
      }
      if (req.method === 'GET' && req.url === '/__policy_status') {
        const desc = getPolicyDescriptor();
        return respond(desc.rawReviewValid ? 200 : 409, { ok: desc.rawReviewValid, ...desc });
      }
      if (req.method !== 'POST' || req.url !== '/mediate') return respond(404, { error: 'not_found' });
      const parts = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 32768) return respond(413, { error: 'oversize' });
        parts.push(chunk);
      }
      const payload = parseStrictJson(Buffer.concat(parts).toString('utf8'));
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return respond(400, { error: 'invalid_request' });
      }
      const forwardOpts = {
        headers: payload.headers && typeof payload.headers === 'object' ? payload.headers : {},
        body: payload.formBody ? new URLSearchParams(payload.formBody) : undefined,
      };
      const upstream = await mediator.mediate(payload.method, payload.url, forwardOpts, {
        correlationId: payload.correlationId,
        attempt: payload.attempt,
        windowId: payload.windowId,
        apiPolicyMode: payload.apiPolicyMode,
        apiScopePolicyVersion: payload.apiScopePolicyVersion,
        apiReviewValid: payload.apiReviewValid,
      });
      const bodyText = await upstream.text();
      return respond(200, {
        status: upstream.status,
        contentType: upstream.headers.get('content-type') || 'application/json',
        body: bodyText,
      });
    } catch (e) {
      return respond(e?.message === 'egress_denied' ? 403 : 502, {
        error: e?.blockReason || 'egress_denied',
      });
    }
  };
  const srv = tlsOptions ? https.createServer(tlsOptions, handler) : http.createServer(handler);
  return new Promise(resolve => {
    srv.listen(port, host, () => resolve(srv));
  });
}

module.exports = {
  ORIGIN,
  isPublicIp,
  createPinnedLookup,
  buildSafeUpstreamHeaders,
  classifyAndValidate,
  sanitizeAuditEntry,
  recordAudit,
  createMediator,
  startMediatorProcess,
};