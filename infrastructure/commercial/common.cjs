'use strict';
const fs = require('node:fs');
const c = require('node:crypto');

function check(ok, msg = 'closed') {
  if (!ok) throw Error(msg);
}

function file(name, root = '/run/secrets') {
  check(/^[a-z0-9_]+$/.test(name));
  const fd = fs.openSync(root + '/' + name, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const st = fs.fstatSync(fd);
    check(st.isFile() && st.uid === process.getuid() && st.nlink === 1 && !(st.mode & 0o077) && st.size > 0 && st.size <= 65536);
    const buf = fs.readFileSync(fd);
    check(buf.length === st.size);
    const v = new TextDecoder('utf8', { fatal: true }).decode(buf);
    check(v.trim().length > 0 && v.length === v.trimStart().length);
    return v;
  } finally {
    fs.closeSync(fd);
  }
}

function optionalFile(name, root = '/run/secrets') {
  check(/^[a-z0-9_]+$/.test(name));
  const p = root + '/' + name;
  let fd;
  try {
    fd = fs.openSync(p, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  } catch (e) {
    if (e && e.code === 'ENOENT') return null;
    throw e;
  }
  try {
    const st = fs.fstatSync(fd);
    check(st.isFile() && st.uid === process.getuid() && st.nlink === 1 && !(st.mode & 0o077) && st.size > 0 && st.size <= 65536);
    const buf = fs.readFileSync(fd);
    check(buf.length === st.size);
    const v = new TextDecoder('utf8', { fatal: true }).decode(buf);
    check(v.trim().length > 0 && v.length === v.trimStart().length);
    return v;
  } finally {
    fs.closeSync(fd);
  }
}

const random = () => c.randomBytes(32).toString('base64url');
const hash = s => c.createHash('sha256').update(s).digest('base64url');

function validKey32(raw) {
  if (typeof raw !== 'string' || !/^[\w-]{43}$/.test(raw)) return false;
  const buf = Buffer.from(raw, 'base64url');
  return buf.length === 32 && buf.toString('base64url') === raw && !buf.every(n => n === 0);
}

function validateRing(ring, pkce, extraDisallowed = []) {
  check(ring && typeof ring === 'object' && !Array.isArray(ring), 'crypto');
  check(typeof ring.active === 'string' && /^[a-z0-9_-]{1,24}$/.test(ring.active), 'crypto');
  check(ring.keys && typeof ring.keys === 'object' && !Array.isArray(ring.keys), 'crypto');
  const entries = Object.entries(ring.keys);
  check(entries.length >= 1 && Object.hasOwn(ring.keys, ring.active), 'crypto');
  const seen = new Set();
  for (const [kid, val] of entries) {
    check(/^[a-z0-9_-]{1,24}$/.test(kid) && validKey32(val), 'crypto');
    check(!seen.has(val), 'crypto');
    seen.add(val);
  }
  if (pkce !== undefined) {
    check(validKey32(pkce) && !seen.has(pkce), 'crypto');
    seen.add(pkce);
  }
  for (const other of extraDisallowed) {
    if (other !== undefined && other !== null) check(!seen.has(other), 'crypto');
  }
  return ring;
}

function ringMarker(ring, pkce, id) {
  const activeKey = ring.keys[ring.active];
  return hash(ring.active + '|' + activeKey + '|' + pkce + '|' + id);
}

function loadSecrets(role, root = '/run/secrets') {
  const cfg = JSON.parse(file('config', root));
  check(cfg && typeof cfg === 'object' && !Array.isArray(cfg));
  check(cfg.version === 1 && typeof cfg.id === 'string' && /^[0-9a-f-]{36}$/.test(cfg.id));
  check(typeof cfg.lab === 'boolean' && cfg.app === (cfg.lab ? '7007' : '1932960715884204'));
  check(typeof cfg.seller === 'string' && /^[1-9]\d{0,19}$/.test(cfg.seller));
  if (['web', 'api', 'receiver', 'proxy', 'egress'].includes(role)) check(cfg.role === role);

  const separatedDb = optionalFile('db_pass', root);
  const password = separatedDb ?? cfg.password;
  if (['web', 'api', 'receiver', 'egress'].includes(role)) {
    check(typeof password === 'string' && /^[\w-]{43}$/.test(password));
  }

  if (['receiver', 'proxy', 'egress'].includes(role)) {
    for (const forbidden of ['client', 'vault_keys', 'pkce', 'owner_salt', 'owner_digest', 'csrf_key', 'pg_pass', 'archive_pass', 'db_roles']) {
      check(optionalFile(forbidden, root) === null, 'isolated');
    }
  }

  if (role === 'web') {
    const salt = optionalFile('owner_salt', root) ?? cfg.salt;
    const digest = optionalFile('owner_digest', root) ?? cfg.digest;
    const csrfKey = optionalFile('csrf_key', root) ?? hash(salt + '|' + digest);
    check(typeof salt === 'string' && /^[\w-]{43}$/.test(salt));
    check(typeof digest === 'string' && /^[0-9a-f]{64}$/.test(digest));
    return { ...cfg, password, salt, digest, csrfKey };
  }

  if (role === 'api') {
    const client = optionalFile('client', root);
    if (client === null) {
      const mode = process.env.ML_MODE;
      check(
        cfg.client_deferred === true &&
          cfg.lab === false &&
          (mode === 'PREPARACION' || mode === 'DESHABILITADO'),
        'closed',
      );
    } else {
      check(/^[!-~]+$/.test(client), 'closed');
    }
    const redis = optionalFile('redis_pass', root) ?? cfg.redis;
    check(typeof redis === 'string' && /^[\w-]{43}$/.test(redis));
    const pkce = optionalFile('pkce', root) ?? cfg.pkce;
    const rawRing = optionalFile('vault_keys', root);
    const ring = rawRing
      ? JSON.parse(rawRing)
      : { active: cfg.vault_kid || 'k1', keys: { [cfg.vault_kid || 'k1']: cfg.vault } };
    validateRing(ring, pkce, [client, redis, password]);
    return { ...cfg, password, redis, client, clientDeferred: client === null, pkce, ring, vault: ring.keys[ring.active] };
  }

  if (role === 'admin') {
    const pgPass = optionalFile('pg_pass', root) ?? cfg.postgres;
    const archivePass = optionalFile('archive_pass', root) ?? cfg.archive;
    const rolesRaw = optionalFile('db_roles', root);
    const dbRoles = rolesRaw
      ? JSON.parse(rolesRaw)
      : { oauth: cfg.oauth, intake: cfg.intake, audit: cfg.audit, archive: cfg.archive, panel: cfg.panel };
    const pkce = optionalFile('pkce', root) ?? cfg.pkce;
    const rawRing = optionalFile('vault_keys', root);
    const ring = rawRing
      ? JSON.parse(rawRing)
      : { active: cfg.vault_kid || 'k1', keys: { [cfg.vault_kid || 'k1']: cfg.vault } };
    check(typeof pgPass === 'string' && /^[\w-]{43}$/.test(pgPass));
    check(typeof archivePass === 'string' && /^[\w-]{43}$/.test(archivePass));
    for (const r of ['oauth', 'intake', 'audit', 'archive', 'panel']) {
      check(typeof dbRoles[r] === 'string' && /^[\w-]{43}$/.test(dbRoles[r]));
    }
    validateRing(ring, pkce, [pgPass, ...Object.values(dbRoles)]);
    const legacyMarker = cfg.vault ? hash(cfg.vault + pkce + cfg.id) : null;
    const expectedMarker = cfg.marker;
    check(
      expectedMarker === ringMarker(ring, pkce, cfg.id) ||
        (legacyMarker !== null && expectedMarker === legacyMarker),
      'crypto',
    );
    return {
      ...cfg,
      postgres: pgPass,
      archive: archivePass,
      ...dbRoles,
      pkce,
      ring,
      vault: ring.keys[ring.active],
    };
  }

  return { ...cfg, password };
}

function seal(key, aad, value) {
  check(validKey32(key), 'crypto');
  const iv = c.randomBytes(12);
  const cipher = c.createCipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), iv);
  cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return ['v1', iv, body, cipher.getAuthTag()].map(x => (typeof x === 'string' ? x : x.toString('base64url'))).join('.');
}

