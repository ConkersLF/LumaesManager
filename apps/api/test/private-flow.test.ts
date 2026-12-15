import {mexicoMidnight} from '@lumaes/contracts';
import type {PersonalizationResponses} from '@lumaes/contracts';
import {createRequire} from 'node:module';
import {Queue} from 'bullmq';
import {ReplyFlow} from '../src/market/replies';
import {Sales} from '../src/market/sales';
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


const custody=randomBytes(32),buyer='9007199254740993111';
const routes=new Map<string,{pack:string;conversation:string;buyer:string;members:string[];complete:boolean}>();
const openReplies=(hook?:(s:string)=>Promise<void>)=>ReplyFlow.open(db,market,{userId:actor,digest},
  new Interlock(grant(),file),custody,key=>routes.get(key)!,hook);
const messageDate=new Date().toISOString();
function incoming(no:number,pack='81',members=['1'],text='Texto sintético compartido',date=messageDate){
  const external=no.toString(16).padStart(32,'0'),conversation='fixture-chat-'+pack;
  const route={pack,conversation,buyer,members,complete:true};routes.set(external,route);
  const notification={id:randomUUID(),topic:'messages',resource:external,actions:['created'],
    sent:date,user_id:b.seller,application_id:b.application};
  const page={paging:{offset:0,limit:10,total:1},pack_id:pack,
    conversation_status:{status:'active',path:'/packs/'+pack+'/sellers/'+b.seller+'/conversations/agent'},
    messages:[{id:external,conversation_id:conversation,from:{user_id:buyer},to:{user_id:b.seller},
      message_date:{created:date},text,attachments:[] as {id:string;name:string;type:string;size:number}[]}]};
  return {notification,page,route};
}
async function getReply(x:ReturnType<typeof incoming>,origin:'created'|'sync'|'reconcile'='created'){
  const reader=await openReplies(),notice=await reader.receive(x.notification,origin);
  const t=(await reader.reserve()).find(k=>k.id===notice)!;
  push(x.page);expect(await reader.consume(t)).toBe(true);
  return db.replySource.findUniqueOrThrow({where:{notice}});
}
async function project(o:Order){
  const sales=await Sales.contract(db,market);
  const notice=await sales.receive(event(o));
  push(o);await sales.consume((await sales.reserve(1,notice))[0]);
}
it('F121 A respuesta posterior con evidencia y solicitud',async()=>{
  const x=incoming(1,'81',['1'],'Nombres de ensayo',new Date().toISOString());
  const r=await getReply(x);
  expect(r.state).toBe('CORRELATED');expect(r.intents).toHaveLength(1);expect(r.requests).toHaveLength(1);
  const report=await run({op:'replyPage',request:r.requests[0],notice:r.notice});
  expect(report).toMatchObject({complete:false,total:1,rows:[{message:{direction:'incoming'}}]});
  expect(JSON.stringify(report)).not.toContain('Nombres de ensayo');
  expect(JSON.stringify(report)).not.toContain(buyer);
  await expect(run({op:'replyPage',seller:b.seller})).rejects.toMatchObject({status:400});
});
it('F121 B respuesta previa sin exigir intención',async()=>{
  await project(sale('810',[line(1),line(2),line(3),line(4),line(5),line(6),line(8)]));
  const r=await getReply(incoming(2,'8810',['810'],'Veinte nombres de ejemplo'));
  expect(r.state).toBe('CORRELATED');expect(r.requests).toEqual([]);
  const request=randomUUID();
  await run({op:'evaluate',orders:['810'],request});
  expect(await run({op:'decide',request})).toMatchObject({state:'MANUAL_REVIEW',reason:'incoming_review',draft:null});
});
it('F121 C reentrega de notificación y rechazo de read',async()=>{
  const reader=await openReplies(),x=incoming(3);
  const r=await getReply(x);
  expect(await reader.receive(x.notification)).toBe(r.notice);
  expect(await reader.reserve()).toEqual([]);
  await expect(reader.receive({...x.notification,actions:['read']})).rejects.toThrow();
});
it('F121 D dos textos idénticos, claves distintas',async()=>{
  const a=await getReply(incoming(4)),b2=await getReply(incoming(5));
  expect(a.reply).not.toBe(b2.reply);
});
it('F121 E cien ciclos con dos participantes',async()=>{
  const a=await openReplies(),b2=await openReplies(),ids:string[]=[];
  const start=controlled.seen.length,sent=fake.calls.length;
  for(let i=0;i<100;i++){
    const x=incoming(10000+i);
    const notices=await Promise.all([a.receive(x.notification),b2.receive({...x.notification,id:randomUUID()},'sync')]);
    ids.push(...notices);
    const tickets=await a.reserve();expect(tickets).toHaveLength(2);
    push(x.page);push(x.page);
    expect(await Promise.all([a.consume(tickets[0]),b2.consume(tickets[1])])).toEqual([true,true]);
  }
  const rows=await db.replySource.findMany({where:{scope,notice:{in:ids}}});
  const unique=new Set(rows.map(x=>x.reply));
  expect(unique.size).toBe(100);
  expect(rows.filter(r=>r.duplicate)).toHaveLength(100);
  expect(rows.filter(r=>r.state==='CORRELATED')).toHaveLength(200);
  expect(await db.buyerReply.count({where:{tenant:a.tenant,id:{in:[...unique] as string[]}}})).toBe(100);
  expect(await db.salesNotice.count({where:{id:{in:ids},status:'DONE'}})).toBe(200);
  const reads=controlled.seen.slice(start);
  expect(reads).toHaveLength(200);
  expect(reads.every(r=>r.method==='GET'&&new URL(r.url).searchParams.get('mark_as_read')==='false')).toBe(true);
  expect(fake.calls.length).toBe(sent);
  console.log('F121 notifications='+ids.length+' unique='+unique.size+' duplicates=100 persisted=100 correlated=100 ambiguous=0 pending=0 errors=0 marked=0 writes=0');
},120000);
it('F121 F entrega tardía y contradicción preservada',async()=>{
  const a=await getReply(incoming(6));
  const r=await getReply(incoming(6,'81',['1'],'Texto alternativo',timestamp),'reconcile');
  expect(r.reply).toBe(a.reply);expect(r.state).toBe('MANUAL_REVIEW');expect(r.conflict).toBeTruthy();
  expect((await db.buyerReply.findUniqueOrThrow({where:{id:a.reply!}})).reported.toISOString()).toBe(messageDate);
});
it('F121 G paquete compartido',async()=>{
  const r=await getReply(incoming(7,'889',['8','9']));
  expect(r.orders).toEqual(['8','9']);expect(r.state).toBe('CORRELATED');
});
it('F121 H paquete incompleto',async()=>{
  const r=await getReply(incoming(8,'889',['8']));
  expect(r.state).toBe('MANUAL_REVIEW');expect(r.orders).toEqual([]);
});
it('F121 I dos solicitudes candidatas requieren revisión',async()=>{
  const request=randomUUID();
  await run({op:'evaluate',orders:['12'],request});
  await run({op:'decide',request});
  const r=await getReply(incoming(9,'812',['12'],'Datos adicionales',new Date().toISOString()));
  expect(r.state).toBe('AMBIGUOUS');expect(r.requests).toHaveLength(2);
  expect(await run({op:'replyPage',state:'AMBIGUOUS'})).toMatchObject({total:1});
});
it('F121 J sin venta',async()=>{
  expect((await getReply(incoming(10,'9900',[]))).state).toBe('UNMATCHED');
});
it('F121 K vendedor ajeno',async()=>{
  const reader=await openReplies();
  await expect(reader.receive({...incoming(11).notification,user_id:'1'})).rejects.toThrow();
});
it('F121 L cancelación posterior sin pérdida',async()=>{
  await project(sale('811'));
  const r=await getReply(incoming(12,'8811',['811']));
  await db.salesOrder.update({where:{scope_external:{scope,external:'811'}},data:{status:'cancelled'}});
  expect(await run({op:'replyPage',notice:r.notice})).toMatchObject({rows:[{state:'BLOCKED',message:{id:r.reply}}]});
});
it('F121 M y N instrucciones parciales y correcciones',async()=>{
  const rows=[];
  for(const [i,text] of ['Primeras diez piezas','Otras diez con fecha 01-01','Corrección de pieza tres'].entries())
    rows.push((await getReply(incoming(13+i,'81',['1'],text))).reply);
  expect(new Set(rows).size).toBe(3);
  expect(await run({op:'replyPage',sale:'1',page:2,size:10})).toMatchObject({complete:false,requiresReview:true});
});
it('F121 O referencia sin descarga',async()=>{
  const x=incoming(16);
  x.page.messages[0].attachments.push({id:'design-1',name:'../logo.png',type:'image/png',size:123});
  const start=controlled.seen.length;
  const r=await getReply(x);
  expect(await run({op:'replyPage',notice:r.notice})).toMatchObject({rows:[{message:{attachments:[{name:'archivo.png',size:'123'}]}}]});
  expect(controlled.seen.length-start).toBe(1);
});

