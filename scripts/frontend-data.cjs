// Run only in the dedicated Compose job. Persist no provider secrets outside Market.
const {randomBytes,randomUUID,createHash}=require('node:crypto');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const api=createRequire('/workspace/apps/api/package.json');
const {frontendOnly,binding:b}=api('./dist/admin-sales');
const {databaseUrl,readConfig}=api('@lumaes/config');
const {openDatabase}=api('@lumaes/database');
const {hashPassword,ownerRole}=api('@lumaes/database/dist/admin');
const {Controlled}=api('./dist/market/client');
const {Market}=api('./dist/market/connection');
const {Sales}=api('./dist/market/sales');
const profile=process.argv[2];
let stage='guard';
async function main(){
 frontendOnly();
 assert(profile==='f12'&&process.env.F126==='private'||['normal','empty','exceptions'].includes(profile));
 assert.equal(fs.readFileSync('/frontend/gate','utf8').trim(),'SNAPSHOT');
 const dir='/output/', file=dir+'admin.private.json', pin=dir+'state/binding';
 const db=openDatabase(databaseUrl()),redis=new (api('ioredis').Redis)(readConfig().redis);
 const lock=randomUUID();
 if(!await redis.set('frontend:seed',lock,'EX',300,'NX'))throw Error();
 try{
 stage='account';
 if(!fs.existsSync(file)){
   fs.writeFileSync(file,JSON.stringify({login:'design-'+randomUUID(),password:randomUUID()}),{flag:'wx',mode:0o600});
 }
 const {login,password}=JSON.parse(fs.readFileSync(file,'utf8'));
 const role=await db.role.upsert({where:{code:ownerRole},create:{code:ownerRole},update:{}});
 const user=await db.user.upsert({where:{login},update:{},create:{businessId:b.businessId,login,active:true,
   passwordHash:await hashPassword(password),roles:{create:{roleId:role.id}}}});
 assert.equal(user.businessId,b.businessId);
 const old=await db.marketConnection.findFirst({where:b});
 if(old){
   assert.equal(old.actorId,user.id);
   if(!(profile==='f12'&&process.env.F12_RESTORE==='explicit')&&fs.existsSync(pin)&&fs.readFileSync(pin,'utf8').trim()===old.id+'/'+old.generation&&
     fs.existsSync(dir+'f115')&&fs.readFileSync(dir+'f115','utf8')===old.generation&&fs.readFileSync(dir+'profile','utf8')===profile&&old.expiresAt>new Date(Date.now()+120000)&&old.status==='CONNECTED'){
      await seedApiUsageAudit(db,old.id,profile);
      console.log('Existing generation reused',profile);return;
   }
 }
 stage='session';
 const response=await fetch('http://web:3000/api/auth/login',{method:'POST',redirect:'error',
   headers:{origin:'http://web:3000','content-type':'application/json'},body:JSON.stringify({login,password})});
 assert.equal(response.status,200);
 const cookie=response.headers.get('set-cookie').split(';')[0];
 const actor={userId:user.id,digest:createHash('sha256').update(cookie.split('=')[1]).digest('hex')};
 const ok=x=>({status:200,body:JSON.stringify(x)});
 const replies=[ok({user_id:b.seller,token_type:'Bearer',expires_in:604800,scope:'offline_access read',
   access_token:randomUUID(),refresh_token:randomUUID()}),ok({id:b.seller,site_id:b.site})];
 const market=new Market(db,b,{clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
   requiredScopes:['read','offline_access'],permissions:['identity','orders','shipments','feeds','messages']},new Controlled(replies));
 stage='fixture';
 const start=await market.begin(actor,redis);
 await market.complete(actor,redis,new URLSearchParams({state:start.get('state'),code:randomUUID()}));
 const names=['BAMBU','ALUMINIO','DESTAPADOR','USB','POSAVASOS','TERMO'];
 const rules=[0,1,2,3,3].map(i=>({item:'MLM'+(101+i),variation:String(i+1),ref:'design'+i,kind:i===2?'standard':'engraving'}));
 const sales=await Sales.contract(db,market,rules);
 const {connectionId,generation}=await market.salesContext(actor);
 const notice=(id,topic='orders_v2')=>({id:randomUUID(),resource:(topic==='shipments'?'/shipments/':'/orders/')+id,
    application_id:b.application,user_id:b.seller,topic,sent:new Date().toISOString()});
 const submit=async(data,topic='orders_v2')=>{
    replies.push(ok(data));
    const key=await sales.receive(notice(data.id,topic),topic);
    assert.equal(await sales.consume((await sales.reserve())[0]),true);
    return key;
 };
 const line=(i,v=i+1)=>({item:{id:'MLM'+(101+i),variation_id:String(v),seller_sku:names[i]+'-'+v},quantity:2,unit_price:'49.99'});
 const samples=[],modes=['confirmed','lost','reject','requested','review','blocked','draft'];
 const base=BigInt('0x'+generation.replaceAll('-','').slice(0,15))+10000000000000000000n;
 if(profile==='f12'){await require('./f12-data.cjs')({api,db,market,actor,submit,replies,b,ok})}else if(profile!=='empty'){
  for(let i=0;i<54;i++){
    stage='order '+i;
    const mode=i>=12&&i%6===0?modes[i/6-2]:undefined;
    const id=String((mode?base:9007199254740993123n)+BigInt(i)),time=mode?new Date(Date.now()-60000).toISOString():new Date(Date.UTC(2026,11,1+i%12)).toISOString();
    const status=['paid','payment_required','cancelled'][i%3],multi=i%6===0;
    const amount=multi?'299.94':'99.98';
    if(mode){
      const data={id,seller:{id:b.seller},status,date_created:time,last_updated:time,pack_id:'8'+id,
        order_items:[line(0)],currency_id:'MXN',total_amount:'99.98',paid_amount:'99.98',
        payments:[{id:String(701+i),status:'approved',transaction_amount:'99.98',currency_id:'MXN',date_approved:time}]};
      samples.push({mode,data,notice:await submit(data)});
      continue;
    }
    await submit({id,seller:{id:b.seller},status,date_created:time,last_updated:time,
      ...(i<2?{pack_id:'801',shipping:{id:'91'}}:{}),currency_id:'MXN',total_amount:i===5?undefined:amount,
      ...(status==='cancelled'?{cancel_detail:{group:'buyer',code:'test'}}:{}),
      order_items:multi?[line(0),line(0,7),line(1)]:[line(i%6)],
      payments:[{id:String(701+i),status:['approved','pending','cancelled'][i%3],transaction_amount:amount}]});
  }
  stage='shipment';
  await submit({id:'91',sender:{id:b.seller},status:'shipped',last_updated:'2026-12-12T00:00:00Z',logistic:{mode:'me2'}},'shipments');
  stage='cursor';
  const to=new Date(),from=new Date(+to-86400000);
  replies.push(ok({results:[],paging:{offset:0,limit:10,total:0}}));
  await sales.page('initial',from,to);
  replies.push(ok({messages:[],paging:{offset:0,limit:10,total:0}}));
  await sales.page('missed',new Date(+to-172800001),to);
  if(profile==='exceptions'){
    stage='exceptions';
    replies.push(ok({}));
    await assert.rejects(sales.page('incremental',from,to));
    const failed=await sales.receive(notice('7001'));
    await db.salesNotice.update({where:{id:failed,scope:sales.scope},data:{status:'FAILED',error:'incomplete',finished:new Date()}});
    await sales.receive(notice('7002'));
  }
 }
 stage='samples';if(profile!=='f12')await automationSamples(db,market,actor,replies,samples,profile);
 stage='api-usage';await seedApiUsageAudit(db,connectionId,profile);
 stage='verify';
 assert.equal(await db.salesOrder.count({where:{scope:sales.scope}}),profile==='empty'?0:profile==='f12'?60:54);
 await db.adminSession.update({where:{digest:actor.digest},data:{revokedAt:new Date()}});
 fs.writeFileSync(dir+'f115',generation);
 fs.writeFileSync(dir+'profile',profile);
 fs.writeFileSync(pin,connectionId+'/'+generation);
 console.log('Testing snapshot ready',profile);
 }finally{
 await redis.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end",1,'frontend:seed',lock);
 redis.disconnect();await db.$disconnect();
 }
}
main().catch(e=>{console.error('Fixture blocked',stage,e.name,e.code??'');process.exit(1)});
// Only invoked by the explicit frontend fixture job. No consumer is registered.
async function automationSamples(db,market,actor,replies,samples,profile){
 const {catalog}=api('./dist/market/catalog');
 const {PrivateFlow}=api('./dist/market/private-flow');
 const {Interlock}=api('./dist/market/network');
 const {provider}=api('./dist/market/fixture-provider');
 const context=await market.salesContext(actor),scope=api('./dist/market/sales').scopeOf(context);
 const run=data=>catalog(db,context,actor.digest,data);
 if(profile==='empty')return;
 await run({op:'install'});
 const items=await run({op:'list'});
 const usb=items.products.find(p=>p.item==='MLM104'&&p.variation==='4');
 await run({op:'revise',product:usb.id,request:randomUUID(),expected:1,reason:'Ejemplo USB',kind:'engraving',design:'text',active:true,additional:true});
 let expected=0;
 const change=async(op,data)=>{
   const result=await run({op,expected,reason:'Ejemplo local',...data});
   expected=result.head;
   return result.id;
 };
 for(const name of ['Nombres','Texto','Diseño','Múltiples unidades','Grabado general']){
   const data={name,body:name+'. Para {productos}, comparte los datos de cada pieza.',ceiling:320};
   let id=await change('templateCreate',data);
   if(name==='Nombres'){
     id=await change('templateActivate',{id});
     await change('templateDeactivate',{id});
   }
   if(name==='Grabado general'){
     id=await change('templateRevise',{...data,id,body:api('./dist/market/decision-engine').templateBody});
     await change('templateActivate',{id});
   }
 }
 const fake=await provider(),epoch=randomUUID(),file=fake.dir+'/epoch';
 fs.writeFileSync(file,epoch);
 const gate=new Interlock({binding:b,connectionId:context.connectionId,generation:context.generation,
   mode:'simulation',approved:true,epoch,permissions:['orders','messages'],allow:['orders','messages','dispatch','consume','receive']},file);
 const push=data=>replies.push({status:200,body:JSON.stringify(data)});
 const source=async pack=>{
   const {data,mode}=samples.find(s=>s.data.pack_id===pack);
   const created=new Date(Date.parse(data.date_created)+1000).toISOString();
   const meaning=mode==='requested'?'requested':mode==='review'?'unclear':'unrelated';
   push(data);
   push({paging:{offset:0,limit:10,total:1},conversation_status:{status:'active',path:'/packs/'+pack+'/sellers/'+b.seller+'/conversations/agent'},
    messages:[{id:'m1',from:{user_id:b.seller},to:{user_id:'45'},message_date:{created}}]});
   const coverage=mode==='requested'?(await db.salesLine.findMany({where:{active:true,order:{scope,pack}},include:{order:true}}))
     .map(l=>({line:l.id,quantity:l.quantity.toFixed(),revision:l.order.revision})):[];
   return {scope,pack,seller:b.seller,members:[data.id],conversation:'fixture-chat-'+pack,recipient:'fixture-agent',
     observed:Date.now(),history:true,complete:true,verified:true,allowed:mode!=='blocked',available:1,limit:320,uncertain:false,
     messages:[{id:'m1',outbound:true,created,meaning,verified:true}],coverage};
 };
 const flow=new PrivateFlow(db,market,context,actor.digest,gate,
   {start:Date.now()-300000,age:3600000,ttl:240000,grant:'fixture_engraving'},source,fake.channel);
 const queue=flow.queue();
 try{
   for(const {notice,mode} of samples){
     stage='automation '+mode;
     const result=await flow.prepare(notice);
     if(['confirmed','lost','reject'].includes(mode)){
       assert.equal(result.state,'PREPARED');
       fake.control.mode=mode;
       const [ticket]=await flow.dispatch(queue);
       await (await queue.getJob(ticket.ticket)).remove();
       await flow.consume(ticket);
       const intent=await db.sendIntent.findUniqueOrThrow({where:{id:ticket.id}});
       assert.equal(intent.state,({confirmed:'CONFIRMED',lost:'UNCERTAIN',reject:'REJECTED'})[mode]);
     }else assert.equal(result.state,({requested:'ALREADY_REQUESTED',review:'MANUAL_REVIEW',blocked:'BLOCKED',draft:'PREPARED'})[mode]);
   }
   for(const offset of [4,5,9]){
     const request=randomUUID();
     await run({op:'evaluate',orders:[String(9007199254740993123n+BigInt(offset))],request});
     await run({op:'decide',request});
   }
  }finally{await queue.close();fake.server.close()}
}

async function seedApiUsageAudit(db,connectionId,profile){
  if(profile==='empty')return;
  const exists=(await db.$queryRaw`SELECT to_regclass('public."ApiUsageAudit"') IS NOT NULL AS ok`)[0]?.ok;
  if(!exists)return;
  const {buildSyntheticApiUsageFixtures}=api('./dist/api-usage-fixtures');
  const rows=buildSyntheticApiUsageFixtures({installationId:connectionId,businessId:b.businessId});
  for(const row of rows){
    await db.$executeRaw`
      INSERT INTO public."ApiUsageAudit"(
        installation_id,business_id,environment,synthetic,fixture_key,integration_mode,
        at,operation,method,normalized_path,duration_ms,http_status,block_reason,local_outcome,component,correlation_id,attempt
      ) VALUES (
        ${row.installationId}::uuid,${row.businessId}::uuid,${row.environment},${row.synthetic},${row.fixtureKey},${row.integrationMode},
        ${row.at},${row.operation},${row.method},${row.normalizedPath},${row.durationMs},${row.httpStatus},${row.blockReason},${row.localOutcome},${row.component},${row.correlationId},${row.attempt}
      ) ON CONFLICT (fixture_key) DO NOTHING
    `;
  }
}