function open(key, aad, value) {
  check(validKey32(key) && typeof value === 'string', 'crypto');
  const [version, ...parts] = value.split('.');
  check(version === 'v1' && parts.length === 3 && parts.every(p => Buffer.from(p, 'base64url').toString('base64url') === p), 'crypto');
  const [iv, body, tag] = parts.map(s => Buffer.from(s, 'base64url'));
  check(iv.length === 12 && tag.length === 16, 'crypto');
  const d = c.createDecipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), iv);
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]));
}

function sealKey(ring, aad, value) {
  validateRing(ring);
  const kid = ring.active;
  const key = ring.keys[kid];
  const iv = c.randomBytes(12);
  const cipher = c.createCipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), iv);
  cipher.setAAD(Buffer.from(aad + '|' + kid));
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  const box = ['v2', kid, iv.toString('base64url'), body.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.');
  return { kid, box };
}

function openKey(ring, aad, value, rowKid = null) {
  validateRing(ring);
  check(typeof value === 'string', 'crypto');
  if (value.startsWith('v2.')) {
    const parts = value.split('.');
    check(parts.length === 5 && parts[0] === 'v2', 'crypto');
    const [, kid, ivS, bodyS, tagS] = parts;
    check(/^[a-z0-9_-]{1,24}$/.test(kid) && (!rowKid || rowKid === kid), 'crypto');
    check(Object.hasOwn(ring.keys, kid), 'missing-key');
    check([ivS, bodyS, tagS].every(p => Buffer.from(p, 'base64url').toString('base64url') === p), 'crypto');
    const [iv, body, tag] = [ivS, bodyS, tagS].map(s => Buffer.from(s, 'base64url'));
    check(iv.length === 12 && tag.length === 16, 'crypto');
    const d = c.createDecipheriv('aes-256-gcm', Buffer.from(ring.keys[kid], 'base64url'), iv);
    d.setAAD(Buffer.from(aad + '|' + kid));
    d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(body), d.final()]));
  }
  if (value.startsWith('v1.')) {
    const kid = rowKid || 'k1';
    check(Object.hasOwn(ring.keys, kid), 'missing-key');
    return open(ring.keys[kid], aad, value);
  }
  throw Error('crypto');
}

