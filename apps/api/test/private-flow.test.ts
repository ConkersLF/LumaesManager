import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {Redis} from 'ioredis';
import {databaseUrl,readConfig,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated} from '../../../tests/integration/admin-fixture';
import {ownerBusiness} from '@lumaes/database/dist/admin';
import {Controlled,type Reply,type Binding} from '../src/market/client';
import {Market,type Policy} from '../src/market/connection';
import {scopeOf} from '../src/market/sales';
import {catalog} from '../src/market/catalog';
import {templateBody,type Proof} from '../src/market/decision-engine';
import {PrivateFlow} from '../src/market/private-flow';
import {Interlock} from '../src/market/network';
import {provider} from './send-provider';
import type {Context,Attestation} from '../src/market/send-evidence';

requireTesting();
const db=openDatabase(databaseUrl()),redis=new Redis(readConfig().redis);
const b:Binding={businessId:ownerBusiness,kind:'contract',environment:'testing',site:'MLM',provider:'mercadolibre',
  application:'88113009',seller:String(1000000000000n+BigInt('0x'+randomBytes(6).toString('hex')))};
const policy:Policy={clientSecret:randomUUID(),pkce:randomBytes(32),kid:'k1',keys:new Map([['k1',randomBytes(32)]]),
    requiredScopes:['read','offline_access'],permissions:['identity','orders','messages']};
const windowPolicy={start:Date.now()-120000,age:3600000,ttl:240000,grant:'fixture_engraving' as const};
const timestamp=new Date(Date.now()-60000).toISOString(),created=new Date(Date.now()-30000).toISOString();
const replies:Reply[]=[];
const push=(data:unknown)=>replies.push({status:200,body:JSON.stringify(data)});
const controlled=new Controlled(replies),market=new Market(db,b,policy,controlled);
let context:Context,scope:string,digest:string,actor:string,epoch:string,file:string;
let fake:Awaited<ReturnType<typeof provider>>,flow:PrivateFlow,q:ReturnType<PrivateFlow['queue']>;
const run=(input:unknown)=>catalog(db,context,digest,input);
const line=(i=1,n=20)=>({item:{id:'MLM'+(100+i),variation_id:String(i)},quantity:n,unit_price:'5.00'});
const sale=(id:string,items=[line()],status='paid',pack='8'+id)=>({
  id,seller:{id:b.seller},status,date_created:timestamp,last_updated:timestamp,pack_id:pack,
  order_items:items,currency_id:'MXN',total_amount:'100.00',paid_amount:'100.00',
  payments:[{id:'701',status:'approved',transaction_amount:'100.00',currency_id:'MXN',date_approved:timestamp}]});
type Order=ReturnType<typeof sale>;
const orders=new Map<string,Order>(),changes=new Map<string,Partial<Attestation>>();
const event=(o:Order)=>({id:randomUUID(),resource:'/orders/'+o.id,application_id:b.application,
  user_id:b.seller,topic:'orders_v2',sent:timestamp});