async function reclaim(notice:string){
  await db.salesNotice.update({where:{id:notice},data:{due:new Date(0)}});
}
it('F121 P Redis fuera de servicio, trabajo perdido y reinicio',async()=>{
  const reader=await openReplies(),x=incoming(18);
  const notice=await reader.receive(x.notification);
  const offline=new Queue<{id:string;owner:string}>('reply-'+scope.slice(-64),{connection:{host:'127.0.0.1',port:1,retryStrategy:()=>null,maxRetriesPerRequest:1,enableOfflineQueue:false}});
  offline.on('error',()=>{});
  await expect(reader.dispatch(offline)).rejects.toThrow();
  await offline.close().catch(()=>{});
  expect(await db.salesNotice.count({where:{id:notice,status:'LEASED'}})).toBe(1);
  await reclaim(notice);
  const queue=reader.queue();await queue.waitUntilReady();
  const [old]=await reader.dispatch(queue);
  const job=await queue.getJob(old.owner);
  expect(Object.keys(job!.data).sort()).toEqual(['id','owner']);await job!.remove();
  await reclaim(notice);
  const next=await openReplies();
  expect(await next.consume(old)).toBe(false);
  const worker=next.worker();
  try{
    await worker.waitUntilReady();
    push(x.page);
    const done=once(worker,'completed');
    await next.dispatch(queue);await done;
    expect(await db.salesNotice.count({where:{id:notice,status:'DONE'}})).toBe(1);
  }finally{await worker.close();await queue.close()}
},20000);
it('F121 Q PostgreSQL indisponible, no hay confirmación',async()=>{
  const url=new URL(databaseUrl());url.port='1';
  const unavailable=openDatabase(url.href),x=incoming(19);
  try{
    const reader=await ReplyFlow.open(unavailable,market,{userId:actor,digest},new Interlock(grant(),file),custody,()=>x.route);
    await expect(reader.receive(x.notification)).rejects.toThrow();
  }finally{await unavailable.$disconnect()}
});
it('F121 T respuesta al revalidar antes de SENDING',async()=>{
  const id=await prepared('820'),t=await ticket(id),n=fake.calls.length;
  const runner=compose(async step=>{
    if(step==='beforeArm')await getReply(incoming(20,'8820',['820']));
  });
  await runner.consume(t);
  expect((await state(id)).attempts).toBe(0);expect(fake.calls.length).toBe(n);
});
it.each(['read','beforeCommit','committed'])('F121 interrupción %s',async phase=>{
  const reader=await openReplies(async s=>{if(s===phase)throw Error('interrupted')});
  const x=incoming(30+['read','beforeCommit','committed'].indexOf(phase));
  const notice=await reader.receive(x.notification);
  const [old]=await (await openReplies()).reserve();
  push(x.page);
  await expect(reader.consume(old)).rejects.toThrow('interrupted');
  const fresh=await openReplies();
  if(phase!=='committed'){
    await reclaim(notice);
    const [next]=await fresh.reserve();push(x.page);
    expect(await fresh.consume(next)).toBe(true);
  }
  expect(await fresh.consume(old)).toBe(false);
  expect((await db.replySource.findUniqueOrThrow({where:{notice}})).reply).toBeTruthy();
});
it('F121 proceso terminado después de consulta',async()=>{
 const x=incoming(35),reader=await openReplies();
 const notice=await reader.receive(x.notification),[t]=await reader.reserve();
 const child=spawn(process.execPath,['-e',`
   const {openDatabase}=require('@lumaes/database');
   const {databaseUrl}=require('@lumaes/config');
   const {Market}=require('./dist/market/connection');
   const {Interlock}=require('./dist/market/network');
   const {Controlled}=require('./dist/market/client');
   const {ReplyFlow}=require('./dist/market/replies');
   process.once('message',async p=>{
     const db=openDatabase(databaseUrl());
     const market=new Market(db,p.b,p.policy,new Controlled([{status:200,body:JSON.stringify(p.x.page)}]));
     const reader=await ReplyFlow.open(db,market,p.actor,new Interlock(p.grant,p.file),p.key,()=>p.x.route,async step=>{
       if(step==='read'){process.send('read');await new Promise(()=>{})}
     });
     await reader.consume(p.t);process.send('failed');
   });
 `],{cwd:'/workspace/apps/api',serialization:'advanced',stdio:['ignore','ignore','ignore','ipc']});
 try{
   const signal=once(child,'message',{signal:AbortSignal.timeout(8000)});
   child.send({x,t,b,policy,actor:{userId:actor,digest},grant:grant(),file,key:custody});
   expect((await signal)[0]).toBe('read');
 }finally{if(child.exitCode===null){const done=once(child,'exit');child.kill('SIGKILL');await done}}
 await reclaim(notice);
 const [next]=await reader.reserve();push(x.page);expect(await reader.consume(next)).toBe(true);
},15000);
it('F121 paginación controlada, página vacía y lectura tardía',async()=>{
 const x=incoming(36),reader=await openReplies();
 const notice=await reader.receive(x.notification);
 const [t]=await reader.reserve();
 push({...x.page,messages:[],paging:{offset:0,limit:10,total:0}});
 expect(await reader.consume(t)).toBe(false);
 await reclaim(notice);
 const [next]=await reader.reserve();
 push({...incoming(37).page,paging:{offset:0,limit:10,total:2}});
 push({...x.page,paging:{offset:1,limit:10,total:2}});
 expect(await reader.consume(next)).toBe(true);
});


it('F121 proyección única, procedencia paginada e historial de acceso',async()=>{
  const first=await getReply(incoming(41,'8721',[]));
  await getReply(incoming(41,'8721',[]),'sync');
  const query={op:'replyPage',conversation:'fixture-chat-8721'};
  expect(await run(query)).toMatchObject({total:1});
  expect(await run({...query,provenance:true,size:1,page:2})).toMatchObject({total:2,page:2});
  const result=await run({op:'replyPage',notice:first.notice});
  expect(result).toMatchObject({rows:[{history:expect.arrayContaining([expect.objectContaining({event:'RECEIVED'})])}]});
  expect(await db.replyAudit.count({where:{notice:first.notice,event:'ACCESS'}})).toBeGreaterThan(0);
  await expect(run({...query,provenance:'true'})).rejects.toMatchObject({status:400});
});
it('F121 reserva vencida durante lectura no sustituye evidencia',async()=>{
  const x=incoming(43),reader=await openReplies();
  const notice=await reader.receive(x.notification),[old]=await reader.reserve();
  const slow=await openReplies(async step=>{if(step==='read')await reclaim(notice)});
  push(x.page);expect(await slow.consume(old)).toBe(false);
  const [next]=await reader.reserve();push(x.page);expect(await reader.consume(next)).toBe(true);
  expect(await reader.consume(old)).toBe(false);
});
it('F121 REVIEW anterior intacto y sin incorporación automática',async()=>{
  const sales=await Sales.contract(db,market),x=incoming(45);
  const old=await sales.receive(x.notification,'messages');
  expect(await (await openReplies()).receive(x.notification)).toBe(old);
  expect((await db.salesNotice.findUniqueOrThrow({where:{id:old}})).status).toBe('REVIEW');
  expect(await db.replySource.count({where:{notice:old}})).toBe(0);
});
it('F121 rechaza remitente sin acreditar y agota reintentos sin fabricar mensaje',async()=>{
  const x=incoming(46),reader=await openReplies();
  x.page.messages[0].from.user_id='999';
  const notice=await reader.receive(x.notification);
  for(let i=0;i<5;i++){
    await reclaim(notice);
    const [t]=await reader.reserve();push(x.page);expect(await reader.consume(t)).toBe(false);
  }
  expect(await db.replySource.findUnique({where:{notice}})).toMatchObject({reply:null,state:'BLOCKED'});
  expect(await reader.reserve()).toEqual([]);
});

import {loadRing,readMessage,type Ring} from '../src/market/custody';
import {mkdirSync} from 'node:fs';
const ring:Ring={active:'content-v1',keys:new Map([['content-v1',randomBytes(32)],['content-v2',randomBytes(32)]]),
 legacy:custody,integrity:randomBytes(32),alias:randomBytes(32)};
