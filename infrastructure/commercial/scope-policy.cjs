'use strict';
const crypto = require('node:crypto');
const { sealKey, openKey, check } = require('./common.cjs');

const version = 'scopes-3c-v1';
const legacyVersions = ['scopes-3a-v1'];
const basic = new Set(['read', 'write', 'offline_access']);
// Exact 10 granular URNs empirically returned by Mercado Libre (app 1932960715884204) in F10.2B.3B.4.
const ATTESTED_3B4_GLOBAL_ADMIN = Object.freeze([
  'urn:global:admin:info:/read-only',
  'urn:global:admin:info:/read-write',
  'urn:global:admin:oauth:/read-only',
  'urn:global:admin:oauth:/read-write',
  'urn:global:admin:users:/read-only',
  'urn:global:admin:users:/read-write',
]);
const ATTESTED_3B4_ML = Object.freeze([
  'urn:ml:all:comunication:/read-write',
  'urn:ml:mktp:comunication:/read-write',
  'urn:ml:mktp:invoices:/read-only',
  'urn:ml:mktp:orders-shipments:/read-only',
]);
const ATTESTED_3B4_SCOPES = new Set([...basic, ...ATTESTED_3B4_GLOBAL_ADMIN, ...ATTESTED_3B4_ML]);
const ALLOWED_REVIEW_MODES = new Set(['candidate-3c', 'attested-3b4']);
// Descriptive grammar only. Never used to grant permissions.
const shape = /^urn:([a-z][a-z0-9-]{0,19}):([a-z][a-z0-9-]{0,23}):([a-z][a-z0-9-]{0,47}):\/(read-only|read-write)$/;
// Bounded descriptive pattern for capturing non-sensitive unknown ML/global URN structure in redacted diagnostic variants only.
const diagVariantUrn = /^urn:([a-z][a-z0-9_-]{0,19})(?::([a-z0-9][a-z0-9_-]{0,47})){1,4}:(?:\/?(?:read-only|read-write|read|write|readonly|readwrite))$/;
const MIN_SECRET_FRAGMENT = 6;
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
  const length = typeof raw === 'string' ? Math.min(raw.length, 2049) : null;
  if (typeof parsed === 'string') {
    return { version, syntax_valid: false, reason: parsed, length };
  }
  const counts = {
    version, syntax_valid: true, length, count: parsed.count, unique: parsed.scopes.length,
    duplicate: parsed.duplicate, read: false, write: false, offline_access: false,
    ml: 0, admin: 0, mp: 0, other: 0, malformed: 0, opaque: 0, ro: 0, rw: 0,
    ml_variant: 0, urn_variant: 0, case_variant: 0, mp_indicator: false,
    has_underscore: false, has_upper: false, max_token_length: 0,
    segment_counts: {}, suffix_variants: {},
  };
  for (const s of parsed.scopes) {
    if (s.length > counts.max_token_length) counts.max_token_length = s.length;
    if (s !== s.toLowerCase()) {
      counts.case_variant++;
      counts.has_upper = true;
    }
    if (basic.has(s)) { counts[s] = true; continue; }
    if (s.includes('_')) counts.has_underscore = true;
    const m = shape.exec(s);
    const isMp = /^urn:mp:/i.test(s);
    const isUrn = /^urn:/i.test(s);
    if (isUrn) {
      const segs = s.split(':').length;
      const segKey = String(segs);
      counts.segment_counts[segKey] = (counts.segment_counts[segKey] || 0) + 1;
      const lastColon = s.lastIndexOf(':');
      const suf = lastColon >= 0 ? s.slice(lastColon) : '';
      if (suf !== ':/read-only' && suf !== ':/read-write') {
        const sufKey = suf.length <= 24 ? suf.toLowerCase() : 'long';
        counts.suffix_variants[sufKey] = (counts.suffix_variants[sufKey] || 0) + 1;
      }
    }
    if (isMp) counts.mp++;
    if (!m) {
      if (isUrn) {
        counts.malformed++;
        counts.urn_variant++;
        if (/^urn:ml:/i.test(s)) counts.ml_variant++;
      } else {
        counts.opaque++;
      }
      continue;
    }
    if (m[1] === 'ml') counts.ml++;
    else if (m[1] === 'global' && m[2] === 'admin') counts.admin++;
    else if (!isMp) counts.other++;
    counts[m[4] === 'read-only' ? 'ro' : 'rw']++;
  }
  counts.mp_indicator = counts.mp > 0;
  return counts;
}