function manifest(pack:string){
  const members=[...orders.values()].filter(o=>o.pack_id===pack).map(o=>o.id).sort();
  const messages:Proof['messages']=[{id:'m1',outbound:true,created,meaning:'unrelated',verified:true}];
  const info:Attestation={scope,pack,seller:b.seller,members,conversation:'fixture-chat-'+pack,recipient:'fixture-agent',
    observed:Date.now(),history:true,complete:true,verified:true,allowed:true,available:1,limit:320,uncertain:false,
    messages,...changes.get(pack)};
  return info;
}
function exchange(pack:string){
  const a=manifest(pack);
  return {a,data:[...a.members.map(id=>orders.get(id)),{paging:{offset:0,limit:10,total:a.messages.length},
    conversation_status:{status:'active',path:'/packs/'+pack+'/sellers/'+b.seller+'/conversations/agent'},
    messages:a.messages.map(m=>({id:m.id,from:{user_id:m.outbound?b.seller:'45'},to:{user_id:m.outbound?'45':b.seller},
      message_date:{created:m.created}}))}]};
}
async function source(pack:string){
  const {a,data}=exchange(pack);
  if(a.messages.some(m=>m.meaning==='provided'||m.meaning==='requested')){
    const lines=await db.salesLine.findMany({where:{order:{scope,pack},active:true},include:{order:true}});
    a.coverage=lines.map(l=>({line:l.id,quantity:l.quantity.toFixed(),revision:l.order.revision}));
  }
  if(a.complete&&a.verified&&a.history&&a.limit<=350)data.forEach(push);
  return a;
}
function grant(){
  return {mode:'simulation' as const,binding:b,connectionId:context.connectionId,generation:context.generation,
    permissions:policy.permissions,allow:['orders','messages','dispatch','consume','receive'] as ('orders'|'messages'|'dispatch'|'consume'|'receive')[],
    approved:true,epoch};
}
function compose(hook?:ConstructorParameters<typeof PrivateFlow>[7]){
  return new PrivateFlow(db,market,context,digest,new Interlock(grant(),file),windowPolicy,source,fake.channel,hook);
}
async function connect(){
  push({user_id:b.seller,token_type:'Bearer',expires_in:1700,scope:'offline_access read',
    access_token:randomUUID(),refresh_token:randomUUID()});push({id:b.seller,site_id:'MLM'});
  const who={userId:actor,digest},params=await market.begin(who,redis);
  await market.complete(who,redis,new URLSearchParams({state:params.get('state')!,code:randomUUID()}));
  context=await market.salesContext(who);scope=scopeOf(context);
  await run({op:'install'});
  await db.decisionTemplate.create({data:{scope,id:randomUUID(),actor,name:'Solicitud local',purpose:'engraving',
    body:templateBody,active:true,variables:['productos'],version:1,created:new Date(),ceiling:320}});
  epoch=randomUUID();writeFileSync(file,epoch);flow=compose();
}
beforeAll(async()=>{
  const a=await authenticated();
  actor=a.user.id;digest=createHash('sha256').update(a.cookie.split('=')[1]).digest('hex');
  fake=await provider();file=join(fake.dir,'epoch');
  await connect();q=flow.queue();await q.waitUntilReady();
});
afterAll(async()=>{await q?.close();fake?.server.close();redis.disconnect();await db.$disconnect()});
async function prepare(o:Order,runner=flow){
  orders.set(o.id,o);push(o);
  return runner.receive(event(o));
}
const state=async(id:string)=>db.sendIntent.findUniqueOrThrow({where:{id}});
async function ticket(id:string){
  const tickets=await flow.dispatch(q);
  const t=tickets.find(x=>x.id===id)!;
  expect(t).toBeDefined();
  const job=await q.getJob(t.ticket);
  expect(job?.data).toEqual(t);
  await job!.remove();
  return t;
}
async function prepared(id:string){
  const row=await prepare(sale(id));
  expect(row.state).toBe('PREPARED');return row.id!;
}
async function expire(id:string){
  await db.sendIntent.update({where:{id},data:{lease:new Date(0)}});
  return flow.recover();
}
it('A venta a través de Worker BullMQ y H reentrega',async()=>{
  const o=sale('1'),n=event(o);orders.set(o.id,o);push(o);
  const worker=flow.worker();
  try{
    await worker.waitUntilReady();
    const done=once(worker,'completed');
    const result=await flow.automatic(n,q);
    expect(result.state).toBe('PREPARED');
    await done;
    expect((await state(result.id!)).state).toBe('CONFIRMED');
    expect((await flow.receive(n)).id).toBe(result.id);
    expect(fake.calls).toHaveLength(1);
  }finally{await worker.close()}
},15000);
it('B mixta y C estándar',async()=>{
  const a=await prepare(sale('2',[line(),line(3,10),line(4,5)]));
  const decision=await db.decisionRecord.findUniqueOrThrow({where:{id:(await state(a.id!)).decision}});
  expect(decision.draft).toContain('10 ×');expect(decision.draft).not.toContain('memorias');
  await flow.consume(await ticket(a.id!));
  expect((await state(a.id!)).state).toBe('CONFIRMED');
  expect((await prepare(sale('3',[line(4,5)]))).state).toBe('NOT_REQUIRED');
});
it('D pendiente, E confirmación y F cancelada',async()=>{
  expect((await prepare(sale('4',[line()],'payment_required'))).state).toBe('WAITING_PAYMENT');
  const paid={...sale('4'),last_updated:created};
  const r=await prepare(paid);
  await flow.consume(await ticket(r.id!));expect((await state(r.id!)).state).toBe('CONFIRMED');
  expect((await prepare(sale('6',[line()],'cancelled'))).state).toBe('CANCELLED');
});
it('G cancelación antes del consumo',async()=>{
  const id=await prepared('7'),t=await ticket(id);
  await db.salesOrder.update({where:{scope_external:{scope,external:'7'}},data:{status:'cancelled'}});
  await flow.consume(t);expect((await state(id)).state).toBe('CANCELLED');
});