const nextRing={...ring,active:'content-v2'};
const edit=(input:unknown,r=ring)=>catalog(db,context,digest,input,r);
async function setupPieces(id:string,items=[line()]){
 await project(sale(id,items));
 const evaluation=randomUUID();
 const result=await run({op:'evaluate',request:evaluation,orders:[id]}) as {lines:{id:string;item:string;variation:string}[]};
 const base={sale:id,line:result.lines[0].id};
 const save={...base,op:'pieceSave',reason:'Ensayo',expected:0,evaluation,plan:{common:{text:'Sintético'}}};
 return {save,lines:result.lines,read:{...base,op:'pieceRead'}};
}
const names=(length:number)=>Array.from({length},(_,i)=>({piece:i+1,fields:{name:'Á'+i}}));
it('F122 A compartida',async()=>{
 const {save}=await setupPieces('9201',[line(1,100)]);
 expect(await edit(save)).toMatchObject({assigned:100,pending:0,state:'RECORDED'});
});
it('F122 B individuales',async()=>{
 const {save}=await setupPieces('9202');
 expect(await edit({...save,plan:{units:names(20)}})).toMatchObject({assigned:20});
});
it('F122 C rangos',async()=>{
 const {save}=await setupPieces('9203');
 const groups=[[1,8],[9,15],[16,20]].map(([from,to])=>({from,to,fields:{name:String(from)}}));
 expect(await edit({...save,plan:{groups}})).toMatchObject({assigned:20,pending:0});
});
it('F122 D composición',async()=>{
 const {save,read}=await setupPieces('9204');
 const plan={common:{phrase:'Ensayo',name:'A'},groups:[{from:1,to:4,fields:{design:'B'}}],units:names(20)};
 await edit({...save,plan});
 expect(await edit({...read,piece:1})).toMatchObject({effective:{fields:{phrase:'Ensayo',name:'Á0',design:'B'},
  origin:{phrase:'common',name:'unit',design:'group'},replaced:['name']}});
 await expect(edit({...save,expected:1,plan:{units:[{piece:1,fields:{name:''}}]}})).rejects.toMatchObject({status:400});
});
it('F122 E parcial',async()=>{
 const {save}=await setupPieces('9205');
 expect(await edit({...save,plan:{units:names(15)}})).toMatchObject({assigned:15,pending:5,state:'PARTIAL'});
});
it('F122 F exceso y fracciones',async()=>{
 const {save}=await setupPieces('9206');
 for(const piece of [21,0,1.2,null])await expect(edit({...save,plan:{units:[{piece,fields:{name:'A'}}]}})).rejects.toMatchObject({status:400});
});
it('F122 G superposición',async()=>{
 const {save}=await setupPieces('9207');
 const groups=[[1,8],[8,20]].map(([from,to])=>({from,to,fields:{name:String(from)}}));
 for(const plan of [{groups},{units:[...names(1),...names(1)]}])await expect(edit({...save,plan})).rejects.toMatchObject({status:409});
});
it('F122 H repetidos y unicode',async()=>{
 const {save}=await setupPieces('9208');
 const input={...save,plan:{},op:'piecePreview',list:'1. Á, B\r\n2. Á, B',column:'name'};
 expect(await edit(input)).toMatchObject({assigned:2,duplicates:[2],plan:{units:[{fields:{name:'Á, B'}},{fields:{name:'Á, B'}}]}});
 for(const list of ['1. A\n3. B','a\n\nb','1. A\nB'])await expect(edit({...input,list})).rejects.toMatchObject({status:400});
});
it('F122 I historial y SQL',async()=>{
 const {save,read}=await setupPieces('9209');
 const data=(name:string)=>({units:[{piece:3,fields:{name}}]});
 await edit({...save,plan:data('X')});
 await edit({...save,expected:1,plan:data('Y')},nextRing);
 expect(await edit({...read,version:1,piece:3},nextRing)).toMatchObject({state:'SUPERSEDED',effective:{fields:{name:'X'}}});
 expect(await edit({...read,piece:3})).toMatchObject({previous:1,effective:{fields:{name:'Y'}}});
 const history=await edit({...read,op:'pieceHistory'});
 expect(JSON.stringify(history)).not.toMatch(/sealed|plan|reason/);
 const row=await db.pieceRevision.findFirstOrThrow({where:{line:read.line,version:2}});
 await expect(db.pieceRevision.create({data:{...row,id:randomUUID(),version:3,previous:2,assigned:21}})).rejects.toThrow();
 await expect(db.pieceRevision.update({where:{id:row.id},data:{assigned:2}})).rejects.toThrow();
});
it('F122 J mixta',async()=>{
 const {save,lines}=await setupPieces('9210',[line(),line(3),line(9)]);
 for(const l of lines){
  const p=edit({...save,line:l.id});
  if(l.item==='MLM109')await expect(p).rejects.toMatchObject({status:409});
  else expect(await p).toMatchObject({assigned:20});
 }
 const page=await edit({op:'pieceList',sale:save.sale}) as {rows:unknown[]};
 expect(page).toMatchObject({source:'contract',commercial:false,automationAllowed:false});expect(page.rows).toHaveLength(2);expect(JSON.stringify(page)).not.toContain('Sintético');
 await expect(edit({...save,sale:'9209'})).rejects.toMatchObject({status:404});
});
async function allowProduct(i:number,variation:string,design:string){
 const product=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM'+(100+i),variation}});
 await run({op:'revise',product:product.id,kind:'engraving',active:true,expected:variation==='7'?0:1,reason:'Ensayo',design,additional:true,request:randomUUID()});
}
it('F122 K variantes',async()=>{
 await allowProduct(1,'7','name');
 const second=line(1,30);second.item.variation_id='7';
 const {save,lines}=await setupPieces('9211',[line(),second]);
 expect(lines).toHaveLength(2);
 for(const l of lines)expect(await edit({...save,line:l.id})).toMatchObject({assigned:l.variation==='7'?30:20});
});
it('F122 L boda',async()=>{
 const {save}=await setupPieces('9212',[line(3)]);
 expect(await edit({...save,plan:{common:{name:'A y B',phrase:'Ensayo',date:'30-12-2026',design:'C'}}})).toMatchObject({assigned:20});
});
it('F122 M archivos privados',async()=>{
 await allowProduct(4,'4','logo');
 const {save}=await setupPieces('9213',[line(4)]);
 const x=incoming(59213,'89213',['9213']);
 x.page.messages[0].attachments.push({name:'x.png',type:'image/png',id:'x',size:20},
  {name:'x.svg',type:'image/svg+xml',id:'z',size:100});
 const {notice}=await getReply(x);
 const refs=await edit({op:'replyFiles',notice,sale:save.sale}) as {files:{id:string}[]};
 expect(refs).toMatchObject({files:[{state:'UNVERIFIED'},{state:'BLOCKED'}]});
 const attempt=(i:number)=>edit({...save,notices:[notice],plan:{common:{file:refs.files[i].id}}});
 await expect(attempt(1)).rejects.toMatchObject({status:400});
 expect(await attempt(0)).toMatchObject({assigned:20});
 expect(await db.pieceSource.count({where:{notice}})).toBe(1);
});
it('F122 N origen ambiguo',async()=>{
 const {save}=await setupPieces('9214');
 const {notice}=await getReply(incoming(59214,'89214',['9215']));
 await expect(edit({...save,notices:[notice]})).rejects.toMatchObject({status:404});
 await expect(edit({op:'replyContent',sale:save.sale,notice})).rejects.toMatchObject({status:404});
});
it('F122 O cancelación',async()=>{
 const {save,read}=await setupPieces('9215');
 await edit(save);
 await db.salesOrder.update({where:{scope_external:{scope,external:save.sale}},data:{status:'cancelled'}});
 expect(await edit(read)).toMatchObject({state:'STALE'});
 await expect(edit({...save,expected:1})).rejects.toMatchObject({status:409});
});
it('F122 P cambio de cantidad',async()=>{
 const {save,read}=await setupPieces('9216');
 await edit(save);
 await project({...sale('9216',[line(1,10)]),last_updated:new Date().toISOString()});
 expect(await edit(read)).toMatchObject({state:'STALE',quantity:20});
 await expect(edit({...save,expected:1})).rejects.toMatchObject({status:409});
});
it('F122 Q dos editores 100 ciclos',async()=>{
 const {save,read}=await setupPieces('9217');
 const counts=()=>Promise.all([db.sendKey.count(),db.sendAudit.count(),db.sendIntent.count(),Promise.resolve(fake.calls.length)]);
 const prior=await counts();
 for(let expected=0;expected<100;expected++){
  const attempt=(name:string)=>edit({...save,expected,plan:{units:[{piece:1,fields:{name}}]}});
  const out=await Promise.allSettled([attempt('A'),attempt('B')]);
  expect(out.filter(x=>x.status==='rejected')).toMatchObject([{reason:{status:409}}]);
  expect(out.filter(x=>x.status==='fulfilled')).toMatchObject([{value:{version:expected+1,assigned:1}}]);
  expect(await edit({...read,piece:1})).toMatchObject({effective:{fields:{name:out[0].status==='fulfilled'?'A':'B'}}});
 }
 expect(await db.pieceRevision.count({where:{line:save.line}})).toBe(100);
 expect(await counts()).toEqual(prior);
},60000);
it('F122 R importación',async()=>{
 const {save}=await setupPieces('9218',[line(1,100)]);
 const input={...save,plan:{},column:'name',list:names(100).map(u=>u.fields.name).join('\r\n')};
 const preview=await edit({...input,op:'piecePreview'}) as {confirm:string};
 expect(preview).toMatchObject({assigned:100,pending:0});
 expect(await db.pieceRevision.count({where:{line:save.line}})).toBe(0);
 const confirmed={...input,confirm:preview.confirm};
 await expect(edit({...confirmed,list:'B'})).rejects.toMatchObject({status:409});
 expect(await edit(confirmed)).toMatchObject({assigned:100});
 await expect(edit(confirmed)).rejects.toMatchObject({status:409});
});
async function captureVersion(n:number,r:Ring){
 const x=incoming(n,'89219',['9219']);
 const reader=await ReplyFlow.open(db,market,{userId:actor,digest},new Interlock(grant(),file),r,()=>x.route);
 const notice=await reader.receive(x.notification);
 const t=(await reader.reserve()).find(k=>k.id===notice)!;
 push(x.page);expect(await reader.consume(t)).toBe(true);
 return db.replySource.findUniqueOrThrow({where:{notice}});
}
it('F122 S rotación y recuperación',async()=>{
 await setupPieces('9219');
 const dir=join(fake.dir,'keys');mkdirSync(dir,{mode:0o700});
 for(const [name,key] of [...ring.keys,['integrity',ring.integrity] as const,['alias',ring.alias] as const,['legacy',custody] as const])
  writeFileSync(join(dir,name),key,{mode:0o600});
 writeFileSync(join(dir,'active'),ring.active,{mode:0o600});
 const old=await getReply(incoming(59219,'89219',['9219']));
 const first=await captureVersion(59220,loadRing(dir)!);
 writeFileSync(join(dir,'active'),nextRing.active);
 const restored=loadRing(dir)!;
 expect(restored.active).toBe(nextRing.active);
 const fresh=await captureVersion(59221,restored);
 for(const [n,s] of [[59219,old],[59220,first],[59221,fresh]] as const){
  expect(await captureVersion(n,restored)).toMatchObject({reply:s.reply,duplicate:true,state:'CORRELATED'});
  const input={op:'replyContent',sale:'9219',notice:s.notice};
  expect(await edit(input,restored)).toMatchObject({outcome:'OK',text:'Texto sintético compartido'});
  await expect(edit({...input,sale:'9218'})).rejects.toMatchObject({status:404});
  const row=await db.buyerReply.findUniqueOrThrow({where:{id:s.reply!}});
  expect(()=>readMessage(restored,{...row,sealed:row.sealed.slice(0,-4)})).toThrow();
  expect(()=>readMessage(restored,{...row,fingerprint:'x'})).toThrow();
 }
});
it('F122 T clave ausente',async()=>{
 const {notice,reply}=await getReply(incoming(59222,'89219',['9219']));
 const input={op:'replyContent',sale:'9219',notice};
 expect(await edit(input,{...ring,legacy:undefined})).toMatchObject({outcome:'UNAVAILABLE'});
 expect(await edit(input,{...ring,legacy:randomBytes(32)})).toMatchObject({outcome:'DAMAGED'});
 expect(await edit(input)).toMatchObject({outcome:'OK',reply});
 await expect(catalog(db,context,'0'.repeat(64),input,ring)).rejects.toMatchObject({status:401});
 await expect(catalog(db,{...context,generation:randomUUID()},digest,input,ring)).rejects.toMatchObject({status:403});
});
it('F122 cambio de regla invalida la revisión',async()=>{
 const {save,read}=await setupPieces('9220',[line(3)]);
 await edit(save);
 await allowProduct(3,'3','text');
 expect(await edit(read)).toMatchObject({stale:true});
 await expect(edit({...save,expected:1})).rejects.toMatchObject({status:409});
});
import {validateUnits} from '../src/market/sufficiency';
import {decrypt,encrypt} from '../src/market/custody';
const preview=(sale:string,r=ring)=>edit({op:'assessmentPreview',sale},r) as Promise<{
 fingerprint:string;summary:{state:string;complete:number;eligible:number};rows:{line:string;rule:string;requirementVersion:number|null}[]}>;
