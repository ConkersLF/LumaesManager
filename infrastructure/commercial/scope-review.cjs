'use strict';
// Local, privileged Docker operator only. Never registered in the HTTP server.
const { loadSecrets, db, check } = require('./common.cjs');
const { review } = require('./scope-policy.cjs');

async function main() {
  const b = loadSecrets('admin');
  const p = db('postgres', b.postgres);
  try {
    const { rows } = await p.query(
      "SELECT f.state,f.scope,f.generation FROM flows f JOIN installation i ON i.generation=f.generation WHERE i.id=$1 AND i.app=$2 AND i.seller=$3 AND NOT i.stopped AND i.mode='PREPARACION' AND f.status='rejected' AND f.tokens IS NULL AND f.identity_id IS NULL AND f.reason IN ('scope_unexpected','scope_missing') AND f.updated > now()-interval '7 days' ORDER BY f.updated DESC LIMIT 1",
      [b.id, b.app, b.seller],
    );
    check(rows.length === 1);
    const row = rows[0];
    const binding = [b.id, b.app, b.seller, row.generation, row.state].join('|');
    const item = review(b.ring, binding, row.scope);
    console.log(JSON.stringify(item));
  } finally { await p.end(); }
}
main().catch(() => { console.error('scope_review_unavailable'); process.exitCode = 1; });

