'use strict';
if (process.env.SYNTHETIC_3C !== 'private-empty-pg' || !process.env.LAB_PASSWORD) throw Error('synthetic only');
const fs=require('node:fs'), assert=require('node:assert/strict');
const c=require('./common.cjs'), policy=require('./scope-policy.cjs');
const {randomUUID}=require('node:crypto');
let input, saved, restored;
const realRead=fs.readFileSync, write=process.stdout.write.bind(process.stdout);
fs.readFileSync=(fd,...args)=>fd===0?JSON.stringify(input):realRead(fd,...args);
const connect=c.db;
c.db=(...args)=>{
 const pool=connect(...args),query=pool.query.bind(pool);
 pool.query=(sql,...rest)=>{
  if(/^DROP DATABASE IF EXISTS restore_/.test(sql))return Promise.resolve();
  if(/^CREATE DATABASE restore_/.test(sql))restored=sql.split(' ')[2];
  return query(sql,...rest);
 };
 return pool;
};
const admin=require('./admin.cjs');
async function main(){
 const b={postgres:process.env.LAB_PASSWORD,id:randomUUID(),seller:'9007199254740993123',app:'1932960715884204',lab:false,pkce:c.random(),ring:{active:'k1',keys:{k1:c.random()}}};
 for(const r of ['oauth','intake','audit','archive','panel'])b[r]=c.random();
 b.marker=c.ringMarker(b.ring,b.pkce,b.id);
 await admin(b,'migrate');await admin(b,'guard');
 b.egress_mediator=c.random();await admin(b,'upgrade_v3');
 input={ttlSec:120};await admin(b,'open-auth');
 const db=connect('oauth',b.oauth),edge=connect('egress_mediator',b.egress_mediator);
 const windowId=(await db.query('SELECT window_id FROM auth_windows')).rows[0].window_id;
 const session=c.random(),csrf=c.random(),grant={mode:'AUTORIZACION_PUNTUAL',generation:1,expires:Date.now()+60000,seller:b.seller,lab:false,session,csrf,ticket:c.random(),windowId};
 const scope=Array.from({length:10},(_,i)=>'urn:ml:demo:unknown'+i+'x'.repeat(i<6?6:5)+':/read-only').join(' ');
 const marker=policy.identityScope(scope).canonical;
 assert.equal(scope.length,375);
 const calls=[];
 const mediator=require('./egress.cjs').createMediator({db:edge,installationId:b.id,expectedSeller:b.seller,expectedClientId:b.app,enforceWindowDb:true,getGrant:()=>grant,
 transport:async(url,opts)=>{
 calls.push(opts.method+' '+new URL(url).pathname);
 return Response.json(opts.method==='POST'?{access_token:c.random(),refresh_token:c.random(),token_type:'Bearer',expires_in:1800,user_id:b.seller,scope}:{id:b.seller});
 }});
 const coord=require('./oauth.cjs').coordinator(db,b,c.random(),(url,opts,meta)=>mediator.mediate(opts.method,url,opts,meta),grant);
 const begun=await coord.begin({owner:true,session,csrf,origin:'https://manager.lumaes.store',site:'same-origin'});
 const prep=await coord.prepare(new URLSearchParams({state:begun.state}));
 await coord.returned(new URLSearchParams({state:begun.state,code:c.random()}),prep.browser);
 const state=begun.key,aad=coord.aad+state;
 const result=await coord.finish(state,session);
 console.log(result,calls);
 assert.equal(result,'held');
 await assert.rejects(coord.finish(state,session));
 assert.deepEqual(calls,['POST /oauth/token','GET /users/me']);
 const win=(await db.query('SELECT token_calls,me_calls,status FROM auth_windows')).rows[0];
 assert.deepEqual(win,{token_calls:1,me_calls:1,status:'consumed'});
 await edge.end();await admin(b,'close-auth');
 assert.equal((await db.query('SELECT mode FROM installation')).rows[0].mode,'PREPARACION');
 await db.end();
 console.log('PASS 1+1, replay denied, closed');
 const panel=connect('panel',b.panel);
 await assert.rejects(panel.query('SELECT tokens FROM flows'),{code:'42501'});await panel.end();
 input={key:c.random()};
 process.stdout.write=value=>{saved=value;return true};
 try{await admin(b,'backup')}finally{process.stdout.write=write}
 input.box=saved;
 await admin(b,'verify');
 const copy=connect('postgres',b.postgres,restored);
 const row=(await copy.query('SELECT stopped,mode,scope,tokens FROM installation CROSS JOIN flows')).rows[0];
 assert.equal(row.stopped,true);assert.equal(row.mode,'DESHABILITADO');assert.equal(row.scope,marker);
 assert.deepEqual(c.openKey(b.ring,aad,row.tokens).capabilities,[]);await copy.end();
 const key=input.key;
 for(const change of [r=>r.generation++,r=>r.state=c.random(),r=>r.scope='read',r=>r.tokens+='bad']){
 const snapshot=c.open(key,'commercial-backup-v1',saved);change(snapshot.dump.flows[0]);
 input.box=c.seal(key,'commercial-backup-v1',snapshot);await assert.rejects(admin(b,'verify'));
 }
 input={key:c.random(),box:saved};await assert.rejects(admin(b,'verify'));
 console.log('PASS Backup Verify closed panel generation binding marker corruption key');
}
main().catch(e=>{console.error(e.name,e.code,e.stack.split('\n').filter(l=>l.includes(' at ')).slice(0,3));process.exit(1)});