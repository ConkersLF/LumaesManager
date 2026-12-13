import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {Redis} from 'ioredis';
import {databaseUrl,readConfig,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated} from '../../../tests/integration/admin-fixture';
import {ownerBusiness} from '@lumaes/database/dist/admin';
import {Controlled,decode,request,select,type Query,type Binding,type Reply} from '../src/market/client';
import {Market,reviewDue,type Policy} from '../src/market/connection';
import {conversation,missed,order,shipment} from '../src/market/schemas';

requireTesting();
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const b:Binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88000003',seller:'9022334455667788991'};
const policy:Policy={clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
  requiredScopes:['read','offline_access'],permissions:['identity','orders','items','shipments','messages','feeds']};
const page={limit:5,offset:0};
const paging={...page,total:1};
const sale={id:'700000000000000003',seller:{id:b.seller},status:'paid',pack_id:'80',shipping:{id:91},currency_id:'MXN',
  date_created:'2026-12-01T11:15:00.000-06:00',total_amount:'999999999999999.97',
  order_items:[{quantity:2,item:{id:'MLM99',variation_id:22,seller_sku:'PEN-X'},unit_price:'35.20'},
    {quantity:1,item:{id:'MLM78',variation_id:null}}],
  payments:[{id:701,status:'approved',collector:{id:b.seller},transaction_amount:'70.40'}]};
const parcel={id:91,sender:{id:b.seller},status:'shipped',substatus:null,logistic:{type:'fulfillment',mode:'me2'}};
const chat={paging,conversation_status:{status:'active',path:'/packs/80/sellers/'+b.seller+'/conversations/agent'},
  messages:[{id:'a30',from:{user_id:b.seller},to:{user_id:45},text:'omit-private'}]};
const notice={application_id:b.application,user_id:b.seller,topic:'orders_v2',resource:'/orders/88'};
const me={id:b.seller,site_id:'MLM',email:'omit-private'};
const grant=()=>({user_id:b.seller,token_type:'Bearer',expires_in:1700,scope:'offline_access read',
  access_token:randomUUID(),refresh_token:randomUUID()});
const ok=(data:unknown):Reply=>({status:200,body:JSON.stringify(data)});
const error=(status:number)=>({status,body:'{}'});
const identity={op:'identity'} as const;
const run=(q:Query,t:Controlled,options={})=>request(b,q,randomUUID(),t,options);
const data=(x:unknown)=>decode(JSON.stringify(x));
let actor:{userId:string;digest:string};
beforeAll(async()=>{
  const a=await authenticated();
  actor={userId:a.user.id,digest:createHash('sha256').update(a.cookie.split('=')[1]).digest('hex')};
});
afterAll(async()=>{redis.disconnect();await db.$disconnect()});
const callback=(state:string)=>new URLSearchParams({state,code:randomUUID()});
async function link(replies:Reply[]=[],p=policy){
  const tokens=grant(),t=new Controlled([ok(tokens),ok(me),...replies]);
  const m=new Market(db,b,p,t);
  const params=await m.begin(actor,redis);
  expect(params.get('code_challenge_method')).toBe('S256');
  expect(params.has('code_verifier')).toBe(false);
  const q=callback(params.get('state')!);
  const id=await m.complete(actor,redis,q);
  const get=()=>db.marketConnection.findUniqueOrThrow({where:{id}});
  const due=()=>db.marketConnection.update({where:{id},data:{reviewAt:new Date(0)}});
  return {m,t,id,q,tokens,get,due};
}

