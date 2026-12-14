import {afterAll,beforeAll,expect,it} from 'vitest';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {Redis} from 'ioredis';
import {databaseUrl,readConfig,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated} from '../../../tests/integration/admin-fixture';
import {ownerBusiness} from '@lumaes/database/dist/admin';
import {Controlled,type Binding,type Reply} from '../src/market/client';
import {Market,type Policy} from '../src/market/connection';
import {Sales,missedGap} from '../src/market/sales';

requireTesting();
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const b:Binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88000009',seller:'9022334455667788991'};
const policy:Policy={clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
  requiredScopes:['read','offline_access'],permissions:['identity','orders','items','shipments','messages','feeds']};
const me={id:b.seller,site_id:'MLM'};
const ok=(body:unknown):Reply=>({status:200,body:JSON.stringify(body)});
let actor:{userId:string;digest:string};
beforeAll(async()=>{
  const a=await authenticated();
  actor={userId:a.user.id,digest:createHash('sha256').update(a.cookie.split('=')[1]).digest('hex')};
});
afterAll(async()=>{redis.disconnect();await db.$disconnect()});
const rules=['11','12','13','14','11'].map((k,i)=>({item:'MLM'+k,variation:String(i+1),ref:'r'+i,
  kind:i===2||i===4?'standard' as const:'engraving' as const}));
const line=(i:number,quantity=20)=>({item:{id:rules[i].item,variation_id:rules[i].variation,seller_sku:'SKU-'+i},quantity,unit_price:'18.90'});
const key='9007199254740993123';
const time='2026-12-01T10:00:00.000Z',later='2026-12-02T10:00:00.000Z';
const order=(id=key)=>({id,seller:{id:b.seller},status:'paid',date_created:time,last_updated:time,
  pack_id:'80',shipping:{id:'91'},order_items:[line(0)],currency_id:'MXN',total_amount:'999999999999999.97',
  payments:[{id:'701',status:'approved',transaction_amount:'378.00'}]});
const event=(resource=key)=>({id:randomUUID(),resource:'/orders/'+resource,application_id:b.application,
  user_id:b.seller,topic:'orders_v2',sent:time});
