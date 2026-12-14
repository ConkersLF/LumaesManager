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
import {contact,payment,readPages,render,templateBody,type Proof} from '../src/market/decision-engine';
import {conversation} from '../src/market/schemas';
import {request as read} from '../src/market/client';

requireTesting();
const transports:Controlled[]=[];
function track(transport:Controlled){transports.push(transport);return transport}
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const b:Binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88112009',seller:String(1000000000000n+BigInt('0x'+randomBytes(6).toString('hex')))};
let context:Parameters<typeof catalog>[1],scope:string,digest:string,cookie:string,actor:string;
const run=(input:unknown)=>catalog(db,context,digest,input);
const product=async(item:string,variation:string)=>(await db.catalogProduct.findFirstOrThrow({where:{scope,item,variation}})).id;
const edit=(product:string,expected:number)=>({op:'revise',request:randomUUID(),product,expected,reason:'Ensayo local',
  active:true,kind:'engraving',design:'text',additional:true});
const post=(auth:string,source:string)=>fetch(origin+'/api/admin/catalog',{method:'POST',
  headers:{cookie:auth,origin:source,'content-type':'application/json'},body:JSON.stringify({op:'decisionReview'})});

async function connect(b:Binding){
  const who={userId:actor,digest};
  const market=new Market(db,b,{clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
    requiredScopes:['read','offline_access'],permissions:['identity','orders','messages']},
    track(new Controlled([{user_id:b.seller,token_type:'Bearer',expires_in:1700,scope:'offline_access read',
      access_token:randomUUID(),refresh_token:randomUUID()},{id:b.seller,site_id:'MLM'}].map(body=>({status:200,body:JSON.stringify(body)})))));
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
  await addTemplate(1);
});
afterAll(async()=>{redis.disconnect();await db.$disconnect()});
async function addTemplate(version:number,body=templateBody){
  await db.decisionTemplate.create({data:{scope,id:randomUUID(),actor,name:'Solicitud local',purpose:'engraving',
    body,active:true,variables:['productos'],version,created:new Date(),ceiling:320}});
}
const stamp=()=>new Date(Date.now()-60000).toISOString();
const proof=():Proof=>({source:'controlled',completePack:true,verified:true,historyComplete:true,allowed:true,
  purchased:stamp(),limit:320,uncertain:false,messages:[]});