async function configure(sale:string,alternatives:string[][],exclusions:string[][]=[]){
 const row=(await preview(sale)).rows[0];
 return edit({op:'pieceRequirements',sale,rule:row.rule,expected:row.requirementVersion??0,alternatives,exclusions});
}
const record=async(sale:string)=>edit({op:'assessmentSave',sale,expected:(await preview(sale)).fingerprint});
async function sample(sale:string,plan:unknown,fields=['name'],n=20,i=1){
 const setup=await setupPieces(sale,[line(i,n)]);
 await configure(sale,[fields]);
 await edit({...setup.save,plan});
 return setup.save;
}
const shared={common:{phrase:'A'}};
it('F123 A compartida',async()=>{
 await sample('9301',shared,['phrase'],100);
 expect(await preview('9301')).toMatchObject({summary:{state:'SUFFICIENT',complete:100}});
});
it('F123 B nombres',async()=>{
 await sample('9302',{units:names(20)});
 expect(await preview('9302')).toMatchObject({summary:{complete:20,coverage:100}});
});
it('F123 C parcial',async()=>{
 await sample('9303',{units:names(15)});
 expect(await preview('9303')).toMatchObject({summary:{complete:15,unassigned:5,state:'PARTIAL_COVERAGE'}});
});
it('F123 D cobertura sin suficiencia',async()=>{
 await sample('9304',shared);
 expect(await preview('9304')).toMatchObject({summary:{coverage:100,sufficiency:0,state:'INCOMPLETE'}});
});
it('F123 E grupos',async()=>{
 await sample('9305',{groups:[[1,8],[9,15],[16,20]].map(([from,to])=>({from,to,fields:{name:'A'}}))});
 expect(await preview('9305')).toMatchObject({summary:{complete:20}});
});
it('F123 F herencia y excepciones',async()=>{
 const save=await sample('9306',{common:{phrase:'A',text:'B'},units:names(20)},['phrase','name']);
 const request={op:'assessmentUnits',sale:save.sale,line:save.line,filter:'complete',size:1};
 expect(await edit(request)).toMatchObject({total:20,rows:[{origin:{phrase:'common',name:'unit'}}]});
 await configure(save.sale,[['phrase','name']],[['text','name']]);
 expect(await preview(save.sale)).toMatchObject({summary:{conflicts:20,state:'CONFLICT'}});
});
it('F123 G fecha opcional y alternativas',async()=>{
 await sample('9307',shared,['phrase']);
 await configure('9307',[['name'],['phrase']]);
 expect(await preview('9307')).toMatchObject({summary:{complete:20}});
});
it('F123 H fecha requerida',async()=>{
 await sample('9308',shared,['date']);
 expect(await preview('9308')).toMatchObject({summary:{incomplete:20,reasons:['MISSING_DATE']}});
});
it('F123 I archivo pendiente',async()=>{
 const sale='9213';
 await configure(sale,[['file']]);
 const result=await preview(sale);
 expect(result).toMatchObject({summary:{state:'FILE_PENDING',files:20,complete:0}});
 expect(await edit({op:'assessmentUnits',sale,line:result.rows[0].line,filter:'files',page:2,size:10})).toMatchObject({total:20});
});
it('F123 J archivo bloqueado',()=>{
 const r=validateUnits(1,{common:{file:'x'}},{alternatives:[['file']],exclusions:[]},[],new Map([['x','BLOCKED']]),'all',0,1);
 expect(r).toMatchObject({counts:{complete:0},reasons:['FILE_BLOCKED']});
});
it('F123 K estándar y personalizada',async()=>{
 const {save,lines}=await setupPieces('9311',[line(),line(9)]);
 await edit({...save,line:lines.find(x=>x.item==='MLM101')!.id,plan:{common:{date:'D'}}});
 expect(await preview('9311')).toMatchObject({summary:{acquired:'40',eligible:20,complete:20}});
});
it('F123 L desconocida',async()=>{
 await setupPieces('9312',[line(5)]);
 expect(await preview('9312')).toMatchObject({summary:{state:'MANUAL_REVIEW',reasons:expect.arrayContaining(['UNKNOWN'])}});
});
it('F123 M ambigua',async()=>{
 await setupPieces('9313',[line(6)]);
 expect(await preview('9313')).toMatchObject({summary:{state:'MANUAL_REVIEW',reasons:expect.arrayContaining(['AMBIGUOUS'])}});
});
const currentAssessment=(sale:string)=>edit({op:'assessmentCurrent',sale});
it('F123 N cantidad',async()=>{
 await sample('9314',shared,['phrase']);
 await record('9314');
 await project({...sale('9314',[line(1,10)]),last_updated:new Date().toISOString()});
 expect(await currentAssessment('9314')).toMatchObject({status:'STALE',summary:{eligible:10,complete:0}});
});
it('F123 O regla y requisitos',async()=>{
 await sample('9315',shared,['phrase'],20,3);
 await record('9315');
 await configure('9315',[['name']]);
 expect(await currentAssessment('9315')).toMatchObject({status:'STALE'});
 const product=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM103',variation:'3'}});
 await run({op:'revise',product:product.id,kind:'standard',active:true,expected:2,reason:'Validar',request:randomUUID()});
 expect(await preview('9315')).toMatchObject({summary:{state:'STALE',reasons:expect.arrayContaining(['RULE_CHANGED'])}});
});
it('F123 P corrección e historial',async()=>{
 const save=await sample('9316',shared,['phrase']);
 await record(save.sale);
 await edit({...save,expected:1});
 expect(await edit({op:'assessmentHistory',sale:save.sale})).toMatchObject({rows:[{current:false,state:'STALE'}]});
});
it('F123 Q cancelación',async()=>{
 const save=await sample('9317',shared,['phrase']);
 await record(save.sale);
 await db.salesOrder.update({where:{scope_external:{scope,external:save.sale}},data:{status:'cancelled'}});
 expect(await currentAssessment(save.sale)).toMatchObject({status:'STALE',summary:{state:'CANCELLED',complete:0}});
});
it('F123 R ausencia',async()=>{
 await sample('9318',shared,['phrase']);
 expect(await preview('9318',{...ring,keys:new Map()})).toMatchObject({summary:{complete:0,reasons:expect.arrayContaining(['UNAVAILABLE'])}});
});
it('F123 S integridad',async()=>{
 const sealed=encrypt(ring,'test','synthetic');
 expect(()=>decrypt(ring,'test',sealed.slice(0,-4))).toThrow();
 expect(await preview('9318',{...ring,keys:new Map([[ring.active,randomBytes(32)]])})).toMatchObject({summary:{complete:0,reasons:expect.arrayContaining(['DAMAGED'])}});
});
it('F123 T evaluación concurrente',async()=>{
 const sale='9320';
 await sample(sale,shared,['phrase']);
 const request={op:'assessmentSave',sale,expected:(await preview(sale)).fingerprint};
 const [a,b]=await Promise.all([edit(request),edit(request)]);
 expect(a).toEqual(b);
 expect(await edit({op:'assessmentHistory',sale})).toMatchObject({total:1});
});
it('F123 U evaluación contra edición',async()=>{
 const save=await sample('9321',shared,['phrase']);
 const sale=save.sale;
 let persisted=0,conflicts=0;
 for(let i=0;i<100;i++){
  const request={op:'assessmentSave',sale,expected:(await preview(sale)).fingerprint};
  const evaluate=()=>edit(request),change=()=>edit({...save,expected:i+1,plan:{common:{phrase:String(i)}}});
  const results=await Promise.allSettled(i%2?[change(),evaluate()]:[evaluate(),change()]);
  expect(results[i%2?0:1].status).toBe('fulfilled');
  const result=results[i%2?1:0];
  if(result.status==='fulfilled')persisted++;
  else{expect(result.reason).toMatchObject({status:409});conflicts++}
  const current=await currentAssessment(sale);
  expect(current).toMatchObject({saved:null,rows:[{version:i+2}]});
 }
 expect(await db.pieceRevision.count({where:{line:save.line}})).toBe(101);
 expect(await edit({op:'assessmentHistory',sale})).toMatchObject({total:persisted});
 console.log('F123 races',JSON.stringify({attempts:100,persisted,conflicts,edits:100,stale:persisted,falseCurrent:0}));
},60000);
async function measurePieces(n:number){
 const sale=String(940000+n);
 await sample(sale,shared,['phrase'],n);
 const memory=process.memoryUsage().heapUsed,start=performance.now();
 const result=await preview(sale);
 const ms=performance.now()-start,heap=process.memoryUsage().heapUsed-memory;
 expect(result.summary).toMatchObject({complete:n,assigned:n,eligible:n});
 console.log('F123 size',JSON.stringify({n,ms:Number(ms.toFixed(2)),heap,bytes:Buffer.byteLength(JSON.stringify(result))}));
}
it('F123 V escala',async()=>{for(const n of [1,20,100,500,1000])await measurePieces(n)});
it('F123 W límite',async()=>{await measurePieces(10000)});
it('F123 X sin configuración',async()=>{
 const {save}=await setupPieces('9324',[line(8)]);
 await edit(save);
 expect(await preview(save.sale)).toMatchObject({summary:{state:'MANUAL_REVIEW',reasons:['NO_REQUIREMENTS']}});
});
it('F123 Y nuevo mensaje',async()=>{
 const {sale}=await sample('9325',shared,['phrase']);
 await record(sale);
 await getReply(incoming(69325,'89325',[sale]));
 expect(await currentAssessment(sale)).toMatchObject({status:'STALE',summary:{complete:0,reasons:['MESSAGE_REVIEW']}});
});
it('F123 Z sin efectos comerciales',async()=>{
 const {sale}=await sample('9326',shared,['phrase']);
 const counts=()=>Promise.all([db.sendKey.count(),db.sendAudit.count(),db.sendIntent.count(),db.decisionRecord.count(),fake.calls.length]);
 const prior=await counts();
 expect(await record(sale)).toMatchObject({approved:false,commercial:false,automationAllowed:false,production:false,status:'SUFFICIENT'});
 expect(await counts()).toEqual(prior);
 const request={op:'assessmentCurrent',sale};
 await expect(catalog(db,{...context,generation:randomUUID()},digest,request,ring)).rejects.toMatchObject({status:403});
 await expect(edit({...request,seller:'1'})).rejects.toMatchObject({status:400});
});
it('F123 cobertura completa y suficiencia parcial',async()=>{
 const {sale}=await sample('9327',{...shared,units:names(15)},['name']);
 const p=await preview(sale);
 expect(p.summary).toMatchObject({coverage:100,sufficiency:75,complete:15,incomplete:5});
 expect(JSON.stringify(p)).not.toContain('Á0');
 expect(await edit({op:'assessmentHistory',sale})).toMatchObject({total:0});
 await expect(edit({op:'pieceRequirements',sale,expected:0,rule:p.rows[0].rule,alternatives:[['name']]})).rejects.toMatchObject({status:409});
 await expect(edit({op:'pieceRequirements',sale,expected:p.rows[0].requirementVersion,rule:p.rows[0].rule,alternatives:[['unsafe']]})).rejects.toMatchObject({status:400});
});
it('F123 sin plan y detalle indisponible',async()=>{
 await setupPieces('9328');
 expect(await preview('9328')).toMatchObject({summary:{state:'UNASSIGNED',unassigned:20}});
 expect(await preview('9318',{...ring,keys:new Map()})).toMatchObject({summary:{assigned:20,complete:0,review:20}});
 expect(await currentAssessment('9328')).toMatchObject({status:'UNASSESSED'});
});
it('F123 variantes en el mismo paquete y aislamiento de ventas',async()=>{
 const other=line(1,30);other.item.variation_id='7';
 const {save,lines}=await setupPieces('9329',[line(),other]);
 const p=await preview(save.sale);
 const variant=lines.find(x=>x.variation==='7')!;
 const rule=p.rows.find(x=>x.line===variant.id)!.rule;
 await edit({op:'pieceRequirements',sale:save.sale,rule,expected:0,alternatives:[['phrase']]});
 await edit({...save,line:variant.id,plan:shared});
 await project({...sale('9330'),pack_id:'89329'});
 expect(await preview(save.sale)).toMatchObject({summary:{eligible:50,assigned:30,complete:30}});
 expect(await preview('9330')).toMatchObject({summary:{eligible:20,assigned:0}});
 await expect(edit({op:'assessmentUnits',sale:'9330',line:variant.id})).rejects.toMatchObject({status:404});
});
type Job={sale:string;line:string;n:number;save:Awaited<ReturnType<typeof sample>>};
type Progress={version:number;fingerprint:string;stage:string;attempts:number;states:Record<string,number>;approval:string};
const progress=(sale:string)=>edit({op:'workStatus',sale}) as Promise<Progress>;
const selection=(j:Job,a=1,b=j.n)=>({line:j.line,ranges:[[a,b]],count:b-a+1});
async function command(j:Job,action:string,extra:Record<string,unknown>={}){
 const {fingerprint,version}=await progress(j.sale);
 return {op:'workApply',sale:j.sale,expected:version,fingerprint,action,reason:'CHECKED',request:randomUUID(),
  ...(['PREPARE','START','ENGRAVE','INCIDENT','REPLACE','VERIFY','FAIL'].includes(action)?selection(j):{}),
  ...(action==='APPROVE'?{human:true}:{}),...extra};
}
const perform=async(j:Job,action:string,extra:Record<string,unknown>={})=>edit(await command(j,action,extra));
async function job(sale:string,n=20,plan:unknown=shared,fields=['phrase'],i=1){
 const save=await sample(sale,plan,fields,n,i);
 await record(sale);
 return {sale,n,line:save.line,save};
}
async function advance(j:Job,...steps:string[]){
 for(const action of steps)await perform(j,action);
 return j;
}
const releasedJob=async(id:string,n=20)=>advance(await job(id,n),'APPROVE','RELEASE');
const correction=(j:Job)=>edit({...j.save,expected:1,plan:{common:{phrase:'B'}}});
const cancelJob=(j:Job)=>db.salesOrder.update({where:{scope_external:{scope,external:j.sale}},data:{status:'cancelled'}});
const blocked=async(p:Promise<unknown>)=>expect(p).rejects.toMatchObject({status:409});
it('F124 A suficiente sin aprobar',async()=>{
 const j=await job('9501');
 expect(await progress(j.sale)).toMatchObject({approval:'PENDING_APPROVAL',canWork:false});
});
it('F124 B cobertura 100 suficiencia 75',async()=>{
 const j=await job('9502',20,{...shared,units:names(15)},['name']);
 await blocked(perform(j,'APPROVE'));
 await perform(j,'REJECT',{reason:'WRONG_TEXT',fields:['name'],...selection(j,16,20)});
 expect(await progress(j.sale)).toMatchObject({approval:'REJECTED'});
});
it('F124 C obsoleta',async()=>{
 const j=await job('9503'),p=await command(j,'APPROVE');
 await correction(j);await blocked(edit(p));await blocked(perform(j,'APPROVE'));
});
it('F124 D auditable',async()=>{
 const j=await job('9504');
 await expect(perform(j,'APPROVE',{human:false})).rejects.toMatchObject({status:400});
 await perform(j,'APPROVE');
 expect(await edit({op:'workHistory',sale:j.sale})).toMatchObject({rows:[{actor,action:'APPROVE',details:{human:true}}]});
});
it('F124 E sin liberar',async()=>{
 const j=await advance(await job('9505'),'APPROVE');
 await blocked(perform(j,'PREPARE'));
});
it('F124 F liberada',async()=>{
 const j=await releasedJob('9506');
 expect(await progress(j.sale)).toMatchObject({stage:'RELEASED',states:{PENDING:20}});
});
it('F124 G lote 100',async()=>{
 const j=await advance(await releasedJob('9507',100),'PREPARE');
 expect((await progress(j.sale)).states.PREPARED).toBe(100);
});
it('F124 H individual',async()=>{
 const j=await advance(await job('9508',20,{units:names(20)},['name']),'APPROVE','RELEASE');
 await perform(j,'PREPARE',selection(j,3,3));
 expect(await edit({op:'workUnits',sale:j.sale,line:j.line,page:3,size:1})).toMatchObject({rows:[{piece:3,state:'PREPARED'}]});
});
it('F124 I grupos',async()=>{
 const ranges=[[1,8],[9,15],[16,20]];
 const j=await advance(await job('9509',20,{groups:ranges.map(([from,to])=>({from,to,fields:{phrase:'X'}}))}),'APPROVE','RELEASE');
 for(const [a,b] of ranges){
  await perform(j,'PREPARE',selection(j,a,b));
  expect((await progress(j.sale)).states.PREPARED).toBe(b);
 }
});
const engraved=async(id:string,n=20)=>advance(await releasedJob(id,n),'PREPARE','START','ENGRAVE');
it('F124 J grabada',async()=>{
 const j=await engraved('9510');await blocked(perform(j,'FINISH'));
 expect((await progress(j.sale)).states.ENGRAVED).toBe(20);
});
it('F124 K verificada',async()=>{
 const j=await engraved('9511');
 await perform(j,'VERIFY',selection(j,1,1));
 expect((await progress(j.sale)).states.QUALITY_APPROVED).toBe(1);
});
it('F124 L incidencia',async()=>{
 const j=await advance(await releasedJob('9512'),'PREPARE','START');
 await perform(j,'INCIDENT',{reason:'LAYOUT',...selection(j,1,1)});
 expect(await progress(j.sale)).toMatchObject({attempts:20,states:{INCIDENT:1}});
});
it('F124 M dos reposiciones',async()=>{
 const j=await engraved('9513');
 const two=selection(j,1,2);
 await perform(j,'FAIL',{...two,reason:'DAMAGED'});
 for(const a of ['REPLACE','PREPARE','START','ENGRAVE'])await perform(j,a,two);
 await advance(j,'VERIFY','FINISH');
 expect(await progress(j.sale)).toMatchObject({attempts:22,incidents:2,states:{QUALITY_APPROVED:20},completed:true});
});
it('F124 N corrección antes de preparar',async()=>{
 const j=await releasedJob('9514');await correction(j);
 expect(await progress(j.sale)).toMatchObject({approval:'STALE',stage:'SUSPENDED'});
 await record(j.sale);await perform(j,'APPROVE',{restart:true});await perform(j,'RELEASE');
 expect((await progress(j.sale)).stage).toBe('RELEASED');
});
it('F124 O corrección tras grabar',async()=>{
 const j=await engraved('9515');await correction(j);
 await blocked(perform(j,'VERIFY'));
 expect(await edit({op:'workUnits',line:j.line,sale:j.sale,size:1})).toMatchObject({rows:[{state:'ENGRAVED',effective:'SUSPENDED'}]});
});
it('F124 P cambio común',async()=>{
 const j=await advance(await releasedJob('9516'),'PREPARE');await correction(j);
 expect((await progress(j.sale)).states.SUSPENDED).toBe(20);
});
it('F124 Q cantidad',async()=>{
 const j=await releasedJob('9517');
 await project({...sale(j.sale,[line(1,5)]),last_updated:new Date().toISOString()});
 expect((await progress(j.sale)).stage).toBe('SUSPENDED');
});
it('F124 R cancelación',async()=>{
 const j=await releasedJob('9518');await cancelJob(j);
 await blocked(perform(j,'PREPARE'));
 expect((await progress(j.sale)).stage).toBe('CANCELLED');
});
it('F124 S revisión humana',async()=>{
 const j=await job('9519');
 const {notice}=await getReply(incoming(79519,'89519',[j.sale]));
 expect((await preview(j.sale)).summary.state).toBe('MANUAL_REVIEW');
 await perform(j,'REVIEW',{notice,reason:'UNCHANGED'});
 expect((await preview(j.sale)).summary.state).toBe('SUFFICIENT');
 await blocked(perform(j,'APPROVE'));
 await record(j.sale);await perform(j,'APPROVE');
 await perform(j,'REVIEW',{notice,reason:'CORRECTION'});
 expect((await progress(j.sale)).approval).toBe('STALE');
 expect(await edit({op:'workHistory',sale:j.sale,action:'REVIEW'})).toMatchObject({total:2});
});
it('F124 T contradictorio',async()=>{
 const j=await job('9520');
 const {notice}=await getReply(incoming(79520,'89520',[j.sale]));
 await getReply(incoming(79520,'89520',[j.sale],'Different'));
 await blocked(perform(j,'REVIEW',{notice,reason:'UNCHANGED'}));
 await blocked(perform(j,'APPROVE'));
});
it('F124 U archivo sin verificar',async()=>{
 const p=await progress('9213');
 await blocked(edit({op:'workApply',sale:'9213',action:'RELEASE',reason:'CHECKED',fingerprint:p.fingerprint,expected:p.version,request:randomUUID()}));
});
it('F124 V aprobación concurrente',async()=>{
 const j=await job('9522'),input=await command(j,'APPROVE');
 const result=await Promise.allSettled([edit(input),edit({...input,request:randomUUID()})]);
 expect(result.filter(x=>x.status==='fulfilled')).toHaveLength(1);
 expect((await progress(j.sale)).version).toBe(1);
});
it('F124 W doble clic',async()=>{
 const j=await releasedJob('9523'),p=await command(j,'PREPARE');
 const pair=await Promise.all([edit(p),edit(p)]) as {id:string;replay:boolean}[];
 expect(pair[0].id).toBe(pair[1].id);
 expect(pair.filter(x=>x.replay)).toHaveLength(1);
 await blocked(edit({...p,count:1}));
});
it('F124 X atomicidad',async()=>{
 const j=await releasedJob('9524');
 await perform(j,'PREPARE',selection(j,20,20));await blocked(perform(j,'PREPARE'));
 for(const ranges of [[[1,2],[2,3]],[[1,21]]])await expect(perform(j,'PREPARE',{ranges})).rejects.toMatchObject({status:400});
 expect((await progress(j.sale)).states.PENDING).toBe(19);
});
it('F124 Y mixto',async()=>{
 const {save,lines}=await setupPieces('9525',[line(),line(9)]);
 const id=lines.find(x=>x.item==='MLM101')!.id;
 await edit({...save,line:id,plan:shared});await record(save.sale);
 const j={sale:save.sale,save,line:id,n:20};
 await advance(j,'APPROVE','RELEASE');
 expect(await progress(save.sale)).toMatchObject({attempts:20,total:1});
});
it('F124 Z finalización sin contacto',async()=>{
 const counters=()=>Promise.all([db.sendIntent.count(),db.sendAudit.count(),db.sendKey.count(),fake.calls.length]);
 const prior=await counters();
 const j=await advance(await engraved('9526'),'VERIFY','FINISH');
 expect(await progress(j.sale)).toMatchObject({completed:true,commercial:false,automationAllowed:false});
 expect(await counters()).toEqual(prior);
});
it('F124 AA reposición idempotente',async()=>{
 const j=await releasedJob('9527',1);await perform(j,'INCIDENT',{reason:'LOST'});
 const p=await command(j,'REPLACE');await edit(p);expect(await edit(p)).toMatchObject({replay:true});
 expect((await progress(j.sale)).attempts).toBe(2);
});
it('F124 AB autorización',async()=>{
 const input={op:'workStatus',sale:'9527'};
 await expect(catalog(db,{...context,generation:randomUUID()},digest,input,ring)).rejects.toMatchObject({status:403});
 await expect(catalog(db,context,'0'.repeat(64),input,ring)).rejects.toMatchObject({status:401});
});
it('F124 AC claves',async()=>{
 const j=await releasedJob('9529');
 await blocked(edit(await command(j,'PREPARE'),{...ring,keys:new Map()}));
});
it('F124 AD escala de trabajo',async()=>{
 for(const n of [1,20,100,500,1000,10000]){
  const j=await job(String(970000+n),n),approve=await command(j,'APPROVE');
  const started=performance.now(),accepted=await edit(approve);
  console.log('F125 approval',n,performance.now()-started,Buffer.byteLength(JSON.stringify(accepted)));
  const launch=await command(j,'RELEASE');
  const heap=process.memoryUsage().heapUsed,t0=performance.now();
  const receipt=await edit(launch),t1=performance.now(),s=await progress(j.sale),t2=performance.now();
  const batch=await edit({...launch,request:randomUUID(),expected:s.version,action:'PREPARE',...selection(j)}),t3=performance.now();
  const bytes=[receipt,s,batch].map(x=>Buffer.byteLength(JSON.stringify(x)));
  console.log('F124 size',JSON.stringify({n,release:t1-t0,query:t2-t1,batch:t3-t2,bytes,heap:process.memoryUsage().heapUsed-heap}));
  expect((await progress(j.sale)).states.PREPARED).toBe(n);
 }
},60000);
it('F124 catálogo sintético y suspensión',async()=>{
 for(const i of [2,3,4,5,6,8]){
  const p=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM'+(100+i),variation:String(i)}});
  const rules=await db.catalogRule.findMany({where:{scope,product:p.id},orderBy:{version:'desc'}});
  if(i===6)await run({op:'revise',product:p.id,slot:2,kind:'standard',active:false,expected:1,reason:'Fixture',request:randomUUID()});
  await run({op:'revise',product:p.id,slot:1,kind:'engraving',active:true,design:'text',additional:true,expected:rules.find(x=>x.slot===1)?.version??0,reason:'Fixture',request:randomUUID()});
  const j=await advance(await job(String(9600+i),1,shared,['phrase'],i),'APPROVE','RELEASE');
  await perform(j,'SUSPEND',{reason:'DESIGN'});await blocked(perform(j,'PREPARE'));
  await perform(j,'CORRECT',{reason:'DATE',fields:['date']});
  await blocked(perform(j,'APPROVE',{restart:true}));
 }
},30000);
it('F124 100 carreras de trabajo',async()=>{
 let confirmed=0,conflicts=0,replayed=0,stale=0;
 const groups=Array.from({length:7},()=>[0,0,0]);
 for(let i=0;i<100;i++){
  const k=i%7,j=await job(String(99000+i),k===4?20:1);
  let b:()=>Promise<unknown>;
  if(k!==0)await perform(j,'APPROVE');
  if(k>1)await perform(j,'RELEASE');
  if(k===2||k===5)await perform(j,'PREPARE');
  if(k===5)await advance(j,'START','ENGRAVE');
  if(k===6)await perform(j,'INCIDENT',{reason:'DEFECT'});
  const action=['APPROVE','RELEASE','START','PREPARE','PREPARE','INCIDENT','REPLACE'][k];
  const p=await command(j,action,k===5?{reason:'DEFECT'}:{});
  const a=()=>edit(p);
  if(k===0||k===2)b=()=>correction(j);
  else if(k===1)b=()=>cancelJob(j);
  else if(k===4)b=()=>edit(p);
  else{
   const other=await command(j,k===5?'VERIFY':k===6?'FINISH':'PREPARE');
   b=()=>edit(other);
  }
  const result=await Promise.allSettled(i%2?[a(),b()]:[b(),a()]);
  for(const r of result){
   if(r.status==='rejected'){
    expect(r.reason).toMatchObject({status:409});conflicts++;groups[k][1]++;
   }else if((r.value as {replay?:boolean}).replay){replayed++;groups[k][2]++}
   else{confirmed++;groups[k][0]++}
  }
  const s=await progress(j.sale);
  if(s.approval==='STALE')stale++;
  if(k===0||k===2)expect(s.approval).not.toBe('APPROVED');
  if(k===1)expect(s.stage).toBe('CANCELLED');
  if(k===3||k===4)expect(s.states.PREPARED).toBe(j.n);
  if(k===5)expect(s.states.INCIDENT+s.states.QUALITY_APPROVED).toBe(1);
  if(k===6)expect(s.attempts).toBe(2);
  const total=Object.values(s.states).reduce((sum,x)=>sum+x,0);
  expect(total).toBe(k===0||k===1&&!s.attempts?0:j.n);
  expect(s.stage).not.toBe('COMPLETED');
  expect(s.version).toBe(p.expected+result.filter(x=>x.status==='fulfilled'&&
   (x.value as {replay?:boolean}).replay===false).length);
 }
 console.log('F124 races',JSON.stringify({confirmed,conflicts,replayed,stale,groups}));
},150000);
it('F124 historial de intentos y permisos SQL',async()=>{
 const j=await engraved('99601',1);
 await perform(j,'FAIL',{reason:'DEFECT'});
 await advance(j,'REPLACE','PREPARE','START','ENGRAVE','VERIFY');
 const history=await edit({op:'workHistory',sale:j.sale,action:'VERIFY'});
 expect(history).toMatchObject({rows:[{details:{before:[{attempt:2,state:'ENGRAVED'}]}}]});
 const row=await db.workEvent.findFirstOrThrow({where:{scope,sale:(await db.salesOrder.findFirstOrThrow({where:{scope,external:j.sale}})).id}});
 await expect(db.workEvent.update({where:{id:row.id},data:{reason:'LOST'}})).rejects.toThrow();
 await expect(db.workEvent.create({data:{...row,id:randomUUID(),request:randomUUID(),details:{}}})).rejects.toThrow();
 await configure(j.sale,[['date']]);
 await blocked(perform(j,'FINISH'));
 expect((await progress(j.sale)).stage).toBe('SUSPENDED');
});
it('F125 seis resoluciones y barrera de contacto',async()=>{
 const counters=()=>Promise.all([db.decisionRecord.count(),db.sendIntent.count(),db.sendKey.count(),db.sendAudit.count(),fake.calls.length]);
 const before=await counters();
 const j=await job('98001',1);
 const {notice}=await getReply(incoming(88801,'898001',[j.sale]));
 for(const reason of ['PARTIAL','AMBIGUOUS','INTERVENTION','CORRECTION','UNCHANGED']){
  await perform(j,'REVIEW',{notice,reason});
  expect((await preview(j.sale)).summary.state).toBe(reason==='UNCHANGED'?'SUFFICIENT':'MANUAL_REVIEW');
 }
 await blocked(perform(j,'REVIEW',{notice,reason:'INCORPORATED'}));
 await edit({...j.save,expected:1,plan:shared,notices:[notice]});
 await perform(j,'REVIEW',{notice,reason:'INCORPORATED'});
 const history=await edit({op:'workHistory',action:'REVIEW',sale:j.sale}) as {rows:{created:Date;actor:string}[]};
 expect(history.rows).toHaveLength(6);
 expect(history.rows.every(x=>x.actor===actor&&x.created instanceof Date)).toBe(true);
 await record(j.sale);
 await advance(j,'APPROVE','RELEASE','PREPARE','START','ENGRAVE','VERIFY','FINISH');
 expect(await counters()).toEqual(before);
 expect((await db.replySource.findUniqueOrThrow({where:{notice}})).state).toBe('CORRELATED');
});
it('F125 suspensión en curso y tras verificar, sin traslado',async()=>{
 for(const verified of [false,true]){
  const j=await advance(await releasedJob(verified?'98002':'98003',1),'PREPARE','START');
  if(verified)await advance(j,'ENGRAVE','VERIFY');
  await correction(j);
  const read={op:'workUnits',sale:j.sale,line:j.line};
  expect(await edit(read)).toMatchObject({rows:[{state:verified?'QUALITY_APPROVED':'IN_PROGRESS',effective:'SUSPENDED'}]});
  await blocked(perform(j,'FINISH'));await record(j.sale);
  await perform(j,'APPROVE',{restart:true});await perform(j,'RELEASE');
  expect(await edit(read)).toMatchObject({rows:[{state:'PENDING',effective:'PENDING'}]});
 }
});
it('F125 pago insuficiente y rechazo de calidad',async()=>{
 const j=await engraved('98004',1);
 await perform(j,'FAIL',{reason:'DAMAGED'});
 expect((await progress(j.sale)).states.QUALITY_APPROVED).toBe(0);
 await blocked(perform(j,'FINISH'));
 const other=await job('98005',1);
 await db.salesOrder.update({where:{scope_external:{scope,external:other.sale}},data:{paid:0}});
 await blocked(perform(other,'APPROVE'));
});
it('F125 historial fragmentado',async()=>{
 const j=await releasedJob('98006',100);
 for(let i=1;i<=100;i+=2)await perform(j,'PREPARE',selection(j,i,i));
 const t=performance.now(),s=await progress(j.sale);
 console.log('F125 fragment',performance.now()-t,Buffer.byteLength(JSON.stringify(s)));
 expect(s.states).toMatchObject({PENDING:50,PREPARED:50});
},30000);
const boardOp='personalizationBoard';
const counters=()=>Promise.all([db.buyerReply.count(),db.replySource.count(),db.pieceRevision.count(),db.pieceAssessment.count(),
 db.workEvent.count(),db.decisionRecord.count(),db.sendIntent.count(),db.sendKey.count(),db.sendAudit.count(),fake.calls.length]);