function buildSecretMatchers(excluded) {
  if (excluded !== undefined && !Array.isArray(excluded)) {
    return { redactAll: true, full: [], fragments: new Set() };
  }
  const full = [];
  const fragments = new Set();
  for (const item of excluded || []) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    full.push(lower);
    const compact = lower.replace(/[^a-z0-9-]/g, '');
    const dense = lower.replace(/[^a-z0-9]/g, '');
    for (const src of [lower, compact, dense]) {
      if (!src) continue;
      if (src.length < MIN_SECRET_FRAGMENT) {
        full.push(src);
      } else {
        for (let i = 0; i <= src.length - MIN_SECRET_FRAGMENT; i++) {
          fragments.add(src.slice(i, i + MIN_SECRET_FRAGMENT));
        }
      }
    }
  }
  return { redactAll: false, full, fragments };
}

function matchesSensitive(s, match, matchers) {
  if (matchers.redactAll) return true;
  const sLower = s.toLowerCase();
  if (matchers.full.some(v => v && sLower.includes(v))) return true;
  const segText = match ? `${match[1]}:${match[2]}:${match[3]}` : sLower;
  const segDense = (match ? `${match[1]}${match[2]}${match[3]}` : sLower).replace(/[^a-z0-9]/g, '');
  for (const src of [segText, segDense]) {
    for (let i = 0; i <= src.length - MIN_SECRET_FRAGMENT; i++) {
      if (matchers.fragments.has(src.slice(i, i + MIN_SECRET_FRAGMENT))) return true;
    }
  }
  return false;
}

function isSafeDescriptiveUrn(match) {
  if (!match) return false;
  const [, ns, sub, res] = match;
  if (ns !== 'ml' && !(ns === 'global' && sub === 'admin')) return false;
  if (/\d{6,}/.test(sub) || /\d{6,}/.test(res)) return false;
  const denseRes = res.replace(/-/g, '');
  if (res.length > 32 || (denseRes.length >= 16 && /^[a-f0-9]+$/.test(denseRes) && /\d/.test(denseRes))) {
    return false;
  }
  return true;
}

function isSafeDiagnosticVariant(s, matchers) {
  if (typeof s !== 'string' || s !== s.toLowerCase()) return false;
  if (!diagVariantUrn.test(s)) return false;
  const parts = s.split(':');
  const ns = parts[1] || '';
  if (ns !== 'ml' && ns !== 'global') return false;
  if (/^urn:(mp|mercado-?pago):/i.test(s) || parts.slice(2, -1).some(p => /(^|[-_])(mp|mercado-?pago|payments?)([-_]|$)/.test(p))) {
    return false;
  }
  if (/\d{6,}/.test(s)) return false;
  for (const seg of parts.slice(2, -1)) {
    const dense = seg.replace(/[-_]/g, '');
    if (dense.length >= 16 && /^[a-f0-9]+$/.test(dense) && /\d/.test(dense)) return false;
  }
  return !matchesSensitive(s, null, matchers);
}