it('I agrupa dos órdenes, J no acepta parcial y K sin conversación',async()=>{
  changes.set('889',{complete:false});
  expect((await prepare(sale('8',[line()],'paid','889'))).state).toBe('WAITING_DATA');
  changes.delete('889');
  const r=await prepare(sale('9',[line(3)],'paid','889'));
  await flow.consume(await ticket(r.id!));
  expect((await state(r.id!)).orders).toHaveLength(2);
  expect(fake.calls.filter(x=>x.id===r.id)).toHaveLength(1);
  changes.set('811',{verified:false});
  expect((await prepare(sale('11'))).state).toBe('WAITING_DATA');
});
it.each([['12','requested','ALREADY_REQUESTED'],['13','provided','ALREADY_PROVIDED'],['14','unclear','MANUAL_REVIEW']] as const)('L/M/N %s',async(id,meaning,status)=>{
  changes.set('8'+id,{messages:[{id:'msg',created,meaning,outbound:meaning==='requested',verified:true}]});
  expect((await prepare(sale(id))).state).toBe(status);
});
it('O respuesta perdida sólo se concilia mediante lectura',async()=>{
  const id=await prepared('15'),t=await ticket(id);
  fake.control.mode='lost';await flow.consume(t);fake.control.mode='confirmed';
  expect((await state(id)).state).toBe('UNCERTAIN');
  expect(await flow.consume(t)).toBe(false);
  expect(await flow.reconcile(id)).toBe(true);replies.length=0;
  expect((await state(id)).state).toBe('CONFIRMED');
  expect(fake.calls.filter(x=>x.id===id)).toHaveLength(1);
});
it.each(['reject','accepted','late','invalid','failure','interrupt','redirect'])('respuesta %s',async mode=>{
  const external=String(200+['reject','accepted','late','invalid','failure','interrupt','redirect'].indexOf(mode));
  const id=await prepared(external),t=await ticket(id);
  fake.control.mode=mode;await flow.consume(t);fake.control.mode='confirmed';
  expect((await state(id)).state).toBe(mode==='reject'?'REJECTED':mode==='accepted'?'ACCEPTED':'UNCERTAIN');
  expect(await flow.consume(t)).toBe(false);
  expect(fake.calls.filter(x=>x.id===id)).toHaveLength(1);
  if(mode==='interrupt'){
    expect(await flow.reconcile(id)).toBe(false);replies.length=0;
    expect((await state(id)).state).toBe('UNCERTAIN');
  }
});
it('R cambio de regla',async()=>{
  const r=await prepare(sale('18',[line(2)]));
  const product=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM102',variation:'2'}});
  await run({op:'revise',product:product.id,kind:'standard',active:true,expected:1,reason:'Control',request:randomUUID()});
  await flow.consume(await ticket(r.id!));
  expect((await state(r.id!)).state).toBe('STALE');
});
it('S pérdida Redis y recuperación de trabajo, T error de almacenamiento',async()=>{
  const id=await prepared('19'),old=await ticket(id);
  expect((await state(id)).state).toBe('QUEUED');
  expect((await expire(id)).prepared).toBe(1);
  const next=await ticket(id);
  expect(await flow.consume(old)).toBe(false);
  const target=new URL(databaseUrl());target.port='1';
  const unavailable=openDatabase(target.href);
  try{
    const blocked=new PrivateFlow(unavailable,market,context,digest,new Interlock(grant(),file),windowPolicy,source,fake.channel);
    await expect(blocked.consume(next)).rejects.toThrow();
    expect(fake.calls.some(x=>x.id===id)).toBe(false);
  }finally{await unavailable.$disconnect()}
  await flow.consume(next);expect((await state(id)).state).toBe('CONFIRMED');
});
it('U corte antes y durante la escritura',async()=>{
  const id=await prepared('21'),t=await ticket(id);
  writeFileSync(file,'STOP');
  await expect(flow.consume(t)).rejects.toThrow();
  await expect(flow.dispatch(q)).rejects.toThrow();
  await expect(flow.recover()).rejects.toThrow();
  await expect(flow.receive(event(sale('22')))).rejects.toThrow();
  expect((await state(id)).state).toBe('QUEUED');
  expect(fake.calls.some(x=>x.id===id)).toBe(false);
  epoch=randomUUID();writeFileSync(file,epoch);flow=compose();
  fake.control.onArrival=()=>writeFileSync(file,'STOP');
  await flow.consume(t);expect((await state(id)).state).toBe('UNCERTAIN');
  fake.control.onArrival=()=>{};epoch=randomUUID();writeFileSync(file,epoch);flow=compose();
});
it('W longitud y X histórica',async()=>{
  changes.set('823',{limit:12});
  expect((await prepare(sale('23'))).state).toBe('MANUAL_REVIEW');
  expect((await prepare({...sale('24'),date_created:'2020-01-01T00:00:00Z'})).state).toBe('WAITING_DATA');
  replies.length=0;
});
it('bloquea evidencia nueva y cambios durante la validación',async()=>{
  const id=await prepared('25');
  changes.set('825',{available:0});
  await flow.consume(await ticket(id));expect((await state(id)).state).toBe('BLOCKED');
  const second=await prepared('26');
  const racing=compose(async phase=>{
    if(phase==='beforeArm')await db.salesOrder.update({where:{scope_external:{scope,external:'26'}},data:{status:'cancelled'}});
  });
  await racing.consume(await ticket(second));
  expect((await state(second)).state).toBe('STALE');
  expect(fake.calls.some(x=>[id,second].includes(x.id))).toBe(false);
});
it('caída antes y después de la intención',async()=>{
  for(const [id,fail] of [['31','beforeIntent'],['32','prepared']]){
    const o=sale(id),n=event(o);orders.set(id,o);push(o);
    const broken=compose(async phase=>{if(phase===fail)throw Error('crash')});
    await expect(broken.receive(n)).rejects.toThrow('crash');
    expect(await db.sendIntent.count({where:{scope,subject:'pack:8'+id}})).toBe(fail==='prepared'?1:0);
    const r=await flow.receive(n);
    expect(r.state).toBe('PREPARED');
    await flow.consume(await ticket(r.id!));expect((await state(r.id!)).state).toBe('CONFIRMED');
  }
});
it.each(['reserved','validating','armed'])('caída de reserva %s',async phase=>{
  const id=await prepared(String(41+['reserved','validating','armed'].indexOf(phase)));
  const broken=compose(async step=>{if(step===phase)throw Error('crash')});
  await expect(broken.consume(await ticket(id))).rejects.toThrow('crash');
  await expire(id);
  expect((await state(id)).state).toBe(phase==='armed'?'UNCERTAIN':'PREPARED');
  if(phase!=='armed')await flow.consume(await ticket(id));
  else expect(fake.calls.some(x=>x.id===id)).toBe(false);
});