it('F126 fragmentación, custodia y lectura sin efectos',async()=>{
 const before=await counters(),sale='98006';
 const query={op:boardOp,filters:{sale}};
 expect(await edit(query)).toMatchObject({total:1,indicators:{eligible:100,released:100},rows:[{stage:'RELEASED',effective:{PENDING:50,PREPARED:50}}]});
 expect(await edit(query,{...ring,keys:new Map()})).toMatchObject({rows:[{stage:'SUSPENDED'}]});
 const releases=await edit({op:'workReleases',sale}) as PersonalizationResponses['workReleases'];
 const {id:release,lines}=releases.rows[0];
 const detail={op:'releaseUnits',sale,release,line:lines[0].line,from:3,to:4};
 expect(await edit(detail)).toMatchObject({readOnly:true,total:2,rows:[{piece:3,last:'PREPARE'},{piece:4,last:'RELEASE'}]});
 await expect(edit({...detail,sale:'98002'})).rejects.toMatchObject({status:404});
 expect(await counters()).toEqual(before);
});
it('F126 selección histórica e invalidación',async()=>{
 const sale='98002',list=await edit({op:'workReleases',sale}) as PersonalizationResponses['workReleases'];
 expect(list.total).toBe(2);
 const old=list.rows[1];
 expect(await edit({op:'releaseUnits',sale,release:old.id,line:old.lines[0].line})).toMatchObject({
  readOnly:true,selected:{current:false},rows:[{verified:true,effective:'SUSPENDED'}]});
});
it('F126 límites civiles y horario histórico',()=>{
 expect(mexicoMidnight('2026-07-01')).toBe('2026-07-01T06:00:00.000Z');
 expect(mexicoMidnight('2021-07-01')).toBe('2021-07-01T05:00:00.000Z');
 expect(()=>mexicoMidnight('2026-02-29')).toThrow();
});
it('F126 filtros estrictos',async()=>{
 for(const filters of [{buyer:'x'},{from:'2026-02-30T00:00:00.000Z'},{status:1},{to:'x'},{incident:1}])
  await expect(edit({op:boardOp,filters})).rejects.toMatchObject({status:400});
});
it('F126 mediciones SQL sobre conjuntos crecientes',async()=>{
 const req=createRequire(join(process.cwd(),'packages/database/package.json'));
 const {PrismaClient}=req('@prisma/client'),{PrismaPg}=req('@prisma/adapter-pg');
 const client=new PrismaClient({adapter:new PrismaPg({connectionString:databaseUrl()}),log:[{level:'query',emit:'event'}]});
 let sql=0,aggregate=0;
 client.$on('query',()=>sql++);
 const from=new Date().toISOString();
 try{
  const j=await releasedJob('990000',20);
  for(let n=1;n<=20;n+=2)await perform(j,'PREPARE',selection(j,n,n));
  for(let i=2;i<=1000;i++){
   await project(sale(String(990000+i),[line(i%3?1:2)]));
   if(![50,100,500,1000].includes(i))continue;
   const filters={from,status:'paid'},before=await counters();
   for(const page of [1,Math.ceil(i/50)]){
    const start=performance.now();sql=0;
    const r=await catalog(client,context,digest,{op:boardOp,filters,size:50,page},ring,v=>aggregate=v) as PersonalizationResponses['personalizationBoard'];
    console.log('F126 metrics',i,page,sql,(performance.now()-start).toFixed(2),aggregate.toFixed(3),Buffer.byteLength(JSON.stringify(r)),process.memoryUsage().rss);
    expect(r.total).toBe(i);expect(r.rows).toHaveLength(50);expect(sql).toBeLessThan(30);
    expect(r.indicators.inProduction).toBe(1);
   }
   expect(await counters()).toEqual(before);
  }
 }finally{await client.$disconnect()}
},240000);


