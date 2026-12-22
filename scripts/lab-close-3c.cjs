'use strict';
const https = require('node:https');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
if(process.env.SYNTHETIC_CLOSE !== 'isolated') throw Error('lab only');
const { randomUUID } = require('node:crypto');

const mode = process.argv[2];
const c = require('/workspace/commercial/common.cjs');
const egress = require('/workspace/commercial/egress.cjs');
const oauth = require('/workspace/commercial/oauth.cjs');
const policy = require('/workspace/commercial/scope-policy.cjs');
const admin = require('/workspace/commercial/admin.cjs');
const srvMod = require('/workspace/commercial/server.cjs');
const scopeReview = require('/workspace/commercial/scope-review.cjs');

const createMediatedTransport = srvMod.createMediatedTransport;
const probeEgressPolicy = srvMod.probeEgressPolicy;

function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function makeDbPool(role, pass, dbName = 'quarantine') {
  const { Pool } = require('node:module').createRequire(require.resolve('@prisma/adapter-pg', { paths: ['/workspace/packages/database'] }))('pg');
  const p = new Pool({ user: role, password: pass, host: process.env.PGHOST || 'postgres', database: dbName, max: 10, connectionTimeoutMillis: 2000, statement_timeout: 3000 });
  p.on('error', () => {});
  return p;
}

if (['close-auth','drain-status','open-auth','stop'].includes(mode)) {
  admin(readJson('/labsecrets/bundle.json').b,mode).catch(e=>{console.error(e.name,e.code);process.exit(1)});
}
else if (mode === 'setup-db') {
  (async () => {
    const labRoot = '/labsecrets';
    const pgPass = process.env.PG_PASS;
    const b = {
      postgres: pgPass,
      id: randomUUID(),
      seller: '9007199254740993123',
      app: /const expectedApp = b.lab \? '\d+' : '(\d+)'/.exec(fs.readFileSync('/workspace/commercial/oauth.cjs','utf8'))[1],
      lab: false,
      pkce: c.random(),
      ring: { active: 'k1', keys: { k1: c.random() } },
    };
    for (const r of ['oauth', 'intake', 'audit', 'archive', 'panel']) b[r] = c.random();
    b.egress_mediator = c.random();
    b.marker = c.ringMarker(b.ring, b.pkce, b.id);

    const genCert = (cn, alt, prefix) => {
      const keyFile = `/tmp/${prefix}.key`;
      const certPem = execFileSync('openssl', [
        'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7',
        '-keyout', keyFile, '-subj', `/CN=${cn}`, '-addext', `subjectAltName=${alt}`,
      ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const keyPem = fs.readFileSync(keyFile, 'utf8');
      
      return { cert: certPem, key: keyPem };
    };

    const certs = {
      egressReal: genCert('egress', 'DNS:egress-real,DNS:egress', 'er'),
      egressProc: genCert('egress', 'DNS:egress-proc,DNS:egress', 'ep'),
      api: genCert('api', 'DNS:api-proc,DNS:api', 'ap'),
      web: genCert('web', 'DNS:web', 'wb'),
      rogueCaApi: genCert('api', 'DNS:api', 'rg'),
      mlFake: genCert('mlfake', 'DNS:mlfake,DNS:api.mercadolibre.com', 'ml'),
    };

    await admin(b, 'migrate');
    await admin(b, 'guard');
    await admin(b, 'upgrade_v3');
    fs.writeFileSync(labRoot + '/bundle.json', JSON.stringify({ b, certs }), { mode: 0o400 });
    fs.chownSync(labRoot, 1000, 1000);
    fs.chownSync(labRoot + '/bundle.json', 1000, 1000);
    console.log('SETUP_DB_OK id=' + b.id);
  })().catch(e => { console.error(e.name,e.code,e.stack.split("\n").filter(l=>l.includes(" at ")).slice(0,4)); process.exit(1); });
}

else if (mode === 'mlfake') {
  const { certs, b } = readJson('/labsecrets/bundle.json');
  const srv = https.createServer({ key: certs.mlFake.key, cert: certs.mlFake.cert, minVersion: 'TLSv1.2' }, async (req, res) => {
    const chunks = [];
    for await (const ch of req) chunks.push(ch);
    const bodyStr = Buffer.concat(chunks).toString('utf8');
    const url = req.url || '/';
    if(req.method==='POST' && url==='/oauth/token'){
      const scope = Array.from({ length: 10 }, (_, i) => `urn:ml:demo:unknown${i}${'x'.repeat(i < 6 ? 6 : 5)}:/read-only`).join(' ');
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({
        access_token: 'AT_MTLS_' + randomUUID(),
        refresh_token: 'RT_MTLS_' + randomUUID(),
        token_type: 'Bearer',
        expires_in: 1800,
        user_id: b.seller,
        scope,
      }));
    }

    if(req.method==='GET' && url==='/users/me'){
      console.log('ME_ADMITTED');
      await new Promise(r=>setTimeout(r,2500));
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ id: b.seller }));
    }
    res.writeHead(404);
    res.end();
  });
  srv.listen(8443, '0.0.0.0', () => console.log('MLFAKE_READY'));
}