function db(role, password, database = 'quarantine') {
  const { Pool } = require('node:module').createRequire(require.resolve('@prisma/adapter-pg', { paths: ['/workspace/packages/database'] }))('pg');
  const pool = new Pool({ user: role, password, host: 'postgres', database, max: 5, connectionTimeoutMillis: 1200, statement_timeout: 2000 });
  pool.on('error', () => {});
  return pool;
}

function parseStrictJson(rawText, preserveIntKeys = []) {
  check(typeof rawText === 'string' && rawText.length > 0 && rawText.length <= 65536, 'invalid_json');
  const text = rawText;
  const len = text.length;
  let pos = 0;

  const skipWs = () => {
    while (pos < len) {
      const ch = text.charCodeAt(pos);
      if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d) pos++;
      else break;
    }
  };

  const scanString = () => {
    const start = pos;
    check(text.charCodeAt(pos) === 0x22, 'invalid_json');
    pos++;
    while (pos < len) {
      const ch = text.charCodeAt(pos);
      if (ch === 0x22) {
        pos++;
        return JSON.parse(text.slice(start, pos));
      }
      if (ch < 0x20) throw Error('invalid_json');
      if (ch === 0x5c) {
        pos++;
        check(pos < len, 'invalid_json');
        const esc = text.charCodeAt(pos);
        if (esc === 0x75) {
          pos += 5;
          check(pos <= len, 'invalid_json');
        } else {
          pos++;
        }
      } else {
        pos++;
      }
    }
    throw Error('invalid_json');
  };

  const scanNumber = () => {
    const start = pos;
    if (text[pos] === '-') pos++;
    check(pos < len && text[pos] >= '0' && text[pos] <= '9', 'invalid_json');
    if (text[pos] === '0') {
      pos++;
    } else {
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos++;
    }
    if (pos < len && text[pos] === '.') {
      pos++;
      check(pos < len && text[pos] >= '0' && text[pos] <= '9', 'invalid_json');
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos++;
    }
    if (pos < len && (text[pos] === 'e' || text[pos] === 'E')) {
      pos++;
      if (pos < len && (text[pos] === '+' || text[pos] === '-')) pos++;
      check(pos < len && text[pos] >= '0' && text[pos] <= '9', 'invalid_json');
      while (pos < len && text[pos] >= '0' && text[pos] <= '9') pos++;
    }
    check(pos > start, 'invalid_json');
  };

  const scanValue = () => {
    skipWs();
    check(pos < len, 'invalid_json');
    const ch = text[pos];
    if (ch === '{') {
      pos++;
      skipWs();
      const seen = new Set();
      if (text[pos] === '}') {
        pos++;
        return;
      }
      while (true) {
        skipWs();
        const key = scanString();
        if (seen.has(key)) throw Error('duplicate_json_key');
        seen.add(key);
        skipWs();
        check(text[pos] === ':', 'invalid_json');
        pos++;
        scanValue();
        skipWs();
        if (text[pos] === ',') {
          pos++;
          continue;
        }
        check(text[pos] === '}', 'invalid_json');
        pos++;
        return;
      }
    }
    if (ch === '[') {
      pos++;
      skipWs();
      if (text[pos] === ']') {
        pos++;
        return;
      }
      while (true) {
        scanValue();
        skipWs();
        if (text[pos] === ',') {
          pos++;
          continue;
        }
        check(text[pos] === ']', 'invalid_json');
        pos++;
        return;
      }
    }
    if (ch === '"') {
      scanString();
      return;
    }
    if (ch === 't' && text.startsWith('true', pos)) { pos += 4; return; }
    if (ch === 'f' && text.startsWith('false', pos)) { pos += 5; return; }
    if (ch === 'n' && text.startsWith('null', pos)) { pos += 4; return; }
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      scanNumber();
      return;
    }
    throw Error('invalid_json');
  };

  scanValue();
  skipWs();
  check(pos === len, 'invalid_json');

  const keySet = preserveIntKeys instanceof Set ? preserveIntKeys : new Set(preserveIntKeys);
  if (!keySet.size) return JSON.parse(text);
  return JSON.parse(text, (k, v, ctx) => (keySet.has(k) && typeof v === 'number' && ctx?.source ? ctx.source : v));
}

module.exports = {
  file,
  optionalFile,
  check,
  random,
  hash,
  validKey32,
  validateRing,
  ringMarker,
  loadSecrets,
  seal,
  open,
  sealKey,
  openKey,
  db,
  parseStrictJson,
};
