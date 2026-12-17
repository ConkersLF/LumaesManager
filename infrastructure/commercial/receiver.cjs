'use strict';
const { random, check } = require('./common.cjs');

const formats = {
  orders_v2: /^\/orders\/[1-9]\d{0,19}$/,
  payments: /^\/(?:collections|payments)\/[1-9]\d{0,19}$/,
  messages: /^(?:\/messages\/)?[a-f0-9]{32}$/i,
};

const MAX_MISSING_ID_PER_MIN = 60;
const MAX_VARIANT_PER_MIN = 120;

function validIsoInstant(date) {
  check(
    typeof date === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(date) &&
      Number.isFinite(Date.parse(date)),
  );
  check(new Date(date.slice(0, 10)).toISOString().slice(0, 10) === date.slice(0, 10));
}

function parse(raw, b) {
  check(Buffer.isBuffer(raw) && raw.length <= 8192);
  const text = new TextDecoder('utf8', { fatal: true }).decode(raw);
  // Only flat envelopes and string arrays. Reject ambiguous duplicate names.
  const v = JSON.parse(text, (k, x, c) => (typeof x === 'number' ? c.source : x));
  check(v && typeof v === 'object' && !Array.isArray(v));
  const keys = Object.keys(v);
  check(keys.length <= 24 && keys.every(k => /^[a-zA-Z_][\w-]{0,48}$/.test(k)));
  check((text.match(/"(?:[^"\\]|\\.)*"\s*:/g) || []).length === keys.length);
  for (const x of Object.values(v)) {
    check(
      x === null ||
        (typeof x === 'string' && !x.includes('":')) ||
        typeof x === 'boolean' ||
        (Array.isArray(x) && x.every(y => typeof y === 'string' && !y.includes('":'))),
    );
  }
  const { topic, resource, application_id, user_id, actions, sent, received, attempts } = v;
  check(application_id === b.app && user_id === b.seller && typeof topic === 'string' && Object.hasOwn(formats, topic));
  check(typeof resource === 'string' && /^\/?[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,4}$/.test(resource) && resource.length <= 180);
  check(typeof attempts === 'string' && /^[1-9]\d{0,3}$/.test(attempts));
  validIsoInstant(sent);
  validIsoInstant(received);
  check(!('id' in v && '_id' in v));
  const id = v.id ?? v._id;
  check(id === undefined || (typeof id === 'string' && /^[\w-]{1,100}$/.test(id)));
  check(actions === undefined || (Array.isArray(actions) && actions.length <= 4 && actions.every(x => /^[a-zA-Z_]{1,9}$/.test(x))));
  const action = (actions || []).join(',');
  const extra = keys.some(
    k => !['topic', 'resource', 'application_id', 'user_id', 'actions', 'sent', 'received', 'attempts', 'id', '_id'].includes(k),
  );
  const variant = extra || !formats[topic].test(resource) || (topic === 'messages' ? !['created', 'read'].includes(action) : !!action);
  const reason = variant ? 'variant' : !id ? 'missing-id' : 'unverified';
  const eventKey = id ? (variant ? 'var:' + id : 'src:' + id) : 'local:' + random();
  const scope = b.lab ? 'commercial:lab' : 'commercial:production';
  return [topic, resource, eventKey, action, sent, reason, received, Number(attempts), scope];
}

function createBurstGuard() {
  let windowStart = Date.now();
  let missingCount = 0;
  let variantCount = 0;
  return function allow(reason) {
    const now = Date.now();
    if (now - windowStart >= 60000) {
      windowStart = now;
      missingCount = 0;
      variantCount = 0;
    }
    if (reason === 'missing-id') {
      if (++missingCount > MAX_MISSING_ID_PER_MIN) return false;
    } else if (reason === 'variant') {
      if (++variantCount > MAX_VARIANT_PER_MIN) return false;
    }
    return true;
  };
}

const defaultBurstGuard = createBurstGuard();

async function receive(pool, raw, b, allowBurst = defaultBurstGuard) {
  let row;
  try {
    row = parse(raw, b);
  } catch {
    return { status: 400 };
  }
  if (!allowBurst(row[5])) return { status: 429 };
  const start = performance.now();
  try {
    const result = await pool.query(
      'SELECT preserve((SELECT generation FROM installation WHERE id=$1),$2,$3,$4,$5,$6,$7,$8,$9,$10) AS duplicate',
      [b.id, ...row],
    );
    check(typeof result.rows[0].duplicate === 'boolean');
    return { status: 200, ms: performance.now() - start };
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'capacity_unverified' || msg === 'capacity_variant') return { status: 429 };
    return { status: 503 };
  }
}

module.exports = { receive, parse, createBurstGuard, MAX_MISSING_ID_PER_MIN, MAX_VARIANT_PER_MIN };