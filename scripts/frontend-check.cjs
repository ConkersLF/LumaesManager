const {chromium}=require('/runner/node_modules/playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createRequire}=require('node:module');
const api=createRequire('/workspace/apps/api/package.json');
const {openDatabase}=api('@lumaes/database');
const {databaseUrl}=api('@lumaes/config');
const {frontendOnly,binding}=api('./dist/admin-sales');
const {scopeOf}=api('./dist/market/sales');
const profile=process.argv[2];
let stage='start';
async function main(){
 frontendOnly();
 const db=openDatabase(databaseUrl());
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-proxy-server','--disable-background-networking']});
 try{
 const page=await browser.newPage();
 await page.goto('http://web:3000/login');
 const run=(path,options={})=>page.evaluate(async({path,options})=>{
   const r=await fetch(path,options);
   const data=await r.json().catch(()=>null);
   return {status:r.status,data,cache:r.headers.get('cache-control'),policy:r.headers.get('referrer-policy')};
 },{path,options});
 const get=async(path,status=200,headers={})=>{
   stage=path+' expected '+status;
   const r=await run('/api/admin/'+path,{headers});
   assert.equal(r.status,status);
   assert.match(r.cache,/no-store/);assert.equal(r.policy,'no-referrer');
   assert(!/"(?:access_token|refresh_token|password|buyer|address|digest|actorId|generation|businessId|connectionId)":/i.test(JSON.stringify(r.data)));
   if(status===200){assert.equal(r.data.commercial,false);assert.equal(r.data.automationAllowed,false)}
   return r.data;
 };
 await get('sales',401);
 stage='login';
 assert.equal((await run('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:fs.readFileSync('/account','utf8')})).status,200);
 const cookie=await page.context().cookies();
 assert(cookie.some(x=>x.name==='lumaes_session'&&x.httpOnly&&x.sameSite==='Strict'));
 {
 const detail='/pedidos/contrato/9007199254740993123',monitor='/integracion/mercadolibre?vista=monitoreo';
 const http=require('node:http');
const req=(path,host='web:3000',auth=true)=>new Promise((ok,fail)=>{
 const q=http.get({hostname:'web',port:3000,path,headers:{host,...(auth?{cookie:'lumaes_session='+cookie.find(x=>x.name==='lumaes_session').value}:{})}},r=>{
 let s='';r.on('data',b=>s+=b);r.on('end',()=>ok([r.statusCode,s]))});q.on('error',fail)
});
for(const url of ['/','/pedidos',detail,monitor,'/api/admin/sales']){
 for(const [host,auth] of [['localhost:3000',true],['web:3000',false]]){
 const [code,html]=await req(url,host,auth);
 const exposed=/BAMBU-7|Resumen de contrato|Ver detalle de orden|Fuente: contract|Órdenes registradas|__Host-ui102=|lumaes_session=|access_token|refresh_token/.test(html);
 console.log('SSR',url,host,auth,code,exposed,/NEXT_REDIRECT|login/.test(html),/Ámbito no autorizado|no disponible/.test(html));
 assert(!exposed);
 assert.equal(code,url==='/api/admin/sales'?(auth?403:401):!auth?307:url===detail?403:200);
 }
}

 }
 for(const p of ['/','/pedidos','/pedidos/demo-order-ship-overdue','/productos','/laboratorio','/integracion/mercadolibre']){
   stage=p;assert.equal((await run(p)).status,200);
 }
 await get('sales',403,{'x-user-id':'other'});
 await get('sales?connection=other',400);
 await get('sales?limit=51',400);
 await get('sales?limit=1&limit=2',400);
 await get('sales/1',404);
 await get('renew',404);
 assert.equal((await run('/api/admin/sales',{method:'POST'})).status,405);
 const c=await db.marketConnection.findFirstOrThrow({where:binding});
 const scope=scopeOf({...binding,connectionId:c.id,generation:c.generation});
 const diag=await get('integration');
 assert(diag.services.every(s=>s.state==='unknown'));
 const total=await db.salesOrder.count({where:{scope}});
 const list=await get('sales');
 const stats=await get('dashboard');
 assert.equal(stats.orders,total);assert.equal(list.total,total);assert.equal(diag.summary.orders,total);
 assert.equal(total,profile==='empty'?0:54);
 if(total){
  const id='9007199254740993123';
  const first=await get('sales?limit=50');
  const second=await get('sales?offset=50');
  assert.equal(new Set([...first.rows,...second.rows].map(x=>x.external)).size,54);
  assert.deepEqual(first,await get('sales?limit=50'));
  assert.equal((await get('sales?external='+id)).total,1);
  assert.equal((await get('sales?status=paid')).total,18);
  assert.equal((await get('sales?payment=pending')).total,18);
  assert.equal((await get('sales?review=true')).total,stats.review);
  assert.equal((await get('sales?incomplete=true')).total,stats.incomplete);
  assert(stats.incomplete>0);
  assert.equal((await get('sales?to=2020-01-01T00:00:00.000Z')).total,0);
  assert.equal((await get('dashboard?from=2030-01-01T00:00:00.000Z')).orders,0);
  const {order}=await get('sales/'+id);
  assert.equal(order.external,id);assert.equal(order.lines.length,3);assert.equal(order.units,'6');
  assert.equal(order.lines[0].quantity,'2');assert.equal(order.payments[0].status.raw,'approved');
  assert.equal(new Set(order.lines.map(x=>x.variation)).size,3);
  assert.equal(order.logistics.status,'shipped');assert.equal(order.pack,'801');
  assert.equal((await get('sales/9007199254740993124')).order.pack,order.pack);
  assert.equal((await get('sales/9007199254740993125')).order.logistics,null);
  assert(diag.alerts.includes('gap'));
  if(profile==='exceptions'){
    assert(diag.alerts.includes('failed')&&diag.alerts.includes('sync_error'));
    assert(diag.summary.groups.some(g=>g.status==='PENDING'));
  }
  console.log('dashboard',JSON.stringify(stats));
  console.log('detail',JSON.stringify(order));
 }
 if(fs.existsSync('/challenge/binding')){
   const other=await db.salesOrder.findFirst({where:{scope:{not:scope},external:{notIn:(await db.salesOrder.findMany({where:{scope},select:{external:true}})).map(r=>r.external)}},select:{external:true}});
   if(other){await get('sales/'+other.external,404);console.log('Foreign scope 404 OK')}
   const path='/challenge/binding',pin=fs.readFileSync(path,'utf8');
   const gate='/challenge/gate',state=fs.readFileSync(gate,'utf8');
   try{
     fs.writeFileSync(gate,'STOP');
     await get('sales',503);
     const reduced=await get('integration');
     assert(reduced.stopped&&reduced.summary===null&&reduced.capabilities.length===0);
     fs.writeFileSync(gate,state);
     for(const wrong of ['other/'+c.generation,c.id+'/expired']){
       fs.writeFileSync(path,wrong);await get('sales',503);await get('integration',503);
     }
   }finally{fs.writeFileSync(path,pin);fs.writeFileSync(gate,state)}
   await get('integration');
 }
 stage='logout';
 assert.equal((await run('/api/auth/logout',{method:'POST'})).status,200);
 await page.context().addCookies(cookie);
 await get('sales',401);
 console.log('Chromium BFF SQL OK',profile,total);
 }finally{await db.$disconnect();await browser.close()}
}
main().catch(e=>{console.error('Check failed',stage,e.name,e.code??'',typeof e.actual==='number'?e.actual:'');process.exitCode=1});