async function setup(hook?:Parameters<typeof Sales.contract>[3],config=rules){
  const replies=[ok({user_id:b.seller,token_type:'Bearer',expires_in:1700,scope:'offline_access read',
    access_token:randomUUID(),refresh_token:randomUUID()}),ok(me)];
  const transport=new Controlled(replies),market=new Market(db,b,policy,transport);
  const start=await market.begin(actor,redis);
  await market.complete(actor,redis,new URLSearchParams({state:start.get('state')!,code:randomUUID()}));
  const sales=await Sales.contract(db,market,config,hook),scope=sales.scope;
  const push=(...data:unknown[])=>replies.push(...data.map(ok));
  const get=(external=key)=>db.salesOrder.findUniqueOrThrow({where:{scope_external:{scope,external}},
    include:{lines:{where:{active:true},orderBy:{item:'asc'}}}});
  const submit=async(data:{id:string})=>{
    push(data);
    await sales.receive(event(data.id));
    const [t]=await sales.reserve();
    expect(await sales.consume(t)).toBe(true);
    return get(data.id);
  };
  return {sales,get,submit,scope,push,transport,market};
}
it('A bambú, precisión y cantidad',async()=>{
  const {submit}=await setup();
  const row=await submit(order());
  expect(row.external).toBe(key);
  expect(row.total?.toString()).toBe('999999999999999.97');
  expect(row.lines).toHaveLength(1);
  expect(row.lines[0].quantity.toString()).toBe('20');
  expect(row.automationAllowed).toBe(false);
});
it('B lapiceros, destapadores, USB y posavasos',async()=>{
  const {submit}=await setup();
  const row=await submit({...order(),order_items:[line(0),line(1,10),line(2,5),line(3,4)]});
  expect(row.lines.map(l=>[l.quantity.toString(),l.rule,l.classification])).toEqual([
    ['20','r0','engraving'],['10','r1','engraving'],['5','r2','standard'],['4','r3','engraving']]);
});
it('C variantes separadas, identidad estable tras reordenar',async()=>{
  const {submit}=await setup();
  const a=await submit({...order(),order_items:[line(0),line(4)]});
  const c=await submit({...order(),last_updated:later,order_items:[line(4),line(0,21)]});
  expect(c.lines.map(l=>l.id).sort()).toEqual(a.lines.map(l=>l.id).sort());
  expect(c.lines.map(l=>l.classification).sort()).toEqual(['engraving','standard']);
});
it('D paquete compartido',async()=>{
  const {submit,scope}=await setup();
  await submit(order());await submit(order('2'));
  expect(await db.salesOrder.count({where:{scope,pack:'80'}})).toBe(2);
});
it('E cancelación y reentrega de venta antigua',async()=>{
  const {submit}=await setup();
  await submit(order());
  await submit({...order(),status:'cancelled',last_updated:later});
  expect((await submit(order())).status).toBe('cancelled');
});
it('F sin reglas, sin paquete ni envío',async()=>{
  const {submit}=await setup(undefined,[]);
  const row=await submit({...order(),pack_id:null,shipping:null});
  expect([row.pack,row.shipment,row.lines[0].classification,row.automationAllowed]).toEqual([null,null,'unknown',false]);
});
it.each(['pending','approved','rejected','refunded','new_status'])('pago %s',async status=>{
  const {submit}=await setup();
  const row=await submit({...order(),payments:[{id:'90',status}]});
  expect(row.payments).toMatchObject([{status:{raw:status}}]);
  expect(row.automationAllowed).toBe(false);
});
it('sin ID conserva ambos, colisión en revisión y dos avisos del mismo recurso',async()=>{
  const {sales,scope}=await setup();
  const n=event();
  await sales.receive(n);await sales.receive({...n,resource:'/orders/2'});
  await sales.receive({...n,id:null});await sales.receive({...n,id:null});
  expect(await db.salesNotice.count({where:{scope}})).toBe(4);
  expect(await db.salesNotice.count({where:{scope,status:'REVIEW'}})).toBe(1);
});
it.each([{user_id:'8'},{site_id:'MLA'},{application_id:'9'},{resource:'https://external.invalid'},{resource:'/orders/../1'}])('rechaza contexto %j',async x=>{
  const {sales}=await setup();
  await expect(sales.receive({...event(),...x})).rejects.toThrow();
});
it('sesión F04 obligatoria y diagnósticos mínimos',async()=>{
  const {sales}=await setup();
  await expect(sales.diagnostics({...actor,digest:'x'})).rejects.toThrow();
  await sales.receive(event());
  const d=await sales.diagnostics(actor);
  expect(d.groups[0].status).toBe('PENDING');
  expect(JSON.stringify(d)).not.toMatch(/token|secret|cookie|resource/i);
});
it('desvinculación antes del commit',async()=>{
  const {sales,market,push,scope}=await setup(async phase=>{if(phase==='read')await market.unlink(actor)});
  push(order());await sales.receive(event());
  expect(await sales.consume((await sales.reserve())[0])).toBe(false);
  expect(await db.salesOrder.count({where:{scope}})).toBe(0);
});
it('generación anterior rechazada',async()=>{
  const {sales}=await setup();
  await sales.receive(event());const [t]=await sales.reserve();
  await setup();
  expect(await sales.consume(t)).toBe(false);
  await expect(sales.receive(event())).rejects.toThrow();
});
it('conflicto sin versión fiable y dos líneas indistinguibles',async()=>{
  const {submit}=await setup();
  const before=await submit({...order(),order_items:[line(0),line(0)]});
  expect(before.reasons).toContain('ambiguous_line');
  const after=await submit({...order(),status:'cancelled'});
  expect(after.status).toBe('paid');expect(after.reconcile).toBe(true);
});
const expire=(id:string)=>db.salesNotice.update({where:{id},data:{due:new Date(0)}});
it('interrupción del despachador y del consumidor después de commit',async()=>{
  const {sales,scope,push}=await setup(async phase=>{if(['reserved','committed'].includes(phase))throw Error()});
  const id=await sales.receive(event()),q=sales.queue();
  try{await expect(sales.dispatch(q)).rejects.toThrow()}finally{await q.close()}
  await expire(id);push(order());const [t]=await sales.reserve();
  expect(await sales.consume(t)).toBe(false);
  expect(await sales.consume(t)).toBe(false);
  expect(await db.salesEffect.count({where:{scope}})).toBe(1);
});
it('cola cerrada, trabajo perdido y entrega BullMQ real sin credenciales',async()=>{
  const {sales,push,get}=await setup();
  const id=await sales.receive(event());
  const closed=sales.queue();await closed.waitUntilReady();await closed.close();
  await sales.dispatch(closed);
  await expire(id);
  const q=sales.queue();await q.waitUntilReady();
  try{
    const [lost]=await sales.dispatch(q);
    const job=await q.getJob(lost.id+'-'+lost.owner);
    expect(Object.keys(job!.data).sort()).toEqual(['id','owner']);await job!.remove();
    await expire(id);push(order());
    await sales.dispatch(q);
    const worker=sales.worker();
    try{
      await new Promise<void>((resolve,reject)=>{worker.once('completed',()=>resolve());worker.once('failed',()=>reject(Error()))});
      expect((await get()).status).toBe('paid');
    }finally{await worker.close()}
  }finally{await q.close()}
},20000);

