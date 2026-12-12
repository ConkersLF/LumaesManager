import {randomUUID,timingSafeEqual} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import {localResources,requireTesting} from '@lumaes/config';
import type {openDatabase} from '@lumaes/database';

export type Database=ReturnType<typeof openDatabase>;
export const endpoint='/webhooks/mercadolibre';
export const identity={environment:'testing',provider:'marketplace-fixture',synthetic:true,application:7007,seller:101};
export function profile(env:NodeJS.ProcessEnv=process.env){
  requireTesting(env);
  const resources=localResources(env);
  if(!resources.simulation||env.F07_PROFILE!=='fixture')throw Error('disabled');
  return resources.prefix+'-inbox';
}
const formats=new Map([
  ['orders_v2',/^\/orders\/[1-9]\d{0,19}$/],
  ['shipments',/^\/shipments\/[1-9]\d{0,19}$/],
  ['payments',/^\/collections\/[1-9]\d{0,19}$/],
  ['messages',/^[a-f0-9]{32}$/i],
]);
function instant(value:unknown){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)||
    new Date(value).toISOString()!==value)throw Error();
  return new Date(value);
}
export function parseNotice(input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
  const obj=input as Record<string,unknown>;
  const {topic,resource,application_id,user_id,attempts,actions}=obj;
  if(typeof topic!=='string'||typeof resource!=='string'||!formats.get(topic)?.test(resource)||
     application_id!==identity.application||user_id!==identity.seller||
     typeof attempts!=='number'||!Number.isInteger(attempts)||attempts<1||attempts>100)throw Error();
  const message=topic==='messages';
  const fields=['topic','resource','application_id','user_id','attempts','sent','received',message?'id':'_id'];
  if(message)fields.push('actions');
  if(Object.keys(obj).some(k=>!fields.includes(k)))throw Error();
  const id=message?obj.id:obj._id;
  if(id!==undefined&&(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(id)))throw Error();
  if(message&&(!Array.isArray(actions)||actions.length!==1||!['created','read'].includes(actions[0])))throw Error();
  // No documented stable identifier on every topic. Preserve ambiguous notices.
  return {...identity,topic,resource,event:id===undefined?'local:'+randomUUID():'source:'+id,
    action:message?(actions as string[])[0]:'',sent:instant(obj.sent),reported:instant(obj.received),delivery:attempts};
}
export async function receive(db:Database,n:ReturnType<typeof parseNotice>){
  profile();
  // One row is both the immutable notice and the obligation. One implicit SQL transaction.
  const rows=await db.$queryRaw<{duplicates:number}[]>`
    INSERT INTO "FixtureInbox"(id,provider,environment,synthetic,application,seller,event,topic,resource,action,sent,reported,delivery)
    VALUES (${randomUUID()}::uuid,${n.provider},${n.environment},true,${n.application},${n.seller},${n.event},
      ${n.topic},${n.resource},${n.action},${n.sent},${n.reported},${n.delivery})
    ON CONFLICT(provider,environment,application,seller,topic,event,resource,action)
    DO UPDATE SET duplicates="FixtureInbox".duplicates+1 RETURNING duplicates`;
  if(rows.length!==1)throw Error();
  return rows[0].duplicates;
}

function authorized(req:FastifyRequest){
  const secret=process.env.F07_SECRET;
  if(!secret||!/^[a-f0-9]{32}$/.test(secret)||req.headers.origin||req.headers.cookie||
    req.headers['x-forwarded-for']||req.headers.forwarded)return false;
  const supplied=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+secret);
  return supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}

export function registerInbox(server:FastifyInstance,db:Database,afterCommit?:()=>void){
  profile();
  let windowStart=Date.now(),requests=0,rejected=0,measured=0,totalMs=0,maxMs=0;
  const starts=new WeakMap<FastifyRequest,number>();
  server.post(endpoint,{
    bodyLimit:4096,
    onRequest:async(req,reply)=>{
      starts.set(req,performance.now());
      reply.header('cache-control','no-store');
      profile();
      if(Date.now()-windowStart>=1000){windowStart=Date.now();requests=0}
      if(++requests>1000)return reply.code(429).send();
      if(!authorized(req))return reply.code(403).send();
      if(req.url!==endpoint||!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return reply.code(415).send();
    },
    onResponse:async(req,reply)=>{
      if(reply.statusCode!==200)rejected++;
      const elapsed=performance.now()-(starts.get(req)??performance.now());
      measured++;totalMs+=elapsed;maxMs=Math.max(maxMs,elapsed);
    },
    errorHandler:(err,_req,reply)=>reply.code((err as {statusCode?:number}).statusCode===413?413:400).send(),
  },async(req,reply)=>{
    let notice;
    try{notice=parseNotice(req.body)}catch{return reply.code(400).send()}
    try{await receive(db,notice)}catch{return reply.code(503).send()}
    afterCommit?.();
    return reply.code(200).send();
  });
  // Registered under F04's default session guard in main.ts.
  server.get('/diagnostics/inbox',async(_req,reply)=>{
    profile();
    try{
      const groups=await db.fixtureInbox.groupBy({by:['status'],where:identity,_count:true,_sum:{duplicates:true}});
      const active={...identity,status:{in:['PENDING','LEASED','QUEUED']}};
      const oldest=await db.fixtureInbox.findFirst({where:active,orderBy:{received:'asc'},select:{received:true}});
      const recovered=await db.fixtureInbox.count({where:{...identity,attempts:{gt:1}}});
      return {unique:groups.reduce((s,g)=>s+g._count,0),duplicates:groups.reduce((s,g)=>s+(g._sum.duplicates??0),0),
        counts:Object.fromEntries(groups.map(g=>[g.status,g._count])),recovered,
        oldestPendingMs:oldest?Math.max(0,Date.now()-oldest.received.getTime()):0,
        process:{rejected,measured,meanMs:measured?totalMs/measured:0,maxMs}};
    }catch{return reply.code(503).send()}
  });
}
