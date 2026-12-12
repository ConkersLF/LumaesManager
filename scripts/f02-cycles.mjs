// Run only in a disposable Compose project with the simulation overlay.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const [mode, count] = process.argv.slice(2);
const n = Number(count);
assert(['cold', 'warm', 'parallel'].includes(mode) && Number.isInteger(n) && n > 0);
assert.equal(process.env.APP_ENV, 'testing');
assert.equal(process.env.ML_MODE, 'disabled');
assert.equal(process.env.SIM_BASE_URL, 'http://wiremock:8080');
assert.equal(process.env.F02_DISPOSABLE, 'yes');
assert(process.env.SIM_KEY);
const local = 'http://127.0.0.1:3001';
const require = createRequire(import.meta.url);
const { databaseUrl, requireTesting } = require('../packages/config/dist/index.js');
const { openDatabase } = require('../packages/database/dist/index.js');
const { hashPassword, ownerBusiness, ownerRole } = require('../packages/database/dist/admin.js');
requireTesting();
const db = openDatabase(databaseUrl());
const login = 'cycles-' + randomUUID();
const password = randomUUID();
const role = await db.role.upsert({where:{code:ownerRole},create:{code:ownerRole},update:{}});
const user = await db.user.create({data:{login,active:true,businessId:ownerBusiness,
  passwordHash:await hashPassword(password),roles:{create:{roleId:role.id}}},select:{id:true}});
const auth = await fetch('http://api:3001/auth/login',{method:'POST',redirect:'error',
  headers:{'content-type':'application/json','x-lumaes-action':'1'},body:JSON.stringify({login,password})});
assert.equal(auth.status,200);
const cookie = auth.headers.get('set-cookie').split(';')[0];
const lab = { 'x-lab-key': process.env.SIM_KEY };
async function request(path, body, headers = {}) {
  const r = await fetch(local + path, {
    method: body ? 'POST' : 'GET', redirect: 'error',
    headers: { ...headers, cookie, 'x-lumaes-action':'1', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  assert(r.ok, 'HTTP ' + r.status);
  return r.json();
}
async function check(path, state, attempts, headers) {
  for (let i = 0; i < 35; i++) {
    const value = await request(path, undefined, headers);
    if (['completed', 'failed'].includes(value.state)) {
      assert.equal(value.state, state);
      if (attempts) assert.equal(value.attempts, attempts);
      else assert.deepEqual(value.outcome, { status: 'standard', personalization: [false] });
      return;
    }
    await delay(150);
  }
  throw Error('No terminal state');
}
async function cycle(index) {
  const jobs = ['ok','retry','fail'].map(async (type,i) => {
    const { id } = await request('/diagnostics/jobs', { mode: type });
    await check('/diagnostics/jobs/' + id, i === 2 ? 'failed' : 'completed', i+1);
  });
  const run = randomUUID();
  const event = 'sim-' + run + '-1';
  const { job } = await request('/lab/events', { run, event, topic:'sale', resource:'sim-order' }, lab);
  await Promise.all([...jobs, check('/lab/events/' + job + '/result', 'completed', 0, lab)]);
  console.log('PASS', mode, index);
}
async function batch(start, size) {
  const queue = 'f02-' + randomUUID();
  const processes = ['api','worker'].map(app =>
    spawn(process.execPath, ['-e',
      "require('./packages/contracts/dist/index.js').queueName='" + queue +
      "';require('./apps/" + app + "/dist/main.js')"], { stdio: 'ignore' }));
  try {
    for (let i=0; ; i++) {
      if (processes.some(p => p.exitCode !== null) || i >= 200) throw Error('startup');
      if (await request('/health/ready').then(r => r.status === 'ready', () => false)) break;
      await delay(50);
    }
    const width = mode === 'parallel' ? 10 : 1;
    for (let i=0; i<size; i+=width) {
      await Promise.all(Array.from({length:Math.min(width,size-i)},(_,k)=>cycle(start+i+k)));
    }
  } finally {
    await Promise.all(processes.map(async p => {
      if (p.exitCode === null && !p.signalCode) {
        const closed = once(p,'exit');
        p.kill('SIGTERM');
        await closed;
      }
    }));
  }
}
try {
const stub = await fetch('http://wiremock:8080/__admin/mappings', {
  method:'POST', redirect:'error', headers:{'content-type':'application/json'},
  body:JSON.stringify({
    request:{method:'GET',urlPathPattern:'/sim/[a-f0-9-]{36}/sale'},
    response:{status:200,jsonBody:{id:'sim-order',status:'paid',lines:[{listingId:'sim-listing-1',sku:'SIM-1',units:1,variation:'sin-grabado'}]}},
  }),
});
assert(stub.ok);
if (mode === 'cold') {
  for (let i=0;i<n;i++) await batch(i,1);
} else await batch(0,n);

} finally {
  await db.user.update({where:{id:user.id},data:{active:false}});
  await db.$disconnect();
}