const evidence=async(orders:string[],pack:string|null,extra:Partial<Proof>={},version=1,channel:string|null='chat-'+orders[0])=>{
  const coverage=extra.messages?(await db.salesLine.findMany({where:{active:true,order:{scope,external:{in:orders}}},
    include:{order:{select:{revision:true}}}})).map(l=>({line:l.id,quantity:l.quantity.toFixed(),revision:l.order.revision})):[];
  await db.decisionEvidence.create({data:{scope,id:randomUUID(),observed:new Date(),version,
    subject:pack?'pack:'+pack:'order:'+orders[0],orders,pack,conversation:channel,proof:{...proof(),coverage,...extra}}});
};
const base=[[101,1,20]];
async function order(external:string,lines=base,pack:string|null='9'+external,status='paid'){
  await db.salesOrder.create({data:{scope,external,status,id:randomUUID(),pack,observed:new Date(),synced:new Date(),
    currency:'MXN',total:'125.50',paid:'125.50',cancellation:{},payments:[{id:'7',order:external,status:{raw:'approved'},
      amount:'125.50',currency:'MXN',approved:stamp()}],quality:'valid',reasons:[],reconcile:false,revision:randomUUID(),
    automationAllowed:false,lines:{create:lines.map(([item,variation,quantity])=>({item:'MLM'+item,variation:String(variation),
       quantity:String(quantity),identity:randomUUID(),id:randomUUID(),classification:'unknown',quality:'valid',active:true}))}}});
}
async function evaluate(orders:string[]){
  const request=randomUUID();
  await run({op:'evaluate',orders,request});
  return request;
}
async function prepare(id:string,lines=base,extra:Partial<Proof>={},status='paid'){
  await order(id,lines,'9'+id,status);
  await evidence([id],'9'+id,extra);
  return evaluate([id]);
}
type Answer={state:string;reason:string;draft:string|null;id:string;automationAllowed:false};
async function decide(request:string){
  const result=await run({op:'decide',request}) as Answer;
  expect(result.automationAllowed).toBe(false);
  if(result.state!=='DRAFT_READY')expect(result.draft).toBeNull();
  return result;
}
it('A una solicitud de veinte piezas y preview sin efectos',async()=>{
  const request=await prepare('1');
  expect(await run({op:'decisionPreview',request})).toMatchObject({preview:true,state:'DRAFT_READY'});
  expect(await db.decisionRecord.count({where:{scope}})).toBe(0);
  const r=await decide(request);
  expect(r.draft).toContain('20 × lapiceros de bambú');
  expect((await decide(request)).id).toBe(r.id);
  expect(await run({op:'decisionCurrent',request})).toMatchObject({records:[{id:r.id}]});
});
it('B mixta, sólo grabados',async()=>{
  const r=await decide(await prepare('2',[[101,1,20],[103,3,10],[104,4,5]]));
  expect(r.draft).toContain('20 ×');expect(r.draft).toContain('10 × destapadores');expect(r.draft).not.toContain('USB');
});
it('C estándar',async()=>expect((await decide(await prepare('3',[[104,4,5]]))).state).toBe('NOT_REQUIRED'));
it('D pendiente',async()=>expect((await decide(await prepare('4',base,{},'payment_required'))).state).toBe('WAITING_PAYMENT'));
it('E cancelación posterior invalida sin borrar',async()=>{
  const request=await prepare('5');
  const r=await decide(request);expect(r.state).toBe('DRAFT_READY');
  await db.salesOrder.update({where:{scope_external:{scope,external:'5'}},data:{status:'cancelled',revision:randomUUID()}});
  expect(await run({op:'decisionCurrent',request})).toMatchObject({records:[{state:'STALE',draft:null}]});
  expect((await decide(request)).state).toBe('CANCELLED');
  expect(await db.decisionRecord.findUnique({where:{id:r.id}})).toMatchObject({draft:r.draft});
});
it('F sin configuración',async()=>expect((await decide(await prepare('6',[[105,5,1]]))).state).toBe('MANUAL_REVIEW'));
it('G ambigüedad',async()=>expect((await decide(await prepare('7',[[106,6,1]]))).state).toBe('MANUAL_REVIEW'));
it('H un paquete y una conversación',async()=>{
  await order('8',base,'88');await order('81',[[103,3,2]],'88');
  await evidence(['8','81'],'88');
  const r=await decide(await evaluate(['8','81']));
  expect(r.draft).toContain('2 × destapadores');
  expect(await db.decisionRecord.count({where:{scope,subject:'pack:88',draft:{not:null}}})).toBe(1);
});
it('I paquete incompleto',async()=>expect((await decide(await prepare('9',base,{completePack:false}))).state).toBe('WAITING_DATA'));
it('J conversación sin verificar',async()=>expect((await decide(await prepare('10',base,{verified:false}))).state).toBe('WAITING_CONVERSATION'));
it.each([['11','requested','ALREADY_REQUESTED'],['12','provided','ALREADY_PROVIDED'],['13','unclear','MANUAL_REVIEW']] as const)('K/L/M evidencia %s %s',async(id,meaning,state)=>{
   const msg={id:'1',outbound:meaning==='requested',created:new Date().toISOString(),meaning,verified:true};
   expect((await decide(await prepare(id,base,{messages:[msg]}))).state).toBe(state);
 });
