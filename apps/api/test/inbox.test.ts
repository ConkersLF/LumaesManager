import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {fork} from 'node:child_process';
import {requireTesting,databaseUrl} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated,api,origin} from '../../../tests/integration/admin-fixture';
import {endpoint,profile,parseNotice} from '../src/inbox';
import {createQueue,consume,Permanent,publish,reserve,type Ticket} from '../src/inbox-queue';

requireTesting();
function sample(){
  return {_id:randomUUID(),application_id:7007,user_id:101,topic:'orders_v2',resource:'/orders/123',
    attempts:1,received:new Date().toISOString(),sent:new Date().toISOString()};
}
const headers={'content-type':'application/json',authorization:'Bearer '+process.env.F07_SECRET};
async function post(body:unknown,extra={},host=api){
  const response=await fetch(host+endpoint,{method:'POST',redirect:'error',headers:{...headers,...extra},
    body:typeof body==='string'?body:JSON.stringify(body)});
  const text=await response.text();
  expect(!text.includes(process.env.F07_SECRET!)&&!text.includes('private-marker')&&!text.includes('stack')).toBe(true);
  return response.status;
}
it.each([{APP_ENV:'production'},{APP_ENV:'development'},{ML_MODE:'real'},{F07_PROFILE:'off'},{SIM_BASE_URL:undefined}])(
  'F07 deshabilitado %#',patch=>expect(()=>profile({...process.env,...patch})).toThrow());
