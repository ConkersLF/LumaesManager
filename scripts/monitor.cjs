// Only in the disposable, private browser image with a testing database.
const {requireTesting,readConfig,databaseUrl}=require('../packages/config/dist');
requireTesting();
const {openDatabase}=require('../packages/database/dist');
const {ownerRole,ownerBusiness,hashPassword}=require('../packages/database/dist/admin');
const {createHash,randomBytes,randomUUID}=require('node:crypto');
const {createServer,request}=require('node:https');
const {mkdtempSync,readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir,homedir}=require('node:os');
const {execFileSync,fork}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');
const assert=require('node:assert/strict');
const {Redis}=require('node:module').createRequire(require('node:path').resolve('apps/api/package.json'))('ioredis');
const {Interlock,secrets}=require('../apps/api/dist/market/network');
const {Operations,Gateway}=require('../apps/api/dist/market/operations');
const {Sales}=require('../apps/api/dist/market/sales');
const {Controlled}=require('../apps/api/dist/market/client');
const {Market}=require('../apps/api/dist/market/connection');
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88'+process.pid+Date.now(),seller:'9012345678901234567'};
const permissions=['identity','orders','items','shipments','messages','feeds'];
const hash=x=>createHash('sha256').update(x).digest('hex');
function compose(dir,grant){
  const gate=new Interlock(grant,join(dir,'epoch'));
  const t=new Controlled([],{gate,ca:readFileSync(join(dir,'ca.crt')),port:8443});
  return new Market(db,binding,{...secrets(dir),permissions,requiredScopes:['read','offline_access']},t);
}
if(process.send){
  process.once('message',async({dir,grant,phase,ticket})=>{
    binding.application=grant.binding.application;
    const market=compose(dir,grant);
    if(phase==="observe"){
      assert(!market.gate.stopped);
      process.once("message",()=>process.exit(market.gate.stopped?0:3));
      process.send("ready");return;
    }
    const sales=await Sales.contract(db,market,[],async step=>{
      if(step===phase){process.send('ready');await new Promise(()=>{})}
    });
    if(phase==='reserved')await sales.dispatch(sales.queue());else await sales.consume(ticket);
    process.exit(2);
  });
}else main().then(()=>process.exit(0),e=>{
  console.error('CHECK FAILED',stage,e.name,e.code??'',String(e.message).match(/ERR_[A-Z_]+|\d{3} !== \d{3}/)?.[0],String(e.stack).split('\n').filter(x=>x.includes('monitor.cjs:')).map(x=>x.match(/monitor.cjs:\d+/)?.[0]).slice(0,3));
  process.exit(1);
});
var stage='init';
async function main(){
const {chromium}=require('/runner/node_modules/playwright-core');
const dir=mkdtempSync(join(tmpdir(),'contract-'));
const path=(name)=>join(dir,name);
function ssl(args){
  execFileSync('openssl',args,{cwd:dir,stdio:'ignore'});
}
ssl(['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.crt','-days','1','-subj','/CN=Contract Lab']);
const ca=readFileSync(path('ca.crt'));
function issue(name,domains){
  ssl(['req','-new','-newkey','rsa:2048','-nodes','-keyout',name+'.key','-out',name+'.csr','-subj','/CN='+name]);
  writeFileSync(path('extensions'),'subjectAltName='+domains);
  ssl(['x509','-req','-days','1','-in',name+'.csr','-CA','ca.crt','-CAkey','ca.key','-CAcreateserial',
    '-out',name+'.crt','-extfile','extensions']);
  return {key:readFileSync(path(name+'.key')),cert:readFileSync(path(name+'.crt'))};
}

const cert=issue('provider.contract.test','DNS:provider.contract.test,DNS:provider.marketplace.test,DNS:manager.lumaes.test,DNS:api.lumaes.test,DNS:demo.lumaes.test,DNS:other.test');
const proxy=issue('proxy.contract.test','DNS:proxy.contract.test');
const nss=join(homedir(),'.pki/nssdb');mkdirSync(nss,{recursive:true});
execFileSync('certutil',['-N','-d','sql:'+nss,'--empty-password']);
execFileSync('certutil',['-A','-d','sql:'+nss,'-t','C,,','-n','Local','-i',path('ca.crt')]);
for(const key of ['client','pkce','vault'])writeFileSync(path(key),randomBytes(32),{mode:0o600});
const epoch=randomUUID();writeFileSync(path('epoch'),epoch);
const grant={binding,approved:true,mode:'monitoring',permissions,connectionId:'initial',generation:'initial',
  allow:[...permissions,'oauth','renew','dispatch','consume','sync','receive','reconcile'],epoch};
let market=compose(dir,grant),gateway=new Gateway(db,redis,market);
const origin='https://manager.lumaes.test:8443',api='https://api.lumaes.test:8443';
const login='qa-'+randomUUID(),password=randomUUID();
const role=await db.role.upsert({where:{code:ownerRole},create:{code:ownerRole},update:{}});
const user=await db.user.create({data:{businessId:ownerBusiness,login,active:true,passwordHash:await hashPassword(password),
  roles:{create:{roleId:role.id}}}});
const response=await fetch('http://web:3000/api/auth/login',{method:'POST',redirect:'error',
  headers:{origin:'http://web:3000','content-type':'application/json'},body:JSON.stringify({login,password})});
assert.equal(response.status,200);
const session=response.headers.get('set-cookie').split(';')[0].split('=')[1];
const actor={userId:user.id,digest:hash(session)};
let code,challenge,access,refresh,renewals=0,reads=0,syncs=0,failed=false;
const sale=id=>({id,seller:{id:binding.seller},date_created:'2026-12-01T01:00:00Z',last_updated:'2026-12-01T01:00:00Z',
 status:'paid',currency_id:'MXN',total_amount:'99.98',order_items:[{item:{id:'MLM101'},quantity:2,unit_price:'49.99'}],
 payments:[{id:'2',status:'approved',transaction_amount:'99.98'}]});
let callbackSite,providerSite;
const server=createServer(cert,async(req,res)=>{
 const host=req.headers.host;
 const u=new URL(req.url,'https://'+host);
 const json=data=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(data))};
 if(host==='api.lumaes.test:8443'&&u.pathname==='/auth/mercadolibre/callback')callbackSite=req.headers['sec-fetch-site'];
 if(host==='manager.lumaes.test:8443'&&u.pathname==='/test'){
   res.setHeader('content-type','text/html');
   return res.end('<form method="post" action="/begin"><button>Begin</button></form>');
 }
 if(host==='provider.marketplace.test:8443'&&u.pathname==='/authorize'){
   providerSite=req.headers['sec-fetch-site'];
   if(u.searchParams.get('code_challenge_method')!=='S256'||req.headers.cookie||u.searchParams.get('redirect_uri')!==api+'/auth/mercadolibre/callback')return res.writeHead(400).end();
   code=randomUUID();challenge=u.searchParams.get('code_challenge');
   res.setHeader('content-type','text/html');
   return res.end('<a href="'+api+'/auth/mercadolibre/callback?state='+u.searchParams.get('state')+'&code='+code+'">approve</a>');
 }
 if(host==='127.0.0.1:8443'){
   if(u.pathname==='/oauth/token'){
     let raw='';for await(const part of req)raw+=part;
     const form=new URLSearchParams(raw);
     if(form.get('client_secret')!==secrets(dir).clientSecret)return res.writeHead(403).end();
     if(form.has('code')){
       if(form.get('code')!==code||form.get('redirect_uri')!==api+'/auth/mercadolibre/callback'||
         createHash('sha256').update(form.get('code_verifier')).digest('base64url')!==challenge)return res.writeHead(400).end();
       code=null;
     }else{
       if(!refresh||form.get('refresh_token')!==refresh)return res.writeHead(400).end();
       renewals++;
       if(failed){refresh=null;return res.destroy()}
     }
     access=randomUUID();refresh=randomUUID();
     return json({access_token:access,refresh_token:refresh,user_id:binding.seller,token_type:'Bearer',expires_in:3600,scope:'read offline_access'});
   }
   if(!access||req.headers.authorization!=='Bearer '+access||req.method!=='GET')return res.writeHead(401).end();
   if(u.pathname==='/users/me')return json({id:binding.seller,site_id:'MLM'});
   if(u.pathname==='/orders/search'){syncs++;return json({results:[],paging:{offset:0,limit:10,total:0}})}
   if(u.pathname==='/missed_feeds')return json({messages:[],paging:{offset:0,limit:10,total:0}});
   if(/^\/orders\/\d+$/.test(u.pathname)){reads++;return json(sale(u.pathname.split('/')[2]))}
   return res.writeHead(404).end();
 }
 return gateway.handle(req,res);
});
await new Promise(r=>server.listen(8443,'127.0.0.1',r));
const incoming=createServer({...cert,ca,requestCert:true,rejectUnauthorized:true},(req,res)=>gateway.handle(req,res));
await new Promise(r=>incoming.listen(9443,'127.0.0.1',r));
stage='browser';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-proxy-server','--disable-background-networking',
 '--host-resolver-rules=MAP *.lumaes.test 127.0.0.1,MAP *.marketplace.test 127.0.0.1']});