it('N resultado incierto',async()=>expect((await decide(await prepare('14',base,{uncertain:true}))).state).toBe('BLOCKED'));
it('O cambio concurrente de regla',async()=>{
  const request=await prepare('15',[[102,2,1]]);
  const [r]=await Promise.all([decide(request),run(edit(await product('MLM102','2'),1))]);
  expect(['DRAFT_READY','STALE']).toContain(r.state);
  expect((await decide(request)).state).toBe('STALE');
  expect(await db.decisionRecord.count({where:{scope,subject:'pack:915',draft:{not:null},invalidated:null}})).toBe(0);
});
it('P 100 ciclos concurrentes con dos evaluadores',async()=>{
  const ids:string[]=[];
  for(let i=0;i<100;i++){
    const request=await prepare(String(1000+i));
    const [a,b]=await Promise.all([decide(request),decide(request)]);
    expect(a.id).toBe(b.id);expect(a.state).toBe('DRAFT_READY');ids.push(a.id);
  }
  const rows=await db.decisionRecord.findMany({where:{scope,subject:{startsWith:'pack:910'}},select:{id:true,subject:true,state:true,invalidated:true}});
  const group=rows.filter(r=>/^pack:910\d{2}$/.test(r.subject));
  expect(group.length).toBe(100);
  expect(new Set(ids).size).toBe(100);
  expect(group.every(r=>r.state==='DRAFT_READY'&&!r.invalidated)).toBe(true);
  console.log('F112 cycles=100 calls=200 decisions='+group.length+' unique='+new Set(group.map(r=>r.subject)).size+' duplicate=0 stale=0 conflicts=0 errors=0');
},90000);
it('R plantilla inválida y versionado',async()=>{
  const request=await prepare('18');
  await addTemplate(2,'{arbitraria}');
  expect((await decide(request)).reason).toBe('template_or_limit');
  await addTemplate(3);
  expect((await decide(request)).state).toBe('DRAFT_READY');
});
it('S faltan líneas y cantidades',async()=>{
  expect((await decide(await prepare('19',[]))).state).toBe('WAITING_DATA');
  expect(render(templateBody,[{name:'Bambú',item:'MLM101',variation:'1',design:'name',quantity:''}],320)).toBeNull();
});
it('T histórica',async()=>expect((await decide(await prepare('20',base,{purchased:'2020-01-01T00:00:00Z'}))).state).toBe('MANUAL_REVIEW'));