else if (mode === 'egress-proc') {
  const { certs, b } = readJson('/labsecrets/bundle.json');
  const pool = makeDbPool('egress_mediator', b.egress_mediator);
  const mlTransport = async (url, reqOpts) => {
    const u = new URL(url);
    return new Promise((resolve, reject) => {
      const bodyStr = reqOpts.body ? reqOpts.body.toString() : null;
      const req = https.request({
        hostname: 'mlfake', port: 8443, servername: 'mlfake', ca: certs.mlFake.cert,
        path: u.pathname, method: reqOpts.method, headers: reqOpts.headers, timeout: 6000,
      }, res => {
        const chunks = [];
        res.on('data', d => chunks.push(d));
        res.on('end', () => {
          const txt = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode, redirected: false, headers: { get: k => res.headers[String(k).toLowerCase()] || null }, text: async () => txt });
        });
      });
      req.on('error', reject);
      if (bodyStr !== null) req.end(bodyStr); else req.end();
    });
  };
  const mediator = egress.createMediator({
    db: pool,
    installationId: b.id,
    expectedSeller: b.seller,
    expectedClientId: b.app,
    enforceWindowDb: true,
    requirePolicySync: true,
    component: 'egress_mediator',
    transport: mlTransport,
    getGrant: async () => {
      const inst = (await pool.query('SELECT generation,mode,stopped FROM installation WHERE id=$1', [b.id])).rows[0];
      const win = (await pool.query("SELECT window_id,expires_at FROM auth_windows WHERE status='active' AND expires_at > now() ORDER BY opened_at DESC LIMIT 1")).rows[0];
      return {
        mode: inst?.stopped ? 'DESHABILITADO' : (inst?.mode || 'PREPARACION'),
        generation: inst?.generation ?? 0,
        expires: win ? new Date(win.expires_at).getTime() : 0,
      };
    },
  });
  egress.startMediatorProcess(mediator, {
    host: '0.0.0.0', port: 8443, allowedPeerCn: 'api',
    tlsOptions: {
      cert: certs.egressProc.cert, key: certs.egressProc.key, minVersion: 'TLSv1.2',
      requestTimeout: 10000, headersTimeout: 8000,
      requestCert: true, rejectUnauthorized: true, ca: [certs.egressProc.cert, certs.api.cert],
    },
  }).then(() => console.log('EGRESS_PROC_READY'));
}