const from=new Date(time),to=new Date(later);
const page=(offset:number,total:number,results:unknown[])=>({paging:{offset,total,limit:10},results});
const first=Array.from({length:10},(_,i)=>order(String(i+1)));
it.each(['initial','incremental','reconcile'] as const)('páginas solapadas %s',async mode=>{
  const {sales,push,scope,transport}=await setup();
  push(page(0,11,first),page(9,11,[order('10'),order('11')]));
  expect((await sales.page(mode,from,to)).offset).toBe(9);
  expect((await sales.page(mode,from,to)).complete).toBe(true);
  const query=new URL(transport.seen[2].url).searchParams;
  expect(query.get('order.date_created.from')).toBe(new Date(+from-(mode==='incremental'?300000:0)).toISOString());
  expect(await db.salesNotice.count({where:{scope}})).toBe(12);
});
it('página repetida y total cambiante no confirman',async()=>{
  const {sales,push}=await setup();
  push(page(0,20,first),page(9,20,first),page(9,21,first.slice().reverse()));
  await sales.page('initial',from,to);
  for(let i=0;i<2;i++)await expect(sales.page('initial',from,to)).rejects.toThrow();
  expect((await sales.diagnostics(actor)).cursors[0].gap).toBe(true);
});
it('página parcial y cancelación',async()=>{
  const {sales,push}=await setup();
  push(page(0,2,[order()]));
  await expect(sales.page('initial',from,to)).rejects.toThrow();
  await expect(sales.page('initial',from,to,AbortSignal.abort())).rejects.toThrow('cancelled');
});
it.each(['page','confirmed'])('interrupción %s y recuperación',async phase=>{
  let stop=true;
  const {sales,push,scope}=await setup(async at=>{if(at===phase&&stop)throw Error()});
  push(page(0,11,first));
  await expect(sales.page('initial',from,to)).rejects.toThrow();
  const cursor=await db.salesCursor.findFirstOrThrow({where:{scope}});
  expect(cursor.offset).toBe(phase==='page'?0:9);
  expect(await db.salesNotice.count({where:{scope}})).toBe(phase==='page'?0:10);
  stop=false;
  if(!cursor.offset){push(page(0,11,first));await sales.page('initial',from,to)}
  push(page(9,11,[order('10'),order('11')]));
  expect((await sales.page('initial',from,to)).complete).toBe(true);
});
it('missed, deduplicación, hueco y conciliación sin eliminación',async()=>{
  const {sales,push,submit,get,scope}=await setup();
  await submit(order('5'));
  const n=event();await sales.receive(n);
  push({messages:[n],paging:{offset:0,total:1,limit:10}});
  expect((await sales.page('missed',new Date(0),to)).gap).toBe(true);
  expect((await sales.diagnostics(actor)).duplicates).toBe(1);
  push(page(0,1,[order()]),order(),order());
  await sales.page('reconcile',from,to);
  for(const t of await sales.reserve())expect(await sales.consume(t)).toBe(true);
  expect((await get('5')).status).toBe('paid');
  expect(await db.salesOrder.count({where:{scope}})).toBe(2);
});
it('100 ciclos con pérdida, competencia, orden inverso y reentrega',async()=>{
  const {sales,scope,push,get}=await setup();
  for(let i=1;i<=100;i++){
    const k=String(i),n=event(k);
    const [a,b]=await Promise.all([sales.receive(n),sales.receive(n)]);
    expect(a).toBe(b);
    const [lost]=await sales.reserve();await expire(a);
    const [fresh]=await sales.reserve();
    expect(await sales.consume(lost)).toBe(false);
    push(order(k),order(k));
    const won=await Promise.all([sales.consume(fresh),sales.consume(fresh)]);
    expect(won.filter(Boolean)).toHaveLength(1);
    expect(await sales.consume(fresh)).toBe(false);
    for(const data of [{...order(k),status:'cancelled',last_updated:later},order(k)]){
      push(data);await sales.receive(event(k));
      expect(await sales.consume((await sales.reserve())[0])).toBe(true);
    }
    expect((await get(k)).status).toBe('cancelled');
  }
  const stats=await db.salesNotice.aggregate({where:{scope,status:'DONE'},_count:true,_sum:{duplicates:true}});
  expect(stats._count).toBe(300);expect(stats._sum.duplicates).toBe(100);
  expect(await db.salesNotice.count({where:{scope}})).toBe(300);
  expect(await db.salesEffect.count({where:{scope}})).toBe(200);
  expect(await db.salesOrder.count({where:{scope,reconcile:true}})).toBe(0);
  console.log('F09 cycles=100 deliveries=400 unique=300 duplicates=100 done=300 effects=200 regressions=0 review=0');
},120000);