it('no red, rutas y encabezados oficiales por operación',async()=>{
  const spy=vi.spyOn(globalThis,'fetch').mockRejectedValue(Error());
  try{
    const t=new Controlled(Array.from({length:7},()=>ok({})));
    await run(identity,t);await run({op:'order',id:sale.id},t);await run({op:'search',page},t);
    await run({op:'item',id:'MLM99'},t);await run({op:'shipment',id:'91'},t);
    await run({op:'shipmentOrders',id:'91'},t);await run({op:'conversation',pack:'80',page},t);
    expect(t.seen.every(x=>x.method==='GET'&&x.bearer&&x.redirect==='error'&&x.url.startsWith('https://api.mercadolibre.com/')&&!x.url.includes('access_token'))).toBe(true);
    expect(t.seen.map(x=>new URL(x.url).pathname)).toEqual(['/users/me','/orders/'+sale.id,'/orders/search','/items/MLM99',
      '/shipments/91','/shipments/91/orders','/messages/packs/80/sellers/'+b.seller]);
    expect(new URL(t.seen[2].url).searchParams.get('seller')).toBe(b.seller);
    expect(t.seen[4].headers['x-format-new']).toBe('true');
    expect(t.seen[5].headers['X-New-Domain']).toBe('true');
    for(const [key,value] of Object.entries({tag:'post_sale',mark_as_read:'false',limit:'5',offset:'0'}))
      expect(new URL(t.seen[6].url).searchParams.get(key)).toBe(value);
    expect(spy).not.toHaveBeenCalled();
  }finally{spy.mockRestore()}
});
it.each(['../orders/1','https://example.invalid','1?x=2','%2e','//external','1/2','-1','1#f','1 '+String(2)])(
  'rechaza ID manipulado %#',async value=>{
    const t=new Controlled([]);
    await expect(run({op:'order',id:value},t)).rejects.toThrow('invalid');
    expect(t.seen).toHaveLength(0);
  });