it('una reserva vencida no puede transmitir y una respuesta tardía no confirma',async()=>{
  for(const [external,phase] of [['44','armed'],['45','transmitted']]){
    const id=await prepared(external);
    const runner=compose(async step=>{if(step===phase)await expire(id)});
    await runner.consume(await ticket(id));
    expect((await state(id)).state).toBe('UNCERTAIN');
    expect(fake.calls.filter(x=>x.id===id)).toHaveLength(phase==='armed'?0:1);
  }
});
it('P terminación real después de aceptación y antes de guardar',async()=>{
  const id=await prepared('16'),t=await ticket(id);
  const child=spawn(process.execPath,['-e',`
    const {openDatabase}=require('@lumaes/database');
    const {databaseUrl}=require('@lumaes/config');
    const {PrivateChannel}=require('./dist/market/private-channel');
    const {PrivateFlow}=require('./dist/market/private-flow');
    const {Market}=require('./dist/market/connection');
    const {Interlock}=require('./dist/market/network');
    const {Controlled}=require('./dist/market/client');
    process.once('message',async p=>{
      const db=openDatabase(databaseUrl());
      const replies=p.data.map(v=>({status:200,body:JSON.stringify(v)}));
      const market=new Market(db,p.b,p.policy,new Controlled(replies));
      const runner=new PrivateFlow(db,market,p.context,p.digest,new Interlock(p.grant,p.file),p.windowPolicy,
        async()=>p.a,new PrivateChannel(p.port,p.cert),async phase=>{
          if(phase==='transmitted'){process.send('transmitted');await new Promise(()=>{})}
        });
      await runner.consume(p.t);process.send('failed');
    });
  `],{cwd:'/workspace/apps/api',serialization:'advanced',stdio:['ignore','ignore','ignore','ipc']});
  try{
    const received=once(child,'message',{signal:AbortSignal.timeout(7000)});
    child.send({t,b,policy,context,digest,grant:grant(),file,windowPolicy,port:fake.port,cert:fake.cert,...exchange('816')});
    expect((await received)[0]).toBe('transmitted');
  }finally{const exit=once(child,'exit');child.kill('SIGKILL');await exit}
  expect(fake.accepted.has(id)).toBe(true);
  expect((await state(id)).state).toBe('SENDING');
  expect((await expire(id)).uncertain).toBe(1);
  expect(await compose().consume(t)).toBe(false);
  expect(fake.calls.filter(x=>x.id===id)).toHaveLength(1);
},15000);
it('V cien ciclos con dos consumidores, métricas de extremo a extremo',async()=>{
  const samples:number[][]=[];
  const ids:string[]=[];
  const offset=fake.calls.length;
  for(let i=0;i<100;i++){
    const external=String(1000+i),id=await prepared(external),t=await ticket(id);
    const pair=await Promise.all([flow.consume(t),compose().consume(t)]);
    expect(pair.filter(Boolean)).toHaveLength(1);
    const intent=await state(id);
    expect(intent.state).toBe('CONFIRMED');expect(intent.attempts).toBe(1);
    ids.push(id);
    const notice=await db.salesNotice.findFirstOrThrow({where:{scope,resource:external}});
    const projection=await db.salesOrder.findFirstOrThrow({where:{scope,external}});
    const evaluation=await db.catalogEvaluation.findFirstOrThrow({where:{scope,request:intent.request}});
    const decision=await db.decisionRecord.findUniqueOrThrow({where:{id:intent.decision}});
    const audit=await db.sendAudit.findMany({where:{intent:id}});
    const at=(state:string)=>+audit.find(x=>x.state===state)!.at;
    const points=[+notice.received,+projection.synced,+evaluation.created,+decision.created,+intent.created,
      at('QUEUED'),at('SENDING'),at('CONFIRMED')];
    samples.push([...points.slice(1).map((x,j)=>x-points[j]),points[7]-points[0]]);
  }
  const received=fake.calls.slice(offset);
  expect(received.length).toBe(100);
  expect(new Set(received.map(x=>x.id))).toEqual(new Set(ids));
  expect(await db.sendIntent.count({where:{id:{in:ids},state:'CONFIRMED'}})).toBe(100);
  const stats=samples[0].map((_,i)=>{
    const a=samples.map(x=>x[i]).sort((x,y)=>x-y);
    return [(a[49]+a[50])/2,a[94],a[98],a[99]];
  });
  console.log('F113 cycles=100 decisions=100 consumers=200 jobs=100 persisted='+ids.length+' received='+received.length+
    ' confirmed=100 duplicate=0 uncertain=0 retries=0 errors=0 ms='+JSON.stringify(stats));
},120000);
it('contratos protegidos y trazabilidad',async()=>{
  const summary=await run({op:'sendSummary'});
  expect(summary).toMatchObject({commercial:false,automationAllowed:false,consumer:'unknown'});
  const id=fake.calls[0].id;
  expect(await run({op:'sendHistory',id})).toMatchObject({row:{state:'CONFIRMED',attempts:1}});
  await expect(run({op:'sendHistory',id:randomUUID()})).rejects.toMatchObject({status:404});
  await expect(run({op:'sendSummary',seller:b.seller})).rejects.toMatchObject({status:400});
  await expect(run({op:'send',id})).rejects.toMatchObject({status:400});
  expect(controlled.seen.filter(x=>x.url.includes('/messages/')).every(x=>x.method==='GET'&&
    new URL(x.url).searchParams.get('mark_as_read')==='false')).toBe(true);
});
it('F115 catálogo completo, búsqueda, estados e historial',async()=>{
  expect(await run({op:'catalogPage',size:1,page:2})).toMatchObject({total:19,page:2});
  expect(await run({op:'catalogPage',search:'BAMBU-1'})).toMatchObject({total:2});
  expect(await run({op:'catalogPage',search:'MLM106',classification:'ambiguous',configuration:'conflict'})).toMatchObject({total:1});
  expect(await run({op:'catalogPage',configuration:'inactive'})).toMatchObject({total:1});
  expect(await run({op:'catalogPage',search:'MLM108'})).toMatchObject({history:expect.arrayContaining([expect.objectContaining({version:2})])});
});
it('F115 monitoreo global más allá de la página 50',async()=>{
  const query={op:'sendPage',state:'CONFIRMED',page:2,size:50};
  expect(await run(query)).toMatchObject({total:110,rows:expect.any(Array),consumer:'unknown',interlock:'unknown'});
  expect((await run(query) as {rows:unknown[]}).rows).toHaveLength(50);
  expect(await run({...query,sale:'1001',page:1})).toMatchObject({total:1});
  expect(await run({...query,id:randomUUID()})).toMatchObject({total:0,rows:[],oldestMs:null});
  expect(await run({op:'sendPage',state:'UNCERTAIN'})).toMatchObject({total:10});
});
it.each([{size:51},{page:0},{state:'SENT'},{from:'bad'},{seller:'1'},{id:'bad'},{generation:randomUUID()}])('F115 filtros inválidos %j',async bad=>{
  await expect(run({op:'sendPage',...bad})).rejects.toMatchObject({status:400});
});
it('F115 venta, paquete, múltiples evaluaciones y lectura pura',async()=>{
  const read=(sale:string)=>run({op:'orderPersonalization',sale});
  await expect(read('99999999')).rejects.toMatchObject({status:404});
  expect(await read('8')).toMatchObject({pack:'889',requests:expect.arrayContaining([expect.objectContaining({
    sends:expect.arrayContaining([expect.objectContaining({row:expect.objectContaining({state:'CONFIRMED'})})])})])});
  expect(await read('202')).toMatchObject({requests:[{sends:[{row:{state:'UNCERTAIN'}}]}]});
  await run({op:'evaluate',orders:['1001'],request:randomUUID()});
  const n=await db.catalogEvaluation.count({where:{scope}});
  expect(await read('1001')).toMatchObject({total:2});
  expect(await db.catalogEvaluation.count({where:{scope}})).toBe(n);
});
const draftInput={op:'templateCreate',name:'Nombres',expected:1,reason:'Prueba',body:'Indica {productos}.',ceiling:320};
it.each(['','<script>{productos}</script>','{secret}','texto','{{productos}}','a {productos} {productos}','x'.repeat(350)+'{productos}'])('F115 plantilla inválida %#',async body=>{
  await expect(run({...draftInput,body})).rejects.toMatchObject({status:400});
});
it('F115 edición concurrente contra consumo, historial, activación y conservación',async()=>{
  const id=await prepared('720'),t=await ticket(id);
  const keys=await db.sendKey.count(),calls=fake.calls.length;
  const prior=await db.sendIntent.count({where:{scope,state:{in:['UNCERTAIN','CONFIRMED']}}});
  const runner=compose(async step=>{
    if(step!=='beforeArm')return;
    const pair=await Promise.allSettled([run(draftInput),run(draftInput)]);
    expect(pair.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    expect(pair.find(x=>x.status==='rejected')).toMatchObject({reason:{status:409}});
  });
  await runner.consume(t);
  expect((await state(id)).attempts).toBe(0);
  expect(await run({op:'decisionCurrent',request:(await state(id)).request})).toMatchObject({records:[{draft:null,state:'STALE'}]});
  const list=await run({op:'templateList'}) as {rows:{id:string}[]};
  const first=list.rows[0].id;
  const product=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM101',variation:'1'}});
  const lines=[{product:product.id,quantity:'20'}];
  expect(await run({op:'templatePreview',id:first,lines})).toMatchObject({errors:[],text:expect.stringContaining('20')});
  const revised=await run({...draftInput,op:'templateRevise',id:first,expected:2,ceiling:22}) as {id:string};
  expect(await run({op:'templatePreview',id:revised.id,lines})).toMatchObject({text:null,errors:['invalid_or_too_long']});
  await expect(run({...draftInput,op:'templateRevise',id:first,expected:3})).rejects.toMatchObject({status:409});
  const enabled=await run({op:'templateActivate',id:revised.id,expected:3,reason:'Activar'}) as {id:string};
  const off=await run({op:'templateDeactivate',id:enabled.id,expected:4,reason:'Pausa'}) as {id:string};
  expect(await run({op:'templateDetail',id:off.id})).toMatchObject({current:null,head:5,row:{active:false}});
  const original=list.rows[1].id;
  await run({op:'templateActivate',id:original,expected:5,reason:'Restaurar'});
  expect(await db.sendKey.count()).toBe(keys);
  expect(await db.sendIntent.count({where:{scope,state:{in:['UNCERTAIN','CONFIRMED']}}})).toBe(prior);
  expect(fake.calls.length).toBe(calls);
});

it('F115 decisión y evaluación concurrentes con edición',async()=>{
  const request=randomUUID();
  await run({op:'evaluate',orders:['1001'],request});
  const [decision,revision]=await Promise.all([run({op:'decide',request}),
    run({...draftInput,expected:6,name:'Revisión'})]);
  expect(decision).toMatchObject({automationAllowed:false});
  expect(revision).toMatchObject({head:7});
  expect(await run({op:'decisionReview',size:1,reason:'previous_contact'})).toMatchObject({size:1,page:1});
});
it.each([{name:''},{ceiling:351},{ceiling:0},{body:'Hola {productos} {productos}'},{actor:randomUUID()}])('F115 configuración inválida %#',async change=>{
  await expect(run({...draftInput,expected:7,...change})).rejects.toMatchObject({status:400});
});

it('Q cambio de generación y revocación',async()=>{
  const id=await prepared('50'),t=await ticket(id),old=flow;
  const oldScope=scope;
  await connect();
  expect(scope).not.toBe(oldScope);
  await expect(run({op:'orderPersonalization',sale:'1001'})).rejects.toMatchObject({status:404});
  expect(await run({op:'sendPage'})).toMatchObject({total:0,rows:[]});
  await expect(old.consume(t)).rejects.toThrow();
  expect(await flow.consume(t)).toBe(false);
  await expect(run({op:'sendHistory',id})).rejects.toMatchObject({status:404});
  expect((await prepare(sale('50'))).state).toBe('BLOCKED');
  const held=await prepared('51');
  await db.adminSession.update({where:{digest},data:{revokedAt:new Date()}});
  await expect(run({op:'sendSummary'})).rejects.toMatchObject({status:401});
  await expect(flow.dispatch(q)).rejects.toThrow();
  expect((await state(held)).state).toBe('PREPARED');
  const grouped=await db.sendIntent.groupBy({by:['state'],where:{scope:oldScope},_count:true});
  console.log('F113 outcomes',JSON.stringify(grouped));
  console.log('F113 provider total='+fake.calls.length+' unique='+new Set(fake.calls.map(x=>x.id)).size);
  expect(new Set(fake.calls.map(x=>x.id)).size).toBe(fake.calls.length);
});