describe.runIf(process.env.F07_PROFILE==='fixture')('F07 durable',()=>{
  const db=openDatabase(databaseUrl()),other=openDatabase(databaseUrl());
  const queue=createQueue();
  beforeAll(async()=>{
    await queue.waitUntilReady();
    const client=await queue.client;
    if(client.status!=='ready')await once(client,'ready');
  });
  afterAll(async()=>{await queue.close();await db.$disconnect();await other.$disconnect()});
  const row=(n:ReturnType<typeof sample>)=>db.fixtureInbox.findFirstOrThrow({where:{event:'source:'+n._id}});
  const expire=(id:string)=>db.fixtureInbox.update({where:{id},data:{due:new Date(0)}});
  async function pending(){
    const n=sample();expect(await post(n)).toBe(200);
    const c=await row(n);
    expect(c.status).toBe('PENDING');
    return (await reserve(db,1,c.id))[0];
  }
  it.each([['orders_v2','/orders/123'],['payments','/collections/88'],['shipments','/shipments/909'],
    ['messages','a'.repeat(32)]])('recibe %s',async(topic,resource)=>{
    const n=sample();
    const payload=topic==='messages'?{...n,_id:undefined,id:n._id,actions:['created'],topic,resource}:{...n,topic,resource};
    expect(await post(payload)).toBe(200);
    expect((await row(n)).status).toBe('PENDING');
  });
  it.each([{application_id:2},{user_id:3},{topic:'unknown'},{topic:'payments'},{resource:'https://example.invalid'},
    {resource:'/orders/../123'},{resource:'/orders/%2f'},{resource:'/orders/12?next=1'},{environment:'live'},
    {attempts:0},{_id:'bad id'},{received:'yesterday'},{topic:'messages',resource:'/messages/1'}])('rechaza %#',async patch=>{
    expect(await post({...sample(),...patch})).toBe(400);
  });
  it('formato, método, tamaño, origen y credencial',async()=>{
    expect(await post('{private-marker')).toBe(400);
    expect(await post('x'.repeat(5000))).toBe(413);
    expect(await post(sample(),{'content-type':'text/plain'})).toBe(415);
    expect(await post(sample(),{authorization:''})).toBe(403);
    expect(await post(sample(),{'x-forwarded-for':'127.0.0.1'})).toBe(403);
    expect(await post(sample(),{origin})).toBe(403);
    expect((await fetch(api+endpoint)).ok).toBe(false);
  });
  it('F04 protege métricas y mantiene UI v06',async()=>{
    const {cookie}=await authenticated();
    const path=api+'/diagnostics/inbox';
    expect((await fetch(path)).status).toBe(401);
    const metrics=await fetch(path,{headers:{cookie}});
    expect(metrics.status).toBe(200);
    expect(/resource|secret|seller|payload|authorization/i.test(await metrics.text())).toBe(false);
    expect((await fetch(origin+'/integracion/mercadolibre',{headers:{cookie},redirect:'manual'})).status).toBe(200);
    const summary=await fetch(origin+'/auth/mercadolibre/connection',{headers:{cookie}});
    expect((await summary.json() as {commercial:boolean}).commercial).toBe(false);
  });
  it('mismo recurso, fuera de orden y sin ID',async()=>{
    const x=sample(),y={...sample(),sent:new Date(0).toISOString()};
    await post(x);await post(y);
    expect((await row(x)).id).not.toBe((await row(y)).id);
    const a={...x,topic:'shipments',resource:'/shipments/1',_id:undefined};
    expect(parseNotice(a).event).not.toBe(parseNotice(a).event);
  });
  it('proceso HTTP termina tras commit antes de responder',async()=>{
    const child=fork('apps/api/test/inbox-crash.mjs',['api'],{silent:true});
    const exit=once(child,'exit');
    try{
      const [url]=await Promise.race([once(child,'message'),exit]);
      if(typeof url!=='string'||!url.startsWith('http://127.0.0.1:'))throw Error('child');
      const x=sample();
      await expect(post(x,{},url)).rejects.toThrow();
      expect((await exit)[0]).toBe(77);
      expect((await row(x)).status).toBe('PENDING');
      expect(await post(x)).toBe(200);
      expect((await row(x)).duplicates).toBe(1);
    }finally{if(child.exitCode===null)child.kill()}
  },15000);
  it.each(['reserved','published','before','committed'])('terminación %s',async phase=>{
    const t=await pending();
    if(['before','committed'].includes(phase))await publish(db,queue,t);
    const child=fork('apps/api/test/inbox-crash.mjs',[phase,t.id,t.owner,t.scope],{silent:true});
    const timer=setTimeout(()=>child.kill(),10000);
    try{expect((await once(child,'exit'))[0]).toBe(77)}finally{clearTimeout(timer)}
    const job=await queue.getJob(t.id+'-'+t.owner);
    expect(!!job).toBe(phase!=='reserved');
    if(phase==='published')await job!.remove();
    await expire(t.id);
    const [next]=await reserve(other,1,t.id);
    if(phase==='committed')expect(next).toBeUndefined();
    else expect(await consume(other,next)).toBe(true);
    expect(await consume(db,t)).toBe(false);
    expect(await db.fixtureEffect.count({where:{id:t.id}})).toBe(1);
  },15000);
  it('pérdida de un trabajo encolado y reserva obsoleta',async()=>{
    const t=await pending();
    expect(await publish(db,queue,t)).toBe(true);
    await (await queue.getJob(t.id+'-'+t.owner))!.remove();
    await expire(t.id);
    const [next]=await reserve(other,1,t.id);
    await publish(db,queue,t);
    expect(await consume(db,t)).toBe(false);
    expect(await publish(other,queue,next)).toBe(true);
    expect(await consume(other,next)).toBe(true);
  });
  it('rechaza trabajo ajeno y reintenta error transitorio',async()=>{
    const t=await pending();
    await expect(consume(db,{...t,scope:'production'})).rejects.toThrow();
    await expect(consume(db,t,async()=>{throw Error()})).rejects.toThrow();
    await expire(t.id);
    expect(await consume(db,(await reserve(db,1,t.id))[0])).toBe(true);
  });
  it.each([true,false])('diagnóstico de fallo terminal %#',async permanent=>{
    let t=await pending();
    for(let i=0;i<(permanent?1:5);i++){
      if(i){await expire(t.id);t=(await reserve(db,1,t.id))[0]}
      await expect(consume(db,t,async()=>{throw permanent?new Permanent():Error()})).rejects.toThrow();
    }
    expect((await db.fixtureInbox.findUniqueOrThrow({where:{id:t.id}})).status).toBe('FAILED');
    expect(await db.fixtureEffect.count({where:{id:t.id}})).toBe(0);
  });
  it('100 ciclos R2 con dos despachadores y dos consumidores',async()=>{
    const ids:string[]=[];
    const accounts=await db.integrationAccount.count(),sales=await db.saleOrder.count();
    for(let i=0;i<100;i++){
      const x=sample();
      expect(await Promise.all([post(x),post({...x,attempts:2})])).toEqual([200,200]);
      const c=await row(x);ids.push(c.id);
      const tickets:Ticket[]=(await Promise.all([reserve(db,1,c.id),reserve(other,1,c.id)])).flat();
      expect(tickets.length).toBe(1);
      const stale=tickets[0];
      await expire(c.id);
      const [fresh]=await reserve(other,1,c.id);
      expect(await consume(db,stale)).toBe(false);
      expect(await publish(db,queue,fresh)).toBe(true);
      let arrived=0;
      const gate=Promise.withResolvers<void>();
      const barrier=async (p:string)=>{
        if(p!=='before')return;
        arrived++;
        await gate.promise;
      };
      const workers=[consume(db,fresh,barrier),consume(other,fresh,barrier)];
      expect(arrived).toBe(2);
      expect(await post({...x,attempts:3})).toBe(200);
      gate.resolve();
      const outcomes=await Promise.all(workers);
      expect(outcomes.filter(Boolean).length).toBe(1);
      expect(await consume(db,fresh)).toBe(false);
    }
    const where={id:{in:ids}};
    const totals=await db.fixtureInbox.aggregate({where:{...where,status:'DONE'},_count:true,_sum:{duplicates:true}});
    expect(totals._count).toBe(100);expect(totals._sum.duplicates).toBe(200);
    expect(await db.fixtureEffect.count({where})).toBe(100);
    expect(await db.integrationAccount.count()).toBe(accounts);expect(await db.saleOrder.count()).toBe(sales);
    console.log('R2 unique=100 duplicates=200 obligations=100 effects=100');
  },90000);
});
