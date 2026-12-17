// Testing harness. The controller owns fixture setup and administrative requests.
// Service key stays in a permission-restricted process with no inherited environment.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const api=require('module').createRequire('/workspace/apps/api/package.json');
const {executeOperational}=api('./dist/operational');
const {binding,frontendOnly}=api('./dist/admin-sales');
const {scopeOf}=api('./dist/market/sales');
const {openDatabase}=api('@lumaes/database');
const id=()=>crypto.randomUUID();
let stage='start',service,db;
const control='/control/',report={cycles:0,reserved:0,confirmed:0,denied:0,conflicts:0,revoked:0,granted:0};
const serviceSource=`
const crypto=require('node:crypto');
const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
console.log(publicKey.export({format:'der',type:'spki'}).toString('base64url'));
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 console.log(crypto.sign(null,Buffer.from(line),privateKey).toString('base64url'));
});`;
const wait=async name=>{
 fs.writeFileSync('/sync/'+name,'ready');
 const deadline=Date.now()+240000;
 while(!fs.existsSync('/sync/'+name+'.ok')){
  if(Date.now()>deadline)throw Error('orchestration');
  await new Promise(r=>setTimeout(r,200));
 }
};
async function main(){
 frontendOnly();
 assert.equal(process.env.F131_AUDIT,'lumaaudit138');
 assert(fs.existsSync('/sync')&&fs.existsSync('/control/epoch')&&fs.existsSync('/account'));
 db=openDatabase(api('@lumaes/config').databaseUrl());
 const current=await db.marketConnection.findFirstOrThrow({where:binding,select:{id:true,generation:true}});
 const scope=scopeOf({...binding,connectionId:current.id,generation:current.generation});
 const origin='http://web:3000';
 let cookie='',v=0;
 const send=async(path,data,session=cookie,site=origin)=>{
  const r=await fetch(origin+'/api/'+path,{method:'POST',redirect:'error',headers:{origin:site,cookie:session,'content-type':'application/json'},body:JSON.stringify(data)});
  return {status:r.status,value:await r.json().catch(()=>null),session:r.headers.get('set-cookie')?.split(';')[0]};
 };
 const login=async()=>{
  const r=await send('auth/login',JSON.parse(fs.readFileSync('/account','utf8')),'');
  assert.equal(r.status,200);cookie=r.session;assert(cookie);
 };
 const admin=async(data,status=200)=>{
  const r=await send('admin/operational',data);
  if(r.status!==status)throw Error('HTTP '+r.status+' '+data.op);
  if(status===200){assert(r.value.commercial===false&&!r.value.automationAllowed);v=r.value.revision}
  return r.value;
 };
 const status=()=>admin({op:'status',page:1});
 const grant=(expected=v)=>({op:'grant',expected,reason:'PRIVATE_REVIEW',minutes:60,capability:'SALES_COUNT'});
 const revoke=(expected=v)=>({op:'revoke',expected,reason:'OWNER_STOP'});
 const pair=async(a,b)=>{
  const r=await Promise.all([a,b].map(x=>send('admin/operational',x)));
  assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
  const win=r.findIndex(x=>x.status===200);
  assert.equal(r[win].value.revision,v+1);v++;report.conflicts++;
  return win;
 };
 const counts=async()=>Promise.all(['decisionRecord','sendIntent','sendKey','sendAudit','buyerReply','replySource','pieceRevision','pieceAssessment','workEvent'].map(k=>db[k].count()));
 const before=await counts();
 stage='OWNER';
 await db.adminSession.updateMany({where:{revokedAt:null},data:{revokedAt:new Date()}});
 await login();await status();
 assert.equal((await send('admin/operational',grant(),'')).status,401);
 assert.equal((await send('admin/operational',grant(),cookie,'http://other.invalid')).status,403);
 await admin({...grant(),seller:'other'},400);
 await admin({...grant(),capability:'SEND'},400);
 await admin({...grant(),capability:'COMMERCIAL'},400);
 if((await status()).rows[0]?.revoked===null)await admin(revoke());
 stage='provision';
 service=require('node:child_process').spawn(process.execPath,['--permission','-e',serviceSource],{env:{},stdio:['pipe','pipe','ignore']});
 const output=require('node:readline').createInterface({input:service.stdout})[Symbol.asyncIterator]();
 const verifier=(await output.next()).value;
 fs.writeFileSync(control+'operational.pub',verifier,{mode:0o600});
 await admin({op:'register',expected:v});
 const sign=async body=>{service.stdin.write(body+'\n');return (await output.next()).value};
 const fresh=()=>({principal:'sales-reader',job:id(),instance:id(),scope,version:v,capability:'SALES_COUNT',phase:'reserve',until:Date.now()+25000});
 const call=async(x,expected,alter=false)=>{
  const body=JSON.stringify(x),sig=await sign(body);
  const r=await executeOperational(db,body,alter?'A'.repeat(86):sig);
  if(expected&&!expected.split('|').includes(r.code))throw Error('unexpected '+r.code+' expected '+expected);
  if(r.code==='RESERVED')report.reserved++;
  else if(r.code==='CONFIRMED'){report.confirmed++;assert.equal(r.count,60)}
  else {report.denied++;if(r.code==='CONFLICT')report.conflicts++}
  return r.code;
 };
 stage='A-D R V-W X-Y';
 await call(fresh(),'INACTIVE|REVOKED');
 await pair(grant(),grant());
 await call(fresh(),'CREDENTIAL',true);
 await call({...fresh(),principal:'OWNER'},'INVALID');
 await call({...fresh(),capability:'SEND'},'CAPABILITY');
 await call({...fresh(),capability:'COMMERCIAL'},'CAPABILITY');
 await call({...fresh(),capability:'GRANT'},'CAPABILITY');
 assert.equal((await send('admin/operational',grant(),'lumaes_session='+verifier.slice(0,43))).status,401);
 const data=JSON.stringify(fresh());
 assert.equal((await executeOperational(db,JSON.stringify({...JSON.parse(data),job:id()}),await sign(data))).code,'CREDENTIAL');
 stage='F expired human';
 const digest=crypto.createHash('sha256').update(cookie.split('=')[1]).digest('hex');
 await db.adminSession.update({where:{digest},data:{expiresAt:new Date(Date.now()-1)}});
 await admin({op:'status',page:1},401);
 await call(fresh(),'RESERVED');
 stage='logout';
 await login();
 assert.equal((await send('auth/logout',{})).status,200);cookie='';
 await wait('offline');
 stage='E G Q';
 assert.equal(await db.adminSession.count({where:{revokedAt:null,expiresAt:{gt:new Date()}}}),0);
 const work=fresh();
 await call(work,'RESERVED');await call({...work,phase:'commit'},'CONFIRMED');
 await call({...fresh(),capability:'DISPATCH'},'CAPABILITY');
 await wait('online');
 stage='I J';
 await login();
 const held=fresh();
 await call(held,'RESERVED');await pair(revoke(),revoke());
 await call({...held,phase:'commit'},'REVOKED');await call(fresh(),'REVOKED');
 await admin(grant());
 stage='K L M N O';
 for(const patch of [{seller:'other'},{businessId:id()},{environment:'live'},{generation:id()},{connectionId:id()}]){
  await call({...fresh(),scope:scopeOf({...binding,connectionId:current.id,generation:current.generation,...patch})},'STALE');
 }
 const replace=(name,value)=>fs.writeFileSync(control+name,value);
 for(const [name,value,code] of [['binding','mismatch','CONNECTION'],['gate','STOP','STOP'],['epoch',id(),'STOP']]){
  const original=fs.readFileSync(control+name);
  try{replace(name,value);await call(fresh(),code)}finally{replace(name,original)}
 }
 stage='P';
 const unavailable=openDatabase('postgresql://localhost:1/lumaes_test');
 try{const body=JSON.stringify(fresh());assert.equal((await executeOperational(unavailable,body,await sign(body))).code,'UNAVAILABLE')}finally{await unavailable.$disconnect()}
 // Hold the same advisory lock until pg_locks proves the authenticated
 // operation is queued. Change a condition before allowing it to proceed.
 const queued=async(x,change,expected)=>{
  let pending;
  await db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(131,1)`;
   pending=call(x,expected);
   const deadline=Date.now()+2400;
   while(true){
    const [row]=await tx.$queryRaw`SELECT EXISTS(SELECT FROM pg_locks WHERE locktype='advisory'
     AND classid=131 AND objid=1 AND NOT granted AND database=(SELECT oid FROM pg_database WHERE datname=current_database())) AS waiting`;
    if(row.waiting)break;
    if(Date.now()>=deadline)throw Error('missing contender');
    await new Promise(resolve=>setImmediate(resolve));
   }
   await change();
  });
  await pending;
 };
 stage='O concurrent';
 const cut=fresh();await call(cut,'RESERVED');
 const originalGate=fs.readFileSync(control+'gate');
 try{await queued({...cut,phase:'commit'},()=>replace('gate','STOP'),'STOP')}
 finally{replace('gate',originalGate)}
 stage='H';
 const expiring=fresh();await call(expiring,'RESERVED');
 await queued({...expiring,phase:'commit'},()=>wait('expire'),'EXPIRED');
 await call(fresh(),'EXPIRED');
 await admin(revoke());
 await admin(grant());

 const start=v;
 for(let i=0;i<102;i++){
  stage='cycle '+i;
  const a=fresh(),b={...a,instance:id()};
  switch(i%6){
   case 0:{
    const [result]=await Promise.all([call(a,'RESERVED|REVOKED'),admin(revoke())]);
    if(result==='RESERVED')await call({...a,phase:'commit'},'REVOKED');
    await admin(grant());break;
   }
   case 1:{
    assert.equal(await pair(grant(),revoke()),1);
    await pair(grant(),grant());break;
   }
   case 2:{
    const r=await Promise.all([call(a),call(b)]);
    assert.deepEqual([...r].sort(),['CONFLICT','RESERVED']);
    const commit={...(r[0]==='RESERVED'?a:b),phase:'commit'};
    assert.deepEqual((await Promise.all([call(commit),call(commit)])).sort(),['CONFIRMED','CONFLICT']);break;
   }
   case 3:{
    const change=generation=>db.marketConnection.update({where:{id:current.id},data:{generation},select:{id:true}});
    try{
     await Promise.all([change(id()),call(a,'RESERVED|STALE')]);
     await call({...a,phase:'commit'},'STALE');
    }finally{await change(current.generation)}
    break;
   }
   case 4:{
    await call(a,'RESERVED');
    await Promise.all([call({...a,phase:'commit',until:Date.now()-1},'WINDOW'),call(b,'CONFLICT')]);break;
   }
   case 5:{
    await Promise.all([admin(revoke(v-1),409),call({...a,version:v-1},'STALE')]);report.conflicts++;
    const work=fresh();await call(work,'RESERVED');
    const write=call({...work,phase:'commit'},'CONFIRMED|REVOKED');
    await Promise.all([write,admin(revoke())]);
    await call({...work,phase:'commit'},'REVOKED');
    await admin(grant());break;
   }
  }
  report.cycles++;
 }
 stage='Z';
 assert.equal(v,start+102);
 const change=generation=>db.marketConnection.update({where:{id:current.id},data:{generation},select:{id:true}});
 const generation=id(),original=fs.readFileSync(control+'binding');
 try{
  await change(generation);replace('binding',current.id+'/'+generation);
  assert.equal((await status()).effective,'STALE');await call(fresh(),'STALE');
 }finally{await change(current.generation);replace('binding',original)}
 stage='history';
 await admin(revoke());
 assert((await admin({op:'history',page:1})).rows.length===25);
 assert.deepEqual(await counts(),before);
 const rows=await db.$queryRaw`SELECT CASE WHEN event='REVOKED' AND actor IS NULL THEN 'DENIED_REVOKED' ELSE event END AS label,count(*)::int AS n FROM "OperationalAudit" WHERE version>=${start} GROUP BY 1`;
 const total=event=>rows.find(x=>x.label===event)?.n??0;
 report.revoked=total('REVOKED');report.granted=total('GRANTED');
 assert(total('DENIED_REVOKED')>=17);assert.equal(report.revoked,52);assert.equal(report.granted,52);
 const [checks]=await db.$queryRaw`SELECT count(*)::int AS n,count(distinct job)::int AS jobs,
 count(*) filter(where r.completed>=g.expires or r.completed>=g.revoked or r.completed>=r.until_at)::int AS late
 FROM "OperationalReservation" r JOIN "OperationalGrant" g ON g.id=r.grant_id WHERE r.completed IS NOT NULL AND g.version>=${start}`;
 assert.equal(checks.n,checks.jobs);assert.equal(checks.late,0);assert.equal(checks.n,total('CONFIRMED'));
 assert.equal(checks.n,report.confirmed-1);
 assert.equal((await send('auth/logout',{})).status,200);
 console.log('A-Z OK',JSON.stringify(report),JSON.stringify(checks));
}
main().catch(e=>{console.log('FAIL',stage,e.name,e.code||'',/^(unexpected |HTTP )/.test(e.message)?e.message:'',e.stack.match(/proof.cjs:\d+/)?.[0]);process.exitCode=1})
.finally(async()=>{service?.kill();await db?.$disconnect()});

