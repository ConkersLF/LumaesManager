'use strict';
const https = require('node:https');
const http = require('node:http');
const net = require('node:net');
const dns = require('node:dns');
const crypto = require('node:crypto');
const { check } = require('./common.cjs');

const ORIGIN = 'https://api.mercadolibre.com';
const ALLOWED_EXCHANGE_KEYS = new Set(['grant_type', 'client_id', 'client_secret', 'code', 'code_verifier', 'redirect_uri']);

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

function classifyAndValidate(method, rawUrl, opts = {}, stateMode = 'PREPARACION') {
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
    const allAllowed = keys.length > 0 && new Set(keys).size === keys.length && keys.every(k => ALLOWED_EXCHANGE_KEYS.has(k));
    if (gt !== 'authorization_code' || !allAllowed) {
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

function sanitizeAuditEntry(entry) {
  return {
    operation: String(entry.operation || 'unknown').slice(0, 64),
    method: entry.method === 'POST' ? 'POST' : 'GET',
    normalizedPath: String(entry.normalizedPath || '/').split('?')[0].slice(0, 128),
    durationMs: Math.max(0, Math.round(Number(entry.durationMs || 0))),
    httpStatus: Number.isInteger(entry.httpStatus) ? entry.httpStatus : null,
    blockReason: entry.blockReason ? String(entry.blockReason).slice(0, 64) : null,
    component: String(entry.component || 'api').slice(0, 32),
    correlationId: String(entry.correlationId || crypto.randomUUID()).slice(0, 64),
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
    getGrant = () => ({ mode: 'PREPARACION', generation: 0, expires: 0 }),
    transport = null,
    resolver = dns.promises.lookup,
    component = 'egress_mediator',
    memoryAudit = [],
  } = config;

  const pinnedLookup = createPinnedLookup(resolver);

  async function mediate(method, rawUrl, opts = {}, meta = {}) {
    const start = performance.now();
    const grant = typeof getGrant === 'function' ? await getGrant() : getGrant;
    const correlationId = meta.correlationId || crypto.randomUUID();
    const attempt = meta.attempt || 1;
    let plan;
    try {
      plan = classifyAndValidate(method, rawUrl, opts, grant?.mode);
      if (db && installationId) {
        const inst = (await db.query('SELECT stopped,mode,generation FROM installation WHERE id=$1', [installationId])).rows[0];
        if (!inst || inst.stopped || inst.generation !== grant.generation || grant.expires <= Date.now()) {
          const err = Error('egress_denied');
          err.blockReason = inst?.stopped ? 'stop_active' : 'grant_invalid';
          throw err;
        }
      } else if (!grant || grant.expires <= Date.now()) {
        const err = Error('egress_denied');
        err.blockReason = 'grant_expired';
        throw err;
      }

      let res;
      if (transport) {
        res = await transport(plan.url, {
          method: plan.method,
          redirect: 'error',
          signal: opts.signal || AbortSignal.timeout(3000),
          body: opts.body,
          headers: opts.headers,
        });
      } else {
        const urlObj = new URL(plan.url);
        res = await new Promise((resolve, reject) => {
          const req = https.request(
            {
              hostname: urlObj.hostname,
              port: 443,
              path: urlObj.pathname,
              method: plan.method,
              servername: urlObj.hostname,
              lookup: pinnedLookup,
              headers: opts.headers || {},
              timeout: 3000,
            },
            r => {
              if (r.statusCode >= 300 && r.statusCode < 400) {
                r.destroy();
                const err = Error('egress_denied');
                err.blockReason = 'redirect_denied';
                return reject(err);
              }
              const chunks = [];
              let bytes = 0;
              r.on('data', chunk => {
                bytes += chunk.length;
                if (bytes > 65536) {
                  r.destroy();
                  reject(Error('oversize'));
                  return;
                }
                chunks.push(chunk);
              });
              r.on('end', () => {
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
          req.on('error', reject);
          req.on('timeout', () => {
            req.destroy();
            reject(Error('timeout'));
          });
          if (opts.body) req.end(opts.body.toString());
          else req.end();
        });
      }

      if (res.redirected || (res.status >= 300 && res.status < 400)) {
        const err = Error('egress_denied');
        err.blockReason = 'redirect_denied';
        throw err;
      }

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
      return res;
    } catch (e) {
      const reason = e?.blockReason || (e?.message === 'egress_denied' ? 'egress_denied' : 'transport_error');
      await recordAudit(
        db,
        {
          operation: plan?.operation || e?.operation || 'denied',
          method: String(method || '').toUpperCase() === 'POST' ? 'POST' : 'GET',
          normalizedPath: plan?.normalizedPath || e?.normalizedPath || '/',
          durationMs: performance.now() - start,
          httpStatus: null,
          blockReason: reason,
          component,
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
  const { tlsOptions = null, host = '127.0.0.1', port = 0 } = options;
  const handler = async (req, res) => {
    const respond = (code, data) => {
      if (!res.headersSent) {
        res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify(data));
      }
    };
    try {
      if (req.method !== 'POST' || req.url !== '/mediate') return respond(404, { error: 'not_found' });
      const parts = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 32768) return respond(413, { error: 'oversize' });
        parts.push(chunk);
      }
      const payload = JSON.parse(Buffer.concat(parts).toString('utf8'));
      const forwardOpts = {
        headers: payload.headers || {},
        body: payload.formBody ? new URLSearchParams(payload.formBody) : undefined,
      };
      const upstream = await mediator.mediate(payload.method, payload.url, forwardOpts, {
        correlationId: payload.correlationId,
        attempt: payload.attempt,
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
  classifyAndValidate,
  sanitizeAuditEntry,
  recordAudit,
  createMediator,
  startMediatorProcess,
};