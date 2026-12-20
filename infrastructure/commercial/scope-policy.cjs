'use strict';
const crypto = require('node:crypto');
const { sealKey, openKey, check } = require('./common.cjs');

const version = 'scopes-3a-v1';
const basic = new Set(['read', 'write', 'offline_access']);
// Descriptive grammar only. Never used to grant permissions.
const shape = /^urn:([a-z][a-z0-9-]{0,19}):([a-z][a-z0-9-]{0,23}):([a-z][a-z0-9-]{0,47}):\/(read-only|read-write)$/;
function parse(raw) {
  if (raw === undefined) return 'scope_omitted';
  if (typeof raw !== 'string') return 'scope_invalid_type';
  if (raw.length > 2048) return 'scope_too_long';
  if (/[^ \x21\x23-\x5B\x5D-\x7E]/.test(raw)) return 'scope_invalid_format';
  const parts = raw.split(/ +/).filter(Boolean);
  if (!parts.length) return 'scope_empty';
  const scopes = [...new Set(parts)].sort();
  return { scopes, count: parts.length, duplicate: scopes.length !== parts.length };
}

function validateOAuthScopes(raw) {
  const parsed = parse(raw);
  const reject = reason => ({ ok: false, reason, scopes: [] });
  if (typeof parsed === 'string') return reject(parsed);
  const { scopes, duplicate } = parsed;
  // There is no attested granular mapping for this installation yet.
  if (scopes.some(s => !basic.has(s))) return reject('scope_unexpected');
  if (!scopes.includes('read') || !scopes.includes('offline_access')) return reject('scope_missing');
  return { ok: true, reason: null, scopes, canonical: scopes.join(' '), duplicate };
}

function summary(raw) {
  const parsed = parse(raw);
  const counts = { version, length: typeof raw === 'string' ? Math.min(raw.length, 2049) : null };
  if (typeof parsed === 'string') return counts;
  Object.assign(counts, { count: parsed.count, unique: parsed.scopes.length, read: false, write: false,
    offline_access: false, ml: 0, admin: 0, mp: 0, other: 0, malformed: 0, opaque: 0, ro: 0, rw: 0 });
  for (const s of parsed.scopes) {
    if (basic.has(s)) { counts[s] = true; continue; }
    const m = shape.exec(s);
    if (s.startsWith('urn:mp:')) counts.mp++;
    else if (!m) counts[s.startsWith('urn:') ? 'malformed' : 'opaque']++;
    else if (m[1] === 'ml') counts.ml++;
    else if (m[1] === 'global' && m[2] === 'admin') counts.admin++;
    else counts.other++;
    if (m) counts[m[4] === 'read-only' ? 'ro' : 'rw']++;
  }
  return counts;
}

// No bearer material, arbitrary strings or whole OAuth response in the inventory.
function inventory(raw, ring, binding, excluded) {
  const parsed = parse(raw);
  if (typeof parsed === 'string') return null;
  const mac = value => crypto.createHmac('sha256', Buffer.from(ring.keys[ring.active], 'base64url'))
    .update(version + '\0' + binding + '\0' + value).digest('hex');
  const names = [], fingerprints = [];
  for (const s of parsed.scopes) {
    if (basic.has(s)) continue;
    if (shape.test(s) && !excluded.some(v => typeof v === 'string' && v && s.includes(v))) names.push(s);
    else fingerprints.push(mac('item:' + s));
  }
  return sealKey(ring, version + '|' + binding, {
    version, summary: summary(raw), names, fingerprints, set: mac('set:' + parsed.scopes.join(' ')),
    until: Date.now() + 7 * 86400000,
  }).box;
}

function review(ring, binding, box) {
  check(typeof box === 'string' && box.startsWith('v2.'), 'closed');
  const item = openKey(ring, version + '|' + binding, box);
  check(item.version === version && Number.isSafeInteger(item.until) && item.until > Date.now(), 'closed');
  check(item.names.every(n => typeof n === 'string' && shape.test(n)), 'closed');
  return item;
}

module.exports = { validateOAuthScopes, summary, inventory, review };