it('logística compartida, cambio de estado y respuesta antigua',async()=>{
  const {sales,submit,push,scope}=await setup();
  await submit(order());await submit(order('2'));
  for(const [status,last_updated] of [['handling',time],['shipped',later],['handling',time]]){
    push({id:'91',sender:{id:b.seller},status,last_updated,logistic:{mode:'me2'}});
    await sales.receive({...event(),topic:'shipments',resource:'/shipments/91'},'shipments');
    expect(await sales.consume((await sales.reserve())[0])).toBe(true);
  }
  expect(await db.salesShipment.count({where:{scope,status:'shipped'}})).toBe(1);
  expect(await db.salesOrder.count({where:{scope,shipment:'91'}})).toBe(2);
});
it('respuesta antigua detenida en barrera hasta confirmar cancelación',async()=>{
  let release!:()=>void,arrive!:()=>void,first=true;
  const pending=new Promise<void>(r=>{release=r}),waiting=new Promise<void>(r=>{arrive=r});
  const {sales,push,get}=await setup(async phase=>{
    if(phase==='read'&&first){first=false;arrive();await pending}
  });
  await sales.receive(event());await sales.receive(event());
  const [a,b]=await sales.reserve();
  push(order(),{...order(),status:'cancelled',last_updated:later});
  const slow=sales.consume(a);
  await waiting;
  try{expect(await sales.consume(b)).toBe(true)}finally{release()}
  await slow;
  expect((await get()).status).toBe('cancelled');
});
it('recupera ventana inestable desde cero',async()=>{
  const {sales,push}=await setup();
  push(page(0,11,first),page(9,10,[order('10')]),page(0,10,first));
  await sales.page('initial',from,to);
  await expect(sales.page('initial',from,to)).rejects.toThrow();
  expect((await sales.page('initial',from,to)).complete).toBe(true);
});
it('rechaza ejecución con modo habilitado',async()=>{
  const {sales}=await setup();const initial=process.env.ML_MODE;
  try{process.env.ML_MODE='enabled';await expect(sales.receive(event())).rejects.toThrow()}
  finally{process.env.ML_MODE=initial}
});
it('reintentos acotados y fallo terminal sin cuerpo externo',async()=>{
  const {sales,scope}=await setup();
  const id=await sales.receive(event());
  for(let i=0;i<6;i++){
    await expire(id);expect(await sales.consume((await sales.reserve())[0])).toBe(false);
  }
  expect(await db.salesNotice.count({where:{scope,status:'FAILED',attempts:6,error:'unavailable'}})).toBe(1);
});

it.each([undefined,null,{}, {userId:'invalid'}])('sin sesión íntegra deniega métricas %j',async actor=>{
  const {sales}=await setup();
  await expect(sales.diagnostics(actor as never)).rejects.toThrow('unauthorized');
});
it('dos procesos compiten por el mismo cursor',async()=>{
  const {sales,push,scope}=await setup();
  push(page(0,1,[order()]),page(0,1,[order()]));
  const results=await Promise.allSettled([sales.page('initial',from,to),sales.page('initial',from,to)]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(await db.salesNotice.count({where:{scope}})).toBe(1);
});


const windowMs=48*3600000;
it.each([windowMs-1,windowMs,windowMs+1])('cobertura al iniciar una respuesta demorada %i',async duration=>{
  const {sales,push,market}=await setup();
  const end=Date.now();
  push({messages:[],paging:{offset:0,total:0,limit:10}});
  await new Promise(resolve=>setTimeout(resolve,30));
  const result=await sales.page('missed',new Date(end-duration),new Date(end),undefined,'orders_v2',end);
  expect(result.gap).toBe(duration>windowMs);
  const recovered=await Sales.contract(db,market);
  push({messages:[],paging:{offset:0,total:0,limit:10}});
  expect((await recovered.page('missed',new Date(end-1),new Date(end+1),undefined,'orders_v2',end+1)).gap).toBe(duration>windowMs);
});
it('distingue discontinuidad, solapamiento y límite móvil',()=>{
  expect(missedGap(10,20,20,9)).toBe(true);
  expect(missedGap(10,20,20,11)).toBe(false);
  expect(missedGap(10,20,11+windowMs,10)).toBe(true);
});