// No bearer material, arbitrary strings or whole OAuth response in the inventory.
function inventory(raw, ring, binding, excluded = []) {
  const parsed = parse(raw);
  if (typeof parsed === 'string') return null;
  const mac = value => crypto.createHmac('sha256', Buffer.from(ring.keys[ring.active], 'base64url'))
    .update(version + '\0' + binding + '\0' + value).digest('hex');
  const matchers = buildSecretMatchers(excluded);
  const names = [], variants = [], fingerprints = [];
  let minimized = 0;
  for (const s of parsed.scopes) {
    if (basic.has(s)) continue;
    const m = shape.exec(s);
    if (m && isSafeDescriptiveUrn(m) && !matchesSensitive(s, m, matchers)) {
      names.push(s);
    } else {
      if (m) minimized++;
      else if (/^urn:/i.test(s)) minimized++;
      if (isSafeDiagnosticVariant(s, matchers)) variants.push(s);
      fingerprints.push(mac('item:' + s));
    }
  }
  return sealKey(ring, version + '|' + binding, {
    version, summary: summary(raw), names, variants, fingerprints, minimized,
    set: mac('set:' + parsed.scopes.join(' ')),
    until: Date.now() + 7 * 86400000,
  }).box;
}

function review(ring, binding, box) {
  check(typeof box === 'string' && box.startsWith('v2.'), 'closed');
  let item = null;
  let openedVersion = null;
  for (const candidate of [version, ...legacyVersions]) {
    try {
      item = openKey(ring, candidate + '|' + binding, box);
      openedVersion = candidate;
      break;
    } catch (err) {
      if (err && err.message === 'missing-key') throw err;
    }
  }
  check(item && typeof item === 'object' && !Array.isArray(item) && item.version === openedVersion, 'closed');
  check(Number.isSafeInteger(item.until), 'closed');
  check(item.until > Date.now(), 'expired');
  check(Array.isArray(item.names) && item.names.every(n => typeof n === 'string' && shape.test(n)), 'closed');
  check(
    item.variants === undefined ||
      (Array.isArray(item.variants) && item.variants.every(v => typeof v === 'string' && diagVariantUrn.test(v))),
    'closed',
  );
  return item;
}

function getPolicyDescriptor() {
  const raw = process.env.LUMAES_IDENTITY_REVIEW;
  const rawReviewValid = raw === undefined || raw === '' || ALLOWED_REVIEW_MODES.has(raw);
  const policyMode = ALLOWED_REVIEW_MODES.has(raw) ? raw : 'strict-classic';
  return {
    policyMode,
    scopePolicyVersion: version,
    rawReviewValid,
    candidateContract: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED',
    capabilitiesContract: 'restricted-none-v1',
  };
}

// Candidate/attested gates are local configuration, never taken from a request.
function identityScope(raw) {
  const strict = validateOAuthScopes(raw);
  const reviewMode = process.env.LUMAES_IDENTITY_REVIEW;
  if (strict.ok || !ALLOWED_REVIEW_MODES.has(reviewMode) || strict.reason !== 'scope_unexpected') return strict;
  const parsed = parse(raw);
  if (typeof parsed === 'string' || parsed.duplicate) return strict;

  if (reviewMode === 'attested-3b4') {
    if (!parsed.scopes.includes('read') || !parsed.scopes.includes('offline_access')) {
      return { ok: false, reason: 'scope_missing', scopes: [] };
    }
    if (parsed.scopes.some(name => !ATTESTED_3B4_SCOPES.has(name))) return strict;
    return { ok: true, restricted: true, canonical: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED', scopes: [] };
  }

  for (const name of parsed.scopes) {
    if (basic.has(name)) continue;
    const match = shape.exec(name);
    if (!match || match[1] !== 'ml' ||
        match.slice(2, 4).some(part => /(^|-)(mp|mercado-?pago|payments?|admin)(-|$)/.test(part))) return strict;
  }
  return { ok: true, restricted: true, canonical: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED', scopes: [] };
}

module.exports = {
  identityScope,
  validateOAuthScopes,
  getPolicyDescriptor,
  summary,
  inventory,
  review,
  ATTESTED_3B4_SCOPES: [...ATTESTED_3B4_SCOPES],
};