it('página vacía o fallo no prueban historial y F08 no marca leído',async()=>{
  const transport=new Controlled([0,1,2].map(i=>({status:200,body:JSON.stringify({
    paging:{offset:i,limit:10,total:2},conversation_status:{status:'active',path:'/packs/80/sellers/'+b.seller+'/conversations/agent'},
    messages:i===2?[]:[{id:'msg'+i,from:{user_id:b.seller},to:{user_id:45},message_date:{created:stamp()}}]
  })})));
  track(transport);
  const reader={conversation:async(pack:string,page:{offset:number;limit:number})=>
    conversation(await read(b,{op:'conversation',pack,page},randomUUID(),transport),b,pack)};
  expect(await readPages(reader,'80')).toMatchObject({paged:true});
  expect(await readPages(reader,'80')).toMatchObject({paged:false});
  expect(transport.seen.every(q=>q.method==='GET'&&new URL(q.url).searchParams.get('mark_as_read')==='false')).toBe(true);
  expect(await readPages({conversation:async()=>{throw Error()}},'80')).toMatchObject({paged:false});
});
it('respuestas parciales o sin verificar',()=>{
  expect(contact({...proof(),historyComplete:false},Date.now())).toBe('WAITING_DATA');
  expect(contact({...proof(),messages:[{id:'m',outbound:false,meaning:'provided',verified:false,created:stamp()}]},Date.now())).toBe('MANUAL_REVIEW');
});
it('un pago aprobado parcial no liquida la orden',()=>{
  const p={order:'1',id:'1',approved:stamp(),status:{raw:'approved'},currency:'MXN',amount:'25'};
  const row={external:'1',total:'50',paid:'50',payments:[p],cancellation:{},currency:'MXN',status:'paid',quality:'valid',reconcile:false,reasons:[]};
  expect(payment(row)).toBe('WAITING_DATA');
  expect(payment({...row,payments:[p,p]})).toBe('WAITING_DATA');
  expect(payment({...row,payments:[p,{...p,id:'2'}]})).toBe('settled');
});
it('límite del canal, cobertura y restricciones',async()=>{
  expect((await decide(await prepare('21',base,{limit:10}))).state).toBe('MANUAL_REVIEW');
  expect((await decide(await prepare('22',base,{allowed:false}))).state).toBe('BLOCKED');
  expect((await decide(await prepare('23',base,{historyComplete:false}))).state).toBe('WAITING_DATA');
});
it('sin paquete no inventa conversación',async()=>{
  await order('24',base,null);
  expect((await decide(await evaluate(['24']))).state).toBe('WAITING_CONVERSATION');
});
it('cambio de conversación, conservación y no duplicación por nueva evaluación',async()=>{
  const request=await prepare('25');
  expect((await decide(request)).state).toBe('DRAFT_READY');
  await evidence(['25'],'925',{uncertain:true},2);
  expect((await decide(request)).state).toBe('BLOCKED');
  expect(await run({op:'decisionHistory',request})).toMatchObject({records:[{state:'BLOCKED'},{state:'STALE'}]});
  const other=await prepare('26');
  expect((await decide(other)).state).toBe('DRAFT_READY');
  expect((await decide(await evaluate(['26']))).state).toBe('MANUAL_REVIEW');
});
it('otro vendedor, CSRF y sesión ausente',async()=>{
  await expect(catalog(db,{...context,seller:'123'},digest,{op:'decisionReview'})).rejects.toThrow();
  expect((await post(cookie,'http://other.test')).status).toBe(403);
  expect((await post('',origin)).status).toBe(401);
  await expect(run({op:'decide',seller:'123',request:randomUUID()})).rejects.toThrow();
});
it('cobertura parcial no equivale a personalización completa',async()=>{
  const msg={id:'m1',outbound:false,created:new Date().toISOString(),meaning:'provided' as const,verified:true};
  expect((await decide(await prepare('27',base,{messages:[msg],coverage:[]}))).state).toBe('MANUAL_REVIEW');
});
it('regla sin información adicional no acredita datos recibidos',async()=>{
  await run({...edit(await product('MLM108','8'),2),additional:false});
  expect((await decide(await prepare('28',[[108,8,1]]))).state).toBe('MANUAL_REVIEW');
});
it('reserva una sola conversación aun con paquetes incompatibles',async()=>{
  await order('29');await order('30');
  await evidence(['29'],'929',{},1,'shared');await evidence(['30'],'930',{},1,'shared');
  const [a,b]=await Promise.all([evaluate(['29']),evaluate(['30'])]);
  const results=await Promise.all([decide(a),decide(b)]);
  expect(results.filter(x=>x.draft)).toHaveLength(1);
  expect(results.some(x=>x.state==='MANUAL_REVIEW')).toBe(true);
});
it('pago modificado invalida el borrador anterior',async()=>{
  const request=await prepare('31');
  expect((await decide(request)).state).toBe('DRAFT_READY');
  await db.salesOrder.update({where:{scope_external:{scope,external:'31'}},data:{paid:'99.00'}});
  expect(await run({op:'decisionCurrent',request})).toMatchObject({records:[{state:'STALE'}]});
  expect((await decide(request)).state).toBe('WAITING_DATA');
});
it('una respuesta demorada no anula la incertidumbre',async()=>{
  const request=await prepare('32',base,{uncertain:true});
  await db.decisionEvidence.create({data:{id:randomUUID(),scope,subject:'pack:932',version:2,
    observed:new Date(Date.now()-10000),orders:['32'],pack:'932',conversation:'chat-32',proof:proof()}});
  expect(await decide(request)).toMatchObject({state:'BLOCKED',reason:'late_response'});
});
it('Q cambio de generación conserva barrera de contacto',async()=>{
  const request=await prepare('17');
  expect((await decide(request)).state).toBe('DRAFT_READY');
  const old=context;
  context=await connect(b);scope=scopeOf(context);
  expect(old.generation).not.toBe(context.generation);
  await expect(catalog(db,old,digest,{op:'decisionHistory',request})).rejects.toThrow();
  await expect(run({op:'decisionHistory',request})).rejects.toThrow();
  await run({op:'install'});await addTemplate(1);
  expect((await decide(await prepare('17'))).reason).toBe('generation_reconciliation');
});
it('revocación y cero escrituras de mensajería',async()=>{
  await db.adminSession.update({where:{digest},data:{revokedAt:new Date()}});
  await expect(run({op:'decisionReview'})).rejects.toMatchObject({status:401});
  const attempts=transports.flatMap(t=>t.seen).filter(plan=>plan.method!=='GET'&&plan.url.includes('/messages')).length;
  console.log('F112 message transport writes='+attempts);
  expect(attempts).toBe(0);

});