it.each([{limit:0,offset:0},{limit:11,offset:0},{limit:2,offset:-1},{limit:3,offset:1.5}])('página inválida %#',async p=>{
  await expect(run({op:'search',page:p},new Controlled([]))).rejects.toThrow('invalid');
});
it.each(['write','delete','sendMessage','update','http://example.invalid'])('operación prohibida %#',async op=>{
  await expect(run({op} as Query,new Controlled([]))).rejects.toThrow('blocked');
});
it('impide inyectar transporte de red o plan ajeno',async()=>{
  expect(()=>select({send:fetch} as never)).toThrow('blocked');
  await expect(new Controlled([]).send({url:'http://example.invalid'} as never,new AbortController().signal)).rejects.toThrow('blocked');
});
it.each(['production','real','monitor','automation'])('sin activación por modo %s',async mode=>{
  vi.stubEnv('ML_MODE',mode);
  try{expect(()=>new Controlled([])).toThrow()}finally{vi.unstubAllEnvs()}
});
it.each([[400,'invalid'],[401,'unauthorized'],[403,'permissions'],[404,'missing'],[429,'quota'],[500,'unavailable'],
  [502,'unavailable'],[301,'redirect'],[307,'redirect']] as const)('HTTP %i',async(status,category)=>{
  const t=new Controlled([{...error(status),retryAfter:'600'}]);
  await expect(run(identity,t)).rejects.toThrow(category);expect(t.seen).toHaveLength(1);
});
it('reintento limitado, correlación y Retry-After',async()=>{
  const t=new Controlled([error(500),{...error(429),retryAfter:'0'},ok(me)]);
  await run(identity,t);expect(t.metrics).toHaveLength(3);
  expect(new Set(t.metrics.map(x=>x.correlation)).size).toBe(1);
});
it('timeout y cancelación',async()=>{
  await expect(run(identity,new Controlled([{...ok(me),delay:100}]),{timeout:5})).rejects.toThrow('timeout');
  await expect(run(identity,new Controlled([]),{signal:AbortSignal.abort()})).rejects.toThrow('cancelled');
});
it('JSON, contenido y límites',async()=>{
  await expect(run(identity,new Controlled([ok(me)]),{maxBytes:2})).rejects.toThrow('oversize');
  await expect(run(identity,new Controlled([{...ok(me),type:'text/html'}]))).rejects.toThrow('invalid');
  await expect(run(identity,new Controlled([{status:200,body:'{'}]))).rejects.toThrow('invalid');
});
it('preserva lexemas numéricos originales',()=>{
  const raw=JSON.stringify(sale).replace('"'+sale.id+'"',sale.id).replace('"999999999999999.97"','999999999999999.9700');
  const value=order(decode(raw),b);
  expect(value.id).toBe(sale.id);expect(value.total).toBe('999999999999999.9700');
  expect(value.lines.map(l=>l.quantity)).toEqual(['2','1']);
  expect(value.created).toBe(sale.date_created);
});
it('campos adicionales, incompletos, fechas y estados nuevos',()=>{
  expect(order(data({...sale,extra:2,status:'novel'}),b).quality).toBe('unknown');
  expect(order(data({...sale,payments:null}),b).quality).toBe('incomplete');
  expect(order(data(sale),b).automationAllowed).toBe(false);
  expect(()=>order(data({...sale,date_created:'2026-01-01'}),b)).toThrow();
  expect(()=>order({},b)).toThrow('incomplete');
});
it('valida titularidad de orden, sitio, pago, envío y conversación',()=>{
  expect(()=>order(data({...sale,seller:{id:'12'}}),b)).toThrow('identity');
  expect(()=>order(data({...sale,site_id:'MLB'}),b)).toThrow('identity');
  expect(()=>order(data({...sale,payments:[{id:8,order_id:8}]}),b)).toThrow('identity');
  expect(()=>shipment(data({...parcel,sender_id:4}),b,'91')).toThrow('identity');
  expect(()=>conversation(data(chat),b,'91')).toThrow('identity');
  expect(()=>missed(data({messages:[{...notice,user_id:8}]}),b,'orders_v2')).toThrow('identity');
  expect(()=>missed(data({messages:[{...notice,resource:'//external'}]}),b,'orders_v2')).toThrow('invalid');
});
it('inicio, canje, identidad, consumo único, cifrado y métricas mínimas',async()=>{
  const {m,t,q,get,tokens}=await link();
  expect(t.seen[0].fields.sort()).toEqual(['client_id','client_secret','code','code_verifier','grant_type','redirect_uri']);
  expect(t.seen[0].method).toBe('POST');expect(t.seen[1].url.endsWith('/users/me')).toBe(true);
  await expect(m.complete(actor,redis,q)).rejects.toThrow('stale');
  const stored=await get();
  expect(stored.access?.startsWith('m1.')&&stored.refresh?.startsWith('m1.')).toBe(true);
  expect(+stored.expiresAt- +stored.authorizedAt).toBe(1700000);
  const output=JSON.stringify([stored,t.metrics,t.seen,await db.marketAudit.findMany()]);
  expect([tokens.access_token,tokens.refresh_token,policy.clientSecret,q.get('code')!,q.get('state')!,actor.digest].some(x=>output.includes(x))).toBe(false);
});
it('consultas tipadas sin PII ni envío',async()=>{
  const {m,t}=await link([ok(me),ok(sale),ok({paging,results:[sale]}),
    ok({id:'MLM99',seller_id:b.seller,site_id:'MLM',status:'active',variations:[{id:22,attributes:[{id:'SELLER_SKU',value_name:'PEN-X'}]}]}),
    ok(parcel),ok([{order_id:sale.id,pack_id:80,item_id:'MLM99'}]),ok(sale),ok(chat),ok({messages:[notice]}),
    ok({messages:[],paging})]);
  expect(await m.identity()).toEqual({id:b.seller,site:'MLM'});
  expect((await m.payments(sale.id))?.[0].amount).toBe('70.40');
  expect((await m.search(page)).results.length).toBe(1);
  expect((await m.item('MLM99')).variations?.[0].sku).toBe('PEN-X');
  expect((await m.shipmentOrders('91'))[0].order).toBe(sale.id);
  const messages=await m.conversation('80',page);
  expect(messages.canSend).toBe(false);
  expect(JSON.stringify(messages)).not.toContain('omit-private');
  expect((await m.missed('orders_v2',page)).possibleGap).toBe(true);
  await m.missed('items',page);
  expect(t.seen.at(-1)?.url).toContain('site_id=MLM');
  expect(t.seen.slice(1).every(x=>x.method==='GET')).toBe(true);
});
it('política contra ambientes, negocios y fixtures',async()=>{
  const t=new Controlled([]);
  for(const x of [{site:'MLA'},{kind:'fixture'},{kind:'commercial'},{environment:'production'},{provider:'oauthfake'}])
    expect(()=>new Market(db,{...b,...x} as Binding,policy,t)).toThrow('blocked');
  const outside=new Market(db,{...b,businessId:randomUUID()},policy,t);
  await expect(outside.identity()).rejects.toThrow('missing');
  await expect(outside.begin(actor,redis)).rejects.toThrow('unauthorized');
  expect(t.seen).toHaveLength(0);
  const {id}=await link();
  await expect(db.marketConnection.update({where:{id},data:{kind:'commercial'}})).rejects.toThrow();
  expect(await db.fixtureConnection.count({where:{id}})).toBe(0);
});
it('no canje con sesión ajena ni persistencia con vendedor o permisos inválidos',async()=>{
  for(const [tokens,profile] of [[{...grant(),scope:'other'},me],[grant(),{...me,id:3}]]){
    const m=new Market(db,b,policy,new Controlled([ok(tokens),ok(profile)]));
    const q=callback((await m.begin(actor,redis)).get('state')!);
    await expect(m.complete({...actor,digest:'0'.repeat(64)},redis,q)).rejects.toThrow('unauthorized');
    await expect(m.complete(actor,redis,q)).rejects.toThrow();
  }
});
it('falla cerrado por permisos y claves ausentes o manipuladas',async()=>{
  const {m,t}=await link([],{...policy,permissions:['identity']});
  await expect(m.order(sale.id)).rejects.toThrow('permissions');
  expect(()=>new Market(db,b,{...policy,keys:new Map()},t)).toThrow('crypto');
  const bad=new Market(db,b,{...policy,keys:new Map([['k1',randomBytes(32)]])},t);
  await expect(bad.identity()).rejects.toThrow('crypto');
  expect(t.seen).toHaveLength(2);
});
it('renovación única, rotación de claves, 401 sin bucle',async()=>{
  const {m,t,get}=await link([error(401),ok(grant()),ok(me),error(401)]);
  await expect(m.identity()).rejects.toThrow('unauthorized');
  const before=await get();
  const result=await Promise.all([m.review(),m.review()]);
  expect(result.filter(Boolean).length).toBe(1);
  const after=await get();
  expect(after.version===before.version+1&&before.access!==after.access&&before.refresh!==after.refresh).toBe(true);
  expect(t.seen.filter(x=>x.fields.includes('refresh_token'))).toHaveLength(1);
  const rotated=new Market(db,b,{...policy,kid:'k2',keys:new Map([...policy.keys,['k2',randomBytes(32)]])},t);
  expect(await rotated.rekey()).toBe(true);
  await expect(rotated.identity()).rejects.toThrow('unauthorized');
  expect((await get()).status).toBe('REAUTHORIZE');
  await rotated.rekey().catch(()=>false);
  await rotated.unlink(actor);
});
it('caducidad y resultado incierto impiden reuso',async()=>{
  const {m,t,due,get}=await link([error(500)]);
  expect((await reviewDue([m])).renewed).toBe(0);
  await due();await m.review();await m.review();
  expect((await get()).status).toBe('UNCERTAIN');
  expect(t.seen.length).toBe(3);
  await m.unlink(actor);
  expect((await get()).access).toBeNull();
});
it('la respuesta obsoleta no reactiva una baja',async()=>{
  const {m,t,due,get}=await link([ok(grant()),ok(me)]);
  await due();
  const original=db.marketConnection.count.bind(db.marketConnection);
  const spy=vi.spyOn(db.marketConnection,'count').mockImplementationOnce(async args=>{
    const n=await original(args);
    await m.unlink(actor);
    return n;
  });
  try{expect(await m.review()).toBe(false)}finally{spy.mockRestore()}
  expect((await get()).status).toBe('DISCONNECTED');
  expect(t.seen.length).toBe(4);
});
it('bloquea el acceso vencido antes del transporte y lo renueva en el barrido',async()=>{
  const {m,t,get}=await link([ok(grant()),ok(me),ok(me)]);
  const expired=+(await get()).expiresAt+1;
  const clock=vi.spyOn(Date,'now').mockReturnValue(expired);
  try{await expect(m.identity()).rejects.toThrow('expired')}finally{clock.mockRestore()}
  expect(t.seen).toHaveLength(2);
  expect((await reviewDue([m])).renewed).toBe(1);
  expect((await m.identity()).id).toBe(b.seller);
});