const context=await browser.newContext();
await context.addCookies([{name:'__Host-admin',value:session,url:origin+'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
const page=await context.newPage();
page.setDefaultTimeout(8000);
await page.goto(origin+'/test');
stage='expiry';
await page.click('button');await page.waitForSelector('a');
const expired=await page.getAttribute('a','href');
const flowKey='f10:browser:'+hash(new URL(expired).searchParams.get('state'));
assert.equal(await redis.pexpire(flowKey,1),1);
await pause(25);
assert.equal(await status(await context.newPage(),expired),401);
await page.goto(origin+'/test');
stage='authorize';
await page.click('button');await page.waitForSelector('a');
const target=await page.getAttribute('a','href');
assert.equal((await context.cookies(api)).some(c=>c.name==='__Host-admin'),false);
const stranger=await browser.newPage();
const cross=await new Promise((resolve,reject)=>{
 const r=request({hostname:'127.0.0.1',port:8443,ca,servername:'manager.lumaes.test',method:'POST',path:'/begin',
 headers:{host:'manager.lumaes.test:8443',origin:'https://demo.lumaes.test:8443',cookie:'__Host-admin='+session}},
 res=>{res.resume();resolve(res.statusCode)});
 r.on('error',reject);r.end();
});
assert.equal(cross,403);
async function status(p,url){
  const response=p.waitForResponse(r=>r.url()===url);
  await p.goto(url).catch(()=>{});
  return (await response).status();
}
assert.equal(await status(stranger,target),401);
assert.equal(await status(stranger,'https://demo.lumaes.test:8443/continue'),403);
await page.click('a');await page.waitForURL(origin+'/continue');
stage='finish';
assert.equal(callbackSite,'cross-site');
assert.equal(providerSite,'cross-site');
assert.equal(new URL(page.url()).search,'');
const flowCookie=(await context.cookies(api)).find(c=>c.name==='__Host-flow');
assert(flowCookie&&flowCookie.domain==='api.lumaes.test'&&flowCookie.sameSite==='Lax'&&flowCookie.httpOnly&&flowCookie.secure);
const adminCookie=(await context.cookies(origin)).find(c=>c.name==='__Host-admin');
assert(adminCookie&&adminCookie.domain==='manager.lumaes.test'&&adminCookie.sameSite==='Strict'&&adminCookie.secure&&adminCookie.httpOnly);
assert.equal(await status(await context.newPage(),origin+'/continue?next=demo'),400);
const twins=await Promise.all([status(await context.newPage(),target),status(await context.newPage(),target)]);
assert.deepEqual(twins,[401,401]);
console.log('cross-site both directions, expiry, concurrent replay, clean return OK');
const done=page.waitForResponse(r=>r.url()===origin+'/finish');
await page.click('button');assert.equal((await done).status(),200);
assert.equal(await status(await context.newPage(),target),401);
const post=path=>page.evaluate(async path=>(await fetch(path,{method:'POST'})).status,path);
assert.equal(await post('/finish'),401);
assert.notEqual(await post('/finish?next=x'),200);
console.log('browser strict host, callback, PKCE, foreign, replay, demo, tampering OK');
const row=await db.marketConnection.findFirstOrThrow({where:binding});
grant.connectionId=row.id;grant.generation=row.generation;
market=compose(dir,grant);
const sales=await Sales.contract(db,market);
const ops=new Operations(db,market,sales,redis);
gateway=new Gateway(db,redis,market,ops);
stage='renew';
const due=()=>db.marketConnection.update({where:{id:row.id},data:{reviewAt:new Date(0)}});
await due();await Promise.all([ops.tick('renew'),ops.tick('renew')]);assert.equal(renewals,1);
const notice=id=>({id:randomUUID(),topic:'orders_v2',application_id:binding.application,user_id:binding.seller,
 resource:'/orders/'+id,sent:new Date().toISOString()});
function receive(n,tls=proxy){
 return new Promise((resolve,reject)=>{
 const r=request({hostname:'127.0.0.1',port:tls.cert?9443:8443,servername:'api.lumaes.test',ca,...tls,
   headers:{host:'api.lumaes.test:8443','content-type':'application/json'},agent:false,
   method:'POST',path:'/webhooks/mercadolibre'},res=>{res.resume();resolve(res.statusCode)});
 r.on('error',reject);r.end(JSON.stringify(n));
 });
}
stage='receiver';
assert.equal(await receive(notice(1),{}),403);
assert.equal(await receive({...notice(1),user_id:'1'}),400);
assert.equal(await receive(notice(1)),200);
const scope=sales.scope;
async function crash(phase,ticket){
 const child=fork(__filename,[],{silent:true});
 child.send({dir,grant,phase,ticket});
 const [value]=await Promise.race([once(child,'message'),once(child,'exit')]);
 assert.equal(value,'ready');
 const stopped=once(child,'exit');child.kill('SIGKILL');await stopped;
}
if(process.argv.includes('--outages')){
 stage='outages';
 const fs=require('node:fs');
 const waitFor=async name=>{
   console.log('ready',name);
   for(let i=0;i<600;i++){
     if(fs.existsSync('/tmp/'+name))return;
     await pause(200);
   }
   throw Error();
 };
 await waitFor('redis-down');
 assert.equal(await receive(notice(2)),200);
 assert.equal(await db.salesNotice.count({where:{scope,status:'PENDING'}}),2);
 await waitFor('redis-up');
 const q=sales.queue();await q.waitUntilReady();
 const tickets=await sales.dispatch(q);
 assert.equal(tickets.length,2);
 for(const t of tickets)await (await q.getJob(t.id+'-'+t.owner)).remove();
 await db.salesNotice.updateMany({where:{scope,status:'LEASED'},data:{due:new Date(0)}});
 await sales.dispatch(q);
 const worker=sales.worker();
 for(let i=0;i<100&&await db.salesEffect.count({where:{scope}})<2;i++)await pause(100);
 assert.equal(await db.salesEffect.count({where:{scope}}),2);
 await worker.close();await q.close();
 await waitFor('pg-down');
 assert.equal(await receive(notice(3)),503);
 await waitFor('pg-up');
 assert.equal(await receive(notice(3)),200);
 assert.equal(await db.salesNotice.count({where:{scope}}),3);
 console.log('outage recovery verified, no false 200');
 await browser.close();return;
}
stage='crash';
await crash('reserved');
await db.salesNotice.updateMany({where:{scope,status:'LEASED'},data:{due:new Date(0)}});
const [ticket]=await sales.reserve();
await crash('committed',ticket);
assert.equal(await sales.consume(ticket),false);
assert.equal(await db.salesEffect.count({where:{scope}}),1);
console.log('two process kills recovered');

stage='schedule';
let clock=Date.now()-101*240000;
for(let i=0;i<100;i++){
  const when=new Date(clock+i*240000);
  const won=await Promise.all([ops.schedule('sync',when),ops.schedule('sync',when)]);
  assert.equal(won.filter(Boolean).length,1);
}
console.log('100 concurrent schedule cycles',syncs);
assert.equal(await ops.schedule('reconcile'),true);
assert.equal(await ops.schedule('missed'),true);
stage='monitor';
const started=performance.now(),cpu=process.cpuUsage();
let peak=0,connections=0;
const durations=[];
const services=['renew','dispatch','consume','sync','reconcile','missed'];
for(const service of services)ops.start(service);
let sent=0;
do{
 const start=performance.now();
 const n=notice(10000+sent);
 assert.equal(await receive(n),200);assert.equal(await receive(n),200);sent++;
 durations.push(performance.now()-start);
 peak=Math.max(peak,process.memoryUsage().rss);
 const [count]=await db.$queryRawUnsafe("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database()");
 connections=Math.max(connections,count.n);
 await pause(1000);
}while(performance.now()-started<60000);
await ops.stop('dispatch');
for(let i=0;i<80;i++){
 if(await db.salesNotice.count({where:{scope,status:'DONE'}})===sent+1)break;
 await ops.tick('dispatch');await pause(100);
}
const doneCount=await db.salesNotice.count({where:{scope,status:'DONE'}});
const effects=await db.salesEffect.count({where:{scope}});
assert.equal(doneCount,sent+1);assert.equal(effects,doneCount);
const stats=await ops.report(actor);
const usage=process.cpuUsage(cpu),ms=performance.now()-started;
durations.sort((a,b)=>a-b);
console.log(JSON.stringify({ms,peakMB:peak/1048576,cpuPercent:(usage.user+usage.system)/ms/10,connections,sent,doneCount,effects,
  reads,renewals,syncs,p50:durations[Math.floor(sent*.5)],p95:durations[Math.floor(sent*.95)],max:durations.at(-1),
  cursors:stats.cursors.map(x=>x.mode),errors:Object.values(stats.services).filter(x=>!x.ok).length}));
stage='admin';
for(const p of ['/admin/integration','/admin/sales?limit=1','/admin/sales/1']){
 const r=await page.goto(origin+p);
 assert.equal(r.status(),200);assert(!/access_token|refresh_token|client_secret|code_verifier/.test(await r.text()));
}
assert.equal(await status(await browser.newPage(),origin+'/admin/sales'),401);
assert.equal(await status(await context.newPage(),origin+'/admin/sales?limit=100'),400);
await ops.shutdown();
stage='stop';
await sales.receive(notice(44444));
const [held]=await sales.reserve();
const watchers=await Promise.all([1,2].map(async()=>{
 const child=fork(__filename,[],{silent:true});
 const ready=once(child,'message');
 child.send({dir,grant,phase:'observe'});
 await ready;return child;
}));
const stopped=await Sales.contract(db,market,[],async phase=>{if(phase==='read')writeFileSync(path('epoch'),'STOP')});
assert.equal(await stopped.consume(held),false);
await Promise.all(watchers.map(async child=>{
 const ended=once(child,'exit');child.send('check');assert.equal((await ended)[0],0);
}));
console.log('two independent processes stopped');
assert.equal(await receive(notice(777)),503);
assert.equal((await compose(dir,grant).gate.stopped),true);
assert.equal(await db.salesNotice.count({where:{scope,status:'LEASED'}}),1);
grant.epoch=randomUUID();writeFileSync(path('epoch'),grant.epoch);
market=compose(dir,grant);
gateway=new Gateway(db,redis,market);
stage='uncertain';
failed=true;await due();await market.review();await market.review();
assert.equal((await db.marketConnection.findUniqueOrThrow({where:{id:row.id}})).status,'UNCERTAIN');
assert.equal(renewals,2);
await page.goto(origin+'/continue');
await db.adminSession.update({where:{digest:actor.digest},data:{revokedAt:new Date()}});
assert.equal(await post('/finish'),401);
assert.equal(await status(page,origin+'/admin/integration'),401);
console.log('authenticated admin, stop during processing, restart blocked, uncertain renewal, revoked session OK');
await browser.close();incoming.close();server.close();redis.disconnect();await db.$disconnect();
}
