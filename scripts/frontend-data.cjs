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
 assert(['normal','empty','exceptions'].includes(profile));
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
   if(fs.existsSync(pin)&&fs.readFileSync(pin,'utf8').trim()===old.id+'/'+old.generation&&
     fs.readFileSync(dir+'profile','utf8')===profile&&old.expiresAt>new Date(Date.now()+120000)&&old.status==='CONNECTED'){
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
   requiredScopes:['read','offline_access'],permissions:['identity','orders','shipments','feeds']},new Controlled(replies));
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
    await sales.receive(notice(data.id,topic),topic);
    assert.equal(await sales.consume((await sales.reserve())[0]),true);
 };
 const line=(i,v=i+1)=>({item:{id:'MLM'+(101+i),variation_id:String(v),seller_sku:names[i]+'-'+v},quantity:2,unit_price:'49.99'});
 if(profile!=='empty'){
  for(let i=0;i<54;i++){
    stage='order '+i;
    const id=String(9007199254740993123n+BigInt(i)),time=new Date(Date.UTC(2026,11,1+i%12)).toISOString();
    const status=['paid','payment_required','cancelled'][i%3],multi=i%6===0;
    const amount=multi?'299.94':'99.98';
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
 stage='verify';
 assert.equal(await db.salesOrder.count({where:{scope:sales.scope}}),profile==='empty'?0:54);
 await db.adminSession.update({where:{digest:actor.digest},data:{revokedAt:new Date()}});
 fs.writeFileSync(dir+'profile',profile);
 fs.writeFileSync(pin,connectionId+'/'+generation);
 console.log('Testing snapshot ready',profile);
 }finally{
 await redis.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end",1,'frontend:seed',lock);
 redis.disconnect();await db.$disconnect();
 }
}
main().catch(e=>{console.error('Fixture blocked',stage,e.name,e.code??'');process.exit(1)});