it('Q cambio de generación y revocación',async()=>{
  const id=await prepared('50'),t=await ticket(id),old=flow;
  const oldScope=scope;
  const priorReader=await openReplies(),priorReply=await getReply(incoming(39));
  await connect();
  expect(scope).not.toBe(oldScope);
  await expect(priorReader.reserve()).rejects.toThrow();
  await expect(run({op:'replyPage',notice:priorReply.notice})).rejects.toMatchObject({status:404});
  const again=await getReply(incoming(39),'reconcile');
  expect(again.reply).toBe(priorReply.reply);expect(again.state).toBe('UNMATCHED');
  await expect(run({op:'orderPersonalization',sale:'1001'})).rejects.toMatchObject({status:404});
  expect(await run({op:'sendPage'})).toMatchObject({total:0,rows:[]});
  await expect(old.consume(t)).rejects.toThrow();
  expect(await flow.consume(t)).toBe(false);
  await expect(run({op:'sendHistory',id})).rejects.toMatchObject({status:404});
  expect((await prepare(sale('50'))).state).toBe('BLOCKED');
  const held=await prepared('51');
  await db.adminSession.update({where:{digest},data:{revokedAt:new Date()}});
  await expect(edit({op:'pieceList',sale:'9219'})).rejects.toMatchObject({status:401});
  await expect(run({op:'replyPage'})).rejects.toMatchObject({status:401});
  await expect(edit({op:boardOp})).rejects.toMatchObject({status:401});
  await expect(run({op:'sendSummary'})).rejects.toMatchObject({status:401});
  await expect(flow.dispatch(q)).rejects.toThrow();
  expect((await state(held)).state).toBe('PREPARED');
  const grouped=await db.sendIntent.groupBy({by:['state'],where:{scope:oldScope},_count:true});
  console.log('F113 outcomes',JSON.stringify(grouped));
  console.log('F113 provider total='+fake.calls.length+' unique='+new Set(fake.calls.map(x=>x.id)).size);
  expect(new Set(fake.calls.map(x=>x.id)).size).toBe(fake.calls.length);
});