else if (['run-e2e','backup'].includes(mode)) {
  (async () => {
    const { certs, b } = readJson('/labsecrets/bundle.json');
    const pgPool = makeDbPool('postgres', b.postgres);
    const oauthPool = makeDbPool('oauth', b.oauth);
    const panelPool = makeDbPool('panel', b.panel);

    const prevStdin = fs.readFileSync;
    let fakeStdin = JSON.stringify({ ttlSec: 300 });

    fs.readFileSync = (fd,...a)=>fd===0 ? fakeStdin : prevStdin(fd,...a);
    if (mode === 'run-e2e') {
    fakeStdin = JSON.stringify({ ttlSec: 300 });
    await admin(b, 'open-auth');
    const win1 = (await oauthPool.query("SELECT window_id FROM auth_windows WHERE status='active'")).rows[0].window_id;
    const txProc = createMediatedTransport('https://egress-proc:8443', certs.egressProc.cert, certs.api.cert, certs.api.key);
    const verifySym = () => probeEgressPolicy('https://egress-proc:8443', certs.egressProc.cert, certs.api.cert, certs.api.key);
    const session = c.random(), csrf = c.random();
    const makeGrant = wId => ({ mode: 'AUTORIZACION_PUNTUAL', generation: 1, expires: Date.now() + 240000, seller: b.seller, lab: false, session, csrf, ticket: c.random(), windowId: wId });
    const g1 = makeGrant(win1);
    const actor = { owner: true, session, csrf, origin: 'https://manager.lumaes.store', site: 'same-origin' };

    const coord1 = oauth.coordinator(oauthPool, b, c.random(), txProc, g1, null, { verifyPolicySymmetry: verifySym });
    const b1 = await coord1.begin(actor);
    const p1 = await coord1.prepare(new URLSearchParams({ state: b1.state }));
    await coord1.returned(new URLSearchParams({ state: b1.state, code: c.random() }), p1.browser);
    const query=oauthPool.query.bind(oauthPool);
    oauthPool.query=async(sql,...a)=>{
      if(sql.includes('UPDATE flows SET tokens=')){
        console.log('PERSISTING');
        await new Promise(r=>setTimeout(r,Number(process.argv[3])));
      }
      return query(sql,...a);
    };
    const out1 = await coord1.finish(b1.key, session);

    console.log('OUTCOME',out1);
    assert.equal(out1,'held');
    const win=(await pgPool.query('SELECT * FROM auth_windows WHERE window_id=$1',[win1])).rows[0];
    assert.equal(win.token_calls,1);assert.equal(win.me_calls,1);
    assert.equal(win.close_reason,'flow:'+b1.key);
    } else {
    const backupKey = c.random();
    let exportedBox = '';
    const prevWrite = process.stdout.write.bind(process.stdout);
    fakeStdin = JSON.stringify({ key: backupKey });
    process.stdout.write = chunk => { exportedBox += String(chunk); return true; };
    try { await admin(b, 'backup'); } finally { process.stdout.write = prevWrite; }
    assert.ok(exportedBox.startsWith('v1.'));
    fakeStdin = JSON.stringify({ key: backupKey, box: exportedBox });
    await admin(b, 'verify');

    fs.writeFileSync('/labsecrets/synthetic.json',fakeStdin,{mode:0o400,flag:'wx'});
    console.log('BACKUP_VERIFY_OK');
    }
    await Promise.all([pgPool.end(),oauthPool.end(),panelPool.end()]);
  })().catch(e=>{ console.error(e.name,e.code,e.stack.split('\n').filter(l=>l.includes(' at ')).slice(0,3));process.exit(1) });
}

else if(mode==='restore'){
 (async()=>{
  const {b}=readJson('/labsecrets/bundle.json');
  const data=fs.readFileSync('/labsecrets/synthetic.json','utf8');
  const read=fs.readFileSync;
  fs.readFileSync=(fd,...args)=>fd===0?data:read(fd,...args);
  b.postgres=process.env.POSTGRES_PASSWORD;
  assert.ok(b.postgres);
  await admin(b,'migrate'); await admin(b,'guard'); await admin(b,'rehydrate');
  const pool=c.db('postgres',b.postgres);
  const row=(await pool.query('select stopped,mode from installation')).rows[0];
  assert.deepEqual(row,{stopped:true,mode:'DESHABILITADO'});
  const result=await pool.query("select f.* from flows f join auth_windows a on a.generation=f.generation and a.close_reason='flow:'||f.state where f.status='held' and a.token_calls=1 and a.me_calls=1");
  assert.equal(result.rowCount,3);
  for(const f of result.rows){
    const aad=[b.id,b.seller,b.app,b.lab,oauth.callback,f.generation].join('|')+f.state;
    const plain=c.openKey(b.ring,aad,f.tokens,f.kid);
    assert.equal(plain.policy,'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED');
    assert.deepEqual(plain.capabilities,[]);
  }
  await pool.end();
  console.log('REHYDRATED_CLOSED_3_LINKS');
 })().catch(e=>{console.error(e.name,e.code);process.exit(1)});
}
