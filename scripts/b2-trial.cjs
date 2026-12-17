// F10.2B.2. Offline contract only. No production listener or OAuth client.
'use strict';
const crypto = require('node:crypto');
const app = '1932960715884204';
const callback = 'https://api.lumaes.store/auth/mercadolibre/callback';
const endpoint = '/webhooks/mercadolibre';
const formats = new Map([
  ['orders_v2', /^\/orders\/[1-9]\d{0,19}$/],
  ['payments', /^\/(?:collections|payments)\/[1-9]\d{0,19}$/],
  ['messages', /^(?:\/messages\/)?[a-f0-9]{32}$/i],
]);
function check(value) { if (!value) throw Error('invalid'); }
function oauthPlan(id, uri) {
  check(id === app && uri === callback);
  const state = crypto.randomBytes(32).toString('base64url');
  const verifier = crypto.randomBytes(32).toString('base64url');
  return {state, verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    method:'S256', redirect:callback, enabled:false};
}
function parse(raw, binding) {
  check(Buffer.isBuffer(raw) && raw.length <= 4096);
  const text = new TextDecoder('utf8',{fatal:true}).decode(raw);
  // Flat envelope, numeric identifiers converted by source, never by floating point.
  check(!text.includes('\\'));
  const obj = JSON.parse(text,(key,v,ctx) => typeof v === 'number' ? ctx.source : v);
  check(obj && typeof obj === 'object' && !Array.isArray(obj));
  const keys = Object.keys(obj);
  check(keys.length === (text.match(/"[^"]+"\s*:/g)||[]).length);
  const {topic,resource,application_id,user_id,actions,attempts,sent,received} = obj;
  check(application_id === binding.app && user_id === binding.seller &&
    /^[1-9]\d{0,19}$/.test(application_id) && /^[1-9]\d{0,19}$/.test(user_id));
  check(typeof resource === 'string' && formats.get(topic)?.test(resource));
  const message = topic === 'messages';
  check(keys.every(k=>['topic','resource','application_id','user_id','attempts','sent','received',
    message?'id':'_id'].includes(k) || (message && k==='actions')));
  if(message) check(Array.isArray(actions) && actions.length===1 && ['created','read'].includes(actions[0]));
  const event = message ? obj.id : obj._id;
  check(event===undefined || (typeof event==='string' && /^[\w-]{1,100}$/.test(event)));
  check(typeof attempts==='string' && /^[1-9]\d{0,3}$/.test(attempts));
  for(const time of [sent, received]) check(typeof time==='string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(time) && Number.isFinite(Date.parse(time)));
  return [binding.app,binding.seller,topic,resource,event?'src:'+event:'local:'+crypto.randomUUID(),
    message?actions[0]:'',sent,received,attempts];
}
async function receive(db,raw,binding) {
  let row;
  try { row=parse(raw,binding); } catch {return 400;}
  try {
    const result=await db.query("INSERT INTO b2_notices VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,'hold') ON CONFLICT (app,seller,topic,resource,event,action) DO UPDATE SET duplicates=b2_notices.duplicates+1",row);
    return result.rowCount===1?200:503;
  } catch { return 503; }
}
module.exports={parse,receive,oauthPlan};
async function trial(){
  const assert=require('node:assert/strict');
  const https=require('node:https');
  const {execFileSync}=require('node:child_process');
  check(process.env.B2_TRIAL==='lumaaudit140' && process.env.ML_MODE==='disabled' && process.env.APP_ENV==='testing');
  const {Client}=require('node:module').createRequire(require.resolve('@prisma/adapter-pg',{paths:['/workspace/packages/database']}))('pg');
  const config={host:'postgres-testing',user:'lumaes_migrate',database:'b2_trial',password:'testing-'+process.env.MIGRATION_PASSWORD,connectionTimeoutMillis:2000};
  const schema='trial_'+crypto.randomBytes(8).toString('hex');
  config.options='-c search_path='+schema;
  const db=new Client(config);
  await db.connect();
  await db.query("CREATE SCHEMA "+schema);
  await db.query("CREATE TABLE b2_notices(app text,seller text,topic text,resource text,event text,action text,sent timestamptz,received timestamptz,attempts integer,duplicates integer,status text CHECK(status='hold'),PRIMARY KEY(app,seller,topic,resource,event,action))");
  for(const flag of ['fsync','synchronous_commit']) assert.equal((await db.query('SHOW '+flag)).rows[0][flag],'on');
  const binding={app:'7007',seller:'9007199254740993123'};
  const base={topic:'orders_v2',resource:'/orders/123',_id:'first',application_id:binding.app,user_id:binding.seller,
    sent:'2026-12-17T10:00:00Z',received:'2026-12-17T10:00:01Z',attempts:1};
  const plan=oauthPlan(app,callback);
  assert.equal(plan.enabled,false);
  assert.notEqual(plan.state,oauthPlan(app,callback).state);
  assert.equal(plan.challenge.length,43);
  assert.throws(()=>oauthPlan(app,callback+'/'));
  assert.throws(()=>oauthPlan('7007',callback));
  const key=crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
  require('node:fs').writeFileSync('/tmp/trial.pem',key,{mode:0o600,flag:'wx'});
  const cert=execFileSync('openssl',['req','-new','-x509','-key','/tmp/trial.pem','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:api.lumaes.test'],{input:key});
  const server=https.createServer({key,cert,minVersion:'TLSv1.2'},async(req,res)=>{
    const done=code=>{res.writeHead(code,{'cache-control':'no-store'});res.end();};
    if(req.headers.host!=='api.lumaes.test'||req.method!=='POST'||req.url!==endpoint)return done(404);
    if(req.headers['content-type']!=='application/json')return done(415);
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>4096)return done(413);chunks.push(chunk);}
    done(await receive(db,Buffer.concat(chunks),binding));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  function post(body,expected,path=endpoint){
    return new Promise((resolve,reject)=>{
      const r=https.request({hostname:'127.0.0.1',port:server.address().port,path,method:'POST',ca:cert,
        headers:{host:'api.lumaes.test','content-type':'application/json'}},res=>{
          res.resume();res.on('end',()=>res.statusCode===expected?resolve():reject(Error('status '+res.statusCode)));
        });
      r.on('error',reject);r.end(typeof body==='string'?body:JSON.stringify(body));
    });
  }
  for(const bad of [{user_id:'5'},{application_id:app},{topic:'items'},{resource:'https://invalid.test'},{extra:1}])await post({...base,...bad},400);
  await post('x'.repeat(4100),413);
  await post(base,404,'/admin');
  await post(JSON.stringify(base).replace('{','{"topic":"messages",'),400);
  const times=[];
  for(let i=0;i<100;i++){
    const start=performance.now();
    await post({...base,_id:String(i)},200);
    times.push(performance.now()-start);
  }
  await post({...base,_id:'1'},200);
  await post({...base,topic:'payments',resource:'/collections/1'},200);
  for(const action of ['read','created']) await post({...base,_id:undefined,id:'m',topic:'messages',resource:'a'.repeat(32),actions:[action]},200);
  await db.end();
  await post(base,503);
  server.close();
  const audit=new Client(config);await audit.connect();
  const row=(await audit.query("SELECT count(*) n,sum(duplicates) d FROM b2_notices WHERE status='hold'")).rows[0];
  assert.deepEqual(row,{n:'103',d:'1'});
  await audit.end();
  times.sort((a,b)=>a-b);
  console.log('hold=103 duplicates=1 closed-db=503 ms',...[49,94,98,99].map(i=>times[i].toFixed(2)));
  check(times[99]<500);
}
if(require.main===module) trial().catch(e=>{console.error('Trial failed',e.code||e.name,e.stack.split('\n').filter(s=>s.includes('b2-trial.cjs')).map(s=>s.match(/:\d+:\d+/)?.[0]));process.exit(1);});

