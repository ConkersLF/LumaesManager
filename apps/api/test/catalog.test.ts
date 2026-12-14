import {afterAll,beforeAll,expect,it} from 'vitest';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {Redis} from 'ioredis';
import {databaseUrl,readConfig,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated,origin} from '../../../tests/integration/admin-fixture';
import {ownerBusiness} from '@lumaes/database/dist/admin';
import {Controlled,type Binding} from '../src/market/client';
import {Market} from '../src/market/connection';
import {scopeOf} from '../src/market/sales';
import {catalog} from '../src/market/catalog';
import {classifyCatalog,summarize} from '../src/market/catalog-engine';

requireTesting();
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const b:Binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88111009',seller:'9022334455667788991'};
let context:Parameters<typeof catalog>[1],scope:string,digest:string,cookie:string,actor:string;
const run=(input:unknown)=>catalog(db,context,digest,input);
const preview=(item:string,variation:string|null,quantity:string|null='1',sku:string|null=null)=>run({op:'preview',item,variation,quantity,sku});
const evaluate=(orders:string[],request:string=randomUUID())=>run({op:'evaluate',orders,request});
const product=async(item:string,variation:string)=>(await db.catalogProduct.findFirstOrThrow({where:{scope,item,variation}})).id;
const edit=(product:string,expected:number)=>({op:'revise',request:randomUUID(),product,expected,reason:'Ensayo local',
  active:true,kind:'engraving',design:'text',additional:true});
const post=(auth:string,source:string)=>fetch(origin+'/api/admin/catalog',{method:'POST',
  headers:{cookie:auth,origin:source,'content-type':'application/json'},body:JSON.stringify({op:'install'})});

async function connect(b:Binding){
  const who={userId:actor,digest};
  const market=new Market(db,b,{clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
    requiredScopes:['read','offline_access'],permissions:['identity','orders']},
    new Controlled([{user_id:b.seller,token_type:'Bearer',expires_in:1700,scope:'offline_access read',
      access_token:randomUUID(),refresh_token:randomUUID()},{id:b.seller,site_id:'MLM'}].map(body=>({status:200,body:JSON.stringify(body)}))));
  const params=await market.begin(who,redis);
  await market.complete(who,redis,new URLSearchParams({state:params.get('state')!,code:randomUUID()}));
  return market.salesContext(who);
}

beforeAll(async()=>{
  const a=await authenticated();
  cookie=a.cookie;actor=a.user.id;digest=createHash('sha256').update(cookie.split('=')[1]).digest('hex');
  context=await connect(b);
  scope=scopeOf(context);
  await run({op:'install'});
  async function order(external:string,lines:number[][],status='paid'){
    await db.salesOrder.create({data:{scope,external,status,id:randomUUID(),pack:'900719925474099312345',observed:new Date(),
      synced:new Date(),cancellation:{},payments:[],quality:'valid',reasons:[],reconcile:false,revision:randomUUID(),
      automationAllowed:false,lines:{create:lines.map(([item,variation,quantity])=>({item:'MLM'+item,variation:String(variation),
        quantity:String(quantity),identity:randomUUID(),id:randomUUID(),classification:'unknown',quality:'valid',active:true}))}}});
  }
  await order('1',[[101,1,20]]);
  await order('2',[[101,1,20],[103,3,10],[104,4,5]]);
  await order('3',[[101,1,2],[101,7,3]]);
  await order('4',[[109,9,5]]);
  await order('5',[[101,1,2]],'cancelled');
  await order('6',[[101,1,3],[105,5,6],[106,6,2]]);
});
afterAll(async()=>{redis.disconnect();await db.$disconnect()});

