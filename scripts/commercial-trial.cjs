'use strict';
const https = require('node:https');
const assert = require('node:assert/strict');
const { file, check, db, random, hash, open, openKey, loadSecrets } = require('/workspace/commercial/common.cjs');
const { prepareRequest, callbackRequest, coordinator, policy, states } = require('/workspace/commercial/oauth.cjs');

const cfg = loadSecrets('admin');
const b = loadSecrets('api', '/apikey');
check(b.lab && cfg.lab && cfg.id === b.id && cfg.app === '7007');

const hook = '/webhooks/mercadolibre';
const home = '/integracion/mercadolibre';
const base = {
  application_id: 7007,
  user_id: b.seller,
  topic: 'orders_v2',
  resource: '/orders/1',
  attempts: 1,
  sent: '2026-12-17T10:00:00Z',
  received: '2026-12-17T10:00:00.000Z',
};
const ca = file('cert', '/trust');

function send(path, body, expected, opts = {}) {
  const start = performance.now();
  return new Promise((resolve, reject) => {
    const r = https.request(
      {
        hostname: 'proxy',
        servername: 'proxy',
        port: 8443,
        ca,
        path,
        method: opts.method || (body ? 'POST' : 'GET'),
        timeout: 6000,
        headers: {
          host: opts.host || (opts.manager ? 'manager.lumaes.store' : 'api.lumaes.store'),
          'content-type': 'application/json',
          ...opts.headers,
        },
        ...opts.tls,
      },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          if (res.statusCode !== expected || res.headers['cache-control'] !== 'no-store') {
            return reject(Error('status ' + res.statusCode + ' expected ' + expected + ' on ' + path));
          }
          resolve({
            ms: performance.now() - start,
            sql: Number(res.headers['server-timing']?.split('=')[1]),
            h: res.headers,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    r.on('timeout', () => r.destroy());
    r.on('error', reject);
    r.end(body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined);
  });
}

const notify = (over = {}, status = 200) => send(hook, { ...base, ...over }, status);

async function trial() {
  const mode = process.argv[2];
  if (mode === 'offline' || mode === 'resume' || mode === 'redis' || mode === 'stop') {
    await notify({ _id: mode }, mode === 'offline' ? 503 : 200);
    console.log('outage', mode, 'OK');
    return;
  }

  await assert.rejects(send(home, null, 401, { tls: { servername: 'bad.test' } }), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' });
  await send('/lab', null, 404);
  await send('/admin/sales', null, 404, { manager: true });
  await send('/', null, 404, { host: 'demo.lumaes.store' });
  await send('/auth/mercadolibre/prepare?state=unknown', null, 403);
  await send('/auth/mercadolibre/callback?state=unknown', null, 403);
  await send(home, null, 401, { manager: true });

  const admin = db('archive', cfg.archive);
  const pool = db('oauth', cfg.oauth);
  const inst = (await admin.query('SELECT generation, stopped FROM installation')).rows[0];
  const result = async sql => (await admin.query(sql)).rows;

  const headers = { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://manager.lumaes.store', 'sec-fetch-site': 'same-origin' };
  if (inst.stopped) {
    await send('/login', 'user=OWNER&password=' + file('trial'), 403, { manager: true, headers });
    console.log('TLS STOP login blocked OK');
  } else {
    await send('/login', 'user=OWNER&password=testing', 401, { manager: true, headers });
    await send('/login', 'user=OWNER&password=testing', 403, { manager: true });
    const login = await send('/login', 'user=OWNER&password=' + file('trial'), 303, { manager: true, headers });
    const cookie = login.h['set-cookie'][0];
    check(cookie.includes('HttpOnly') && cookie.includes('Secure') && cookie.includes('SameSite=Strict'));
    const view = await send(home, null, 200, { manager: true, headers: { cookie: cookie.split(';')[0] } });
    check(view.text.includes('disabled') && view.text.includes('Preparación'));
    await send(home + '/start', '{}', 403, { manager: true, headers: { origin: 'https://manager.lumaes.store', 'sec-fetch-site': 'same-origin', cookie: cookie.split(';')[0] } });
    console.log('TLS login route OK');
  }

  console.log('initial', ...(await result('SELECT (SELECT count(*) FROM notices) n,(SELECT count(*) FROM flows) f')).map(x => [x.n, x.f]));
  for (const [role, sql] of [
    ['intake', 'SELECT tokens FROM flows'],
    ['intake', 'DELETE FROM notices'],
    ['intake', 'SELECT * FROM permissions'],
    ['intake', 'INSERT INTO api_audit(operation,method,normalized_path,duration_ms,component,correlation_id) VALUES(\'x\',\'GET\',\'/x\',0,\'intake\',\'c\')'],
    ['oauth', 'SELECT * FROM notices'],
    ['oauth', 'DELETE FROM flows'],
    ['panel', 'SELECT tokens FROM flows'],
    ['panel', 'DELETE FROM api_audit'],
    ['audit', 'SELECT * FROM flows'],
    ['archive', 'DELETE FROM flows'],
  ]) {
    const p = db(role, cfg[role]);
    await assert.rejects(p.query(sql), { code: '42501' });
    await p.end();
  }
  console.log('SQL negatives 10');

  await notify({ application_id: 8 }, 400);
  await notify({ user_id: '1' }, 400);
  await notify({ resource: 'https://bad.test' }, 400);
  await notify({ topic: 'items' }, 400);
  await notify({ sent: 'invalid' }, 400);
  await send(hook, 'a'.repeat(9000), 413);
  await send(hook, JSON.stringify(base).replace('{', '{"topic":"messages",'), 400);
  await send(hook, base, 415, { headers: { 'content-type': 'text/plain' } });

  if (!inst.stopped) {
    const Redis = require(require.resolve('ioredis', { paths: ['/workspace/apps/api'] }));
    const redis = new Redis({ host: 'redis', password: b.redis, maxRetriesPerRequest: 1, connectTimeout: 2000 });
    const actor = { owner: true, session: random(), csrf: random(), site: 'same-origin', origin: 'https://manager.lumaes.store' };
    const permit = { mode: states[2], csrf: actor.csrf, session: actor.session, generation: inst.generation, expires: Date.now() + 90000, seller: b.seller };
    let expected;
    let modeFake = '';
    let calls = 0;
    const service = coordinator(
      pool,
      b,
      file('client', '/apikey'),
      async (url, opts) => {
        calls++;
        assert.equal(opts.redirect, 'error');
        if (opts.method === 'POST') {
          if (modeFake === 'lost' || hash(opts.body.get('code_verifier')) !== expected) throw Error();
          assert.equal(opts.body.get('redirect_uri'), 'https://api.lumaes.store/auth/mercadolibre/callback');
          return Response.json({
            access_token: random(),
            refresh_token: random(),
            token_type: 'bearer',
            user_id: b.seller,
            expires_in: 1800,
            scope: 'read offline_access',
          });
        }
        assert.equal(url, 'https://api.mercadolibre.com/users/me');
        return Response.json({ id: modeFake === 'seller' ? '1' : b.seller });
      },
      permit,
      redis,
    );
    for (const [method, path] of [
      ['GET', '/orders/search'],
      ['POST', '/messages'],
      ['GET', '/users/me?x=1'],
      ['PUT', '/items/1'],
    ]) {
      assert.throws(() => policy(method, 'https://api.mercadolibre.com' + path));
    }
    assert.throws(() => policy('GET', 'https://bad.test/users/me'));
    assert.throws(() => policy('POST', 'https://api.mercadolibre.com/oauth/token', new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'r' })));
    for (const m of states.filter(x => x !== states[2])) {
      permit.mode = m;
      await assert.rejects(service.begin(actor));
    }
    permit.mode = states[2];
    for (const wrong of [{ owner: false }, { site: 'cross-site' }, { session: random() }, { csrf: random() }, { origin: 'https://bad.test' }]) {
      await assert.rejects(service.begin({ ...actor, ...wrong }));
    }
    for (const test of ['expired', 'pkce', 'lost', 'seller', 'ok']) {
      modeFake = test;
      permit.ticket = random();
      const start = await service.begin(actor);
      const state = start.query.get('state');
      const prep = await prepareRequest({ method: 'GET', url: start.prepareUrl }, service);
      assert.equal(prep.status, 303);
      assert.equal((await prepareRequest({ method: 'GET', url: start.prepareUrl }, service)).status, 400);
      const browserCookie = prep.headers['set-cookie'].split(';')[0];
      const browserVal = browserCookie.split('=')[1];
      expected = test === 'pkce' ? 'bad' : start.query.get('code_challenge');
      const q = new URLSearchParams({ state, code: random() });
      await assert.rejects(service.returned(q, random()));
      await assert.rejects(service.returned(new URLSearchParams({ state: random(), code: random() }), browserVal));
      await assert.rejects(service.returned(new URLSearchParams(q + '&code=bad'), browserVal));
      if (test === 'expired') {
        await pool.query('UPDATE flows SET expires=now() WHERE state=$1', [hash(state)]);
        await assert.rejects(service.returned(q, browserVal));
        continue;
      }
      const key = hash(state);
      const response = await callbackRequest({ method: 'GET', headers: { cookie: browserCookie }, url: '/auth/mercadolibre/callback?' + q }, service);
      assert.equal(response.status, 303);
      assert(!response.headers.location.includes('?'));
      await assert.rejects(service.begin(actor));
      await assert.rejects(service.returned(q, browserVal));
      await assert.rejects(service.finish(key, random()));
      if (test === 'ok') await notify({ _id: 'during-' + state.slice(0, 8) });
      assert.equal(await service.finish(key, actor.session), test === 'ok' ? 'held' : test === 'seller' ? 'rejected' : 'uncertain');
      await assert.rejects(service.finish(key, actor.session));
      if (test === 'ok') {
        const stored = (await pool.query('SELECT tokens,kid FROM flows WHERE state=$1', [key])).rows[0];
        const aad = service.aad + key;
        const value = openKey(b.ring, aad, stored.tokens, stored.kid);
        assert(!stored.tokens.includes(value.refresh));
        assert.throws(() => open(random(), aad, stored.tokens));
        assert.throws(() => openKey(b.ring, aad + 'x', stored.tokens, stored.kid));
        assert.throws(() => openKey({ active: 'k2', keys: { k2: random() } }, aad, stored.tokens, stored.kid), /missing-key/);
      }
    }
    assert.equal(calls, 6);
    const auditRows = await result('SELECT count(*) c FROM api_audit WHERE http_status=200');
    check(Number(auditRows[0].c) >= 6);
    redis.disconnect();
    console.log('OAuth PKCE binding custody OK');
  }

  const series = random().slice(0, 12);
  const samples = [];
  for (let i = 1; i <= 100; i++) samples.push(await notify({ _id: series + i }));
  for (let i = 1; i <= 10; i++) await notify({ _id: series + i });
  await notify({ topic: 'payments', resource: '/collections/25', _id: 'pay-' + series });
  for (const act of ['created', 'read']) await notify({ topic: 'messages', resource: 'a'.repeat(32), id: 'msg-' + series + act, actions: [act] });
  await notify({ _id: 'future-' + series, resource: '/orders/1/changes', variant: 'new' });
  await notify();
  await notify();
  for (const k of ['ms', 'sql']) {
    const v = samples.map(x => x[k]).sort((a, b) => a - b);
    check(v.every(Number.isFinite));
    console.log(k, ...[49, 94, 98, 99].map(i => v[i].toFixed(3)));
  }
  console.log('notices', await result("SELECT count(*) n,sum(duplicates) d,count(*) filter(where reason='variant') v FROM notices"));
  await pool.end();
  await admin.end();
}

trial().then(() => console.log('PASS')).catch(e => {
  console.error('FAILED', e.code || e.name, e.stack.match(/trial\.cjs:\d+/g));
  process.exit(1);
});