it('A veinte piezas',async()=>expect(await evaluate(['1'])).toMatchObject({automationAllowed:false,summary:{lineCount:1,units:'20',engraving:'20'}}));
it('B treinta y cinco',async()=>expect(await evaluate(['2'])).toMatchObject({summary:{units:'35',engraving:'30',standard:'5'}}));
it('C variantes mixtas',async()=>expect(await evaluate(['3'])).toMatchObject({summary:{engraving:'2',standard:'3'}}));
it('D sin regla',async()=>expect(await preview('MLM105','5')).toMatchObject({line:{classification:'unknown',review:true}}));
it('E conflicto',async()=>expect(await preview('MLM106','6')).toMatchObject({line:{classification:'ambiguous',reason:'conflict',review:true}}));
it('F específica sobre general',async()=>{
  expect(await preview('MLM101','1')).toMatchObject({line:{reason:'variant',classification:'engraving'}});
  expect(await preview('MLM101','7')).toMatchObject({line:{reason:'publication',classification:'standard'}});
});
it('G SKU repetido no traslada regla',async()=>{
  expect(await preview('MLM109','9','1','BAMBU-1')).toMatchObject({line:{classification:'standard'}});
  const other=await db.catalogProduct.findMany({where:{scope}});
  expect(classifyCatalog('other',{item:'MLM101',variation:'1',sku:'BAMBU-1',quantity:'1'},other,[],new Date()).classification).toBe('unknown');
});
it('H conserva historia y reevalúa sólo por petición',async()=>{
  const request=randomUUID(),before=await evaluate(['4'],request);
  expect(before).toMatchObject({lines:[{classification:'standard',version:1}]});
  const id=await product('MLM109','9'),change=edit(id,1);
  const next=await run(change);
  expect(await run(change)).toEqual(next);
  expect(await evaluate(['4'],request)).toEqual(before);
  expect(await run({op:'history',request})).toEqual(before);
  expect(await evaluate(['4'])).toMatchObject({lines:[{classification:'engraving',version:2}]});
  expect(await db.catalogRule.count({where:{product:id,actor}})).toBe(2);
  expect(await db.salesLine.count({where:{order:{scope,external:'4'},classification:'unknown'}})).toBe(1);
});
it('I cancelada',async()=>expect(await evaluate(['5'])).toMatchObject({automationAllowed:false,orders:[{status:'cancelled'}],summary:{engraving:'2'}}));
it('J mixta con revisión',async()=>expect(await evaluate(['6'])).toMatchObject({review:true,summary:{engraving:'3',unknown:'6',ambiguous:'2'}}));
it('paquete y concurrencia idempotente',async()=>{
  const request=randomUUID();
  const [a,b]=await Promise.all([evaluate(['1','2'],request),evaluate(['2','1'],request)]);
  expect(a).toEqual(b);expect(a).toMatchObject({orderCount:2,summary:{units:'55',lineCount:4}});
  expect(await db.catalogEvaluation.count({where:{scope,request}})).toBe(1);
  await expect(evaluate(['3'],request)).rejects.toMatchObject({status:409});
});
it.each([['MLM101',null,'missing_variant'],['MLM101','99','unknown_variant'],['MLM107','7','inactive'],
  ['MLM900719925474099312345','900719925474099312345','unconfigured']])('identidad %s %s',async(item,variation,reason)=>{
  expect(await preview(item!,variation)).toMatchObject({line:{classification:'unknown',reason}});
});
it('cantidad incompleta',async()=>{
  expect(await preview('MLM101','1',null)).toMatchObject({line:{classification:'unknown',review:true}});
  expect(summarize([classifyCatalog(scope,{item:'',quantity:null,sku:null,variation:null},[],[],new Date())])).toMatchObject({missingQuantity:1,units:null});
});
it('SKU contradictorio',async()=>expect(await preview('MLM101','1','1','USB-4')).toMatchObject({line:{classification:'ambiguous'}}));
it('precisión superior a Number',async()=>expect(await preview('MLM101','1','999999999999999999999999999999')).toMatchObject({line:{quantity:'999999999999999999999999999999'}}));
it.each([{businessId:randomUUID()},{seller:'98765'},{application:'2345'},{generation:randomUUID()},{environment:'production'}])('rechaza ámbito %o',async patch=>{
  await expect(catalog(db,{...context,...patch} as typeof context,digest,{op:'list'})).rejects.toThrow();
});
it('no admite conversión ni lectura de otra venta',async()=>{
  await expect(db.catalogProduct.updateMany({where:{scope},data:{kind:'commercial'}})).rejects.toThrow();
  await expect(evaluate(['999'])).rejects.toMatchObject({status:404});
  await expect(run({op:'install',seller:'123'})).rejects.toMatchObject({status:400});
});
it('duplicación y edición concurrente',async()=>{
  const id=await product('MLM105','5');
  const results=await Promise.allSettled([run(edit(id,0)),run(edit(id,0))]);
  expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);
  await expect(run(edit(id,0))).rejects.toMatchObject({status:409});
  const [result]=await Promise.all([evaluate(['6']),run({...edit(id,1),active:false})]);
  const stored=await db.catalogRule.findMany({where:{product:id}});
  expect(stored).toHaveLength(2);
  expect(JSON.stringify(result)).toContain(stored.find(r=>r.version===1)!.id);
  expect(await preview('MLM105','5')).toMatchObject({line:{reason:'inactive'}});
});
it('inventario, versiones, conflictos e instalación única',async()=>{
  expect(await run({op:'install'})).toMatchObject({installed:false});
  expect(await run({op:'list'})).toMatchObject({automationAllowed:false,conflicts:[await product('MLM106','6')]});
  expect(await db.catalogProduct.count({where:{scope}})).toEqual(19);
});
it('BFF sin sesión y origen ajeno',async()=>{
  expect((await post('',origin)).status).toBe(401);
  expect((await post(cookie,'http://other.test')).status).toBe(403);
});
it('dos vendedores y la misma referencia en PostgreSQL',async()=>{
  const other=await connect({...b,seller:'9022334455667788992'});
  await catalog(db,other,digest,{op:'install'});
  const id=await product('MLM101','1');
  await expect(catalog(db,other,digest,edit(id,1))).rejects.toMatchObject({status:404});
  const alt=await db.catalogProduct.findFirstOrThrow({where:{scope:scopeOf(other),item:'MLM101',variation:'1'}});
  expect(alt.sku).toEqual('BAMBU-1');
  await catalog(db,other,digest,{...edit(alt.id,1),kind:'standard',design:null,additional:false});
  expect(await catalog(db,other,digest,{op:'preview',item:'MLM101',variation:'1',sku:alt.sku,quantity:'1'}))
    .toMatchObject({line:{classification:'standard'}});
  expect(await preview('MLM101','1','1',alt.sku)).toMatchObject({line:{classification:'engraving'}});
  await expect(catalog(db,other,digest,{op:'evaluate',orders:['1'],request:randomUUID()})).rejects.toMatchObject({status:404});
});
it('permiso expreso de base para variantes nuevas',async()=>{
  const id=await product('MLM102','');
  await run({...edit(id,0),unknownVariants:true});
  expect(await preview('MLM102','9876543210123456789')).toMatchObject({line:{reason:'publication',classification:'engraving'}});
  expect(await preview('MLM102',null)).toMatchObject({line:{reason:'missing_variant'}});
});
it('revocación',async()=>{
  await db.adminSession.update({where:{digest},data:{revokedAt:new Date()}});
  await expect(run({op:'list'})).rejects.toMatchObject({status:401});
  expect((await post(cookie,origin)).status).toBe(401);
});
