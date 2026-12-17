import {createHash,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {FastifyInstance} from 'fastify';
import {readConfig} from '@lumaes/config';
import type {Database} from './inbox';
import {authorized,binding,frontendOnly} from './admin-sales';
import {Interlock} from './market/network';
import {scopeOf} from './market/sales';

type Tx=Pick<Database,'$queryRaw'|'$executeRaw'|'marketConnection'|'adminSession'|'salesOrder'>;
const principal='sales-reader', capability='SALES_COUNT';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const file=(name:string)=>readFileSync('/frontend/'+name,'utf8').trim();
const base={source:'contract',commercial:false,automationAllowed:false};
const exact=(v:unknown,keys:string)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys;
const version=(n:number)=>Number.isInteger(n)&&n>=0&&n<2147483647;
export const salesCaps=['RECEIPT','SALES_DISPATCH','SALES_CONSUME','SALES_READ','SALES_SYNC','SALES_RECONCILE','SALES_RECOVER'] as const;
type Command={op:'salesGrant';expected:number;minutes:number;capabilities:string[];reason:'PRIVATE_REVIEW'}|{op:'status'|'history';page:number}|{op:'register';expected:number}|
 {op:'grant';expected:number;minutes:number;capability:'SALES_COUNT';reason:'PRIVATE_REVIEW'}|
 {op:'revoke';expected:number;reason:'OWNER_STOP'};
export function command(input:unknown):input is Command{
 if(!input||typeof input!=='object')return false;
 const x=input as Command;
 if(x.op==='status'||x.op==='history')return exact(x,'op,page')&&Number.isInteger(x.page)&&x.page>=1&&x.page<=10000;
 if(!('expected' in x)||!version(x.expected))return false;
 if(x.op==='salesGrant')return exact(x,'capabilities,expected,minutes,op,reason')&&x.reason==='PRIVATE_REVIEW'&&
 Number.isInteger(x.minutes)&&x.minutes>=1&&x.minutes<=60&&Array.isArray(x.capabilities)&&x.capabilities.length>0&&
 x.capabilities.length<=salesCaps.length&&new Set(x.capabilities).size===x.capabilities.length&&
 x.capabilities.every(k=>salesCaps.some(cap=>cap===k));
 if(x.op==='register')return exact(x,'expected,op');
 if(x.op==='revoke')return exact(x,'expected,op,reason')&&x.reason==='OWNER_STOP';
 return x.op==='grant'&&exact(x,'capability,expected,minutes,op,reason')&&x.capability===capability&&
 x.reason==='PRIVATE_REVIEW'&&Number.isInteger(x.minutes)&&x.minutes>=1&&x.minutes<=60;
}
export type Grant={id:string;version:number;business:string;connection:string;generation:string;seller:string;scope:string;
 environment:string;epoch:string;capability:string;expires:Date;revoked:Date|null};
async function lock(tx:Tx){
 // Single testing principal. Serialize even its first registration.
 await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(131,1)`;
 const [p]=await tx.$queryRaw<{revision:number;verifier:string}[]>`SELECT revision,verifier FROM "OperationalPrincipal" WHERE id=${principal} FOR UPDATE`;
 const [grant]=await tx.$queryRaw<Grant[]>`SELECT * FROM "OperationalGrant" WHERE principal=${principal} ORDER BY version DESC LIMIT 1 FOR UPDATE`;
 return {revision:p?.revision??0,verifier:p?.verifier,grant};
}
async function audit(tx:Tx,event:string,v:number,actor:string|null,instance:string|null=null,job:string|null=null,fold=false){
 await tx.$executeRaw`INSERT INTO "OperationalAudit"(event,version,actor,instance,job,bucket)
 VALUES(${event},${v},${actor}::uuid,${instance}::uuid,${job}::uuid,
 CASE WHEN ${fold} THEN floor(extract(epoch FROM clock_timestamp())/60)::bigint END) ON CONFLICT DO NOTHING`;
}
export async function context(tx:Tx){
 await tx.$queryRaw`SELECT id FROM "MarketConnection" WHERE "businessId"=${binding.businessId}::uuid AND seller=${binding.seller} FOR SHARE`;
 const c=await tx.marketConnection.findFirst({where:binding,select:{id:true,generation:true,permissions:true,scopes:true,status:true,expiresAt:true}});
 if(!c)return;
 const scope=scopeOf({...binding,connectionId:c.id,generation:c.generation});
 return {c,scope};
}
type Context=Awaited<ReturnType<typeof context>>;
function gate(ctx:Context,epoch:string){
 if(!ctx)return 'CONNECTION';
 try{
  frontendOnly();
  const {c}=ctx;
  if(file('gate')!=='SNAPSHOT'||!uuid.test(epoch)||file('epoch')!==epoch)return 'STOP';
  if(!authorized(c,file('binding')))return 'CONNECTION';
  const interlock=new Interlock({mode:'simulation',binding,connectionId:c.id,generation:c.generation,
   permissions:['orders'],allow:['orders'],approved:true,epoch},'/frontend/epoch');
  return interlock.allows('orders',binding,c)?'ACTIVE':'STOP';
 }catch{return 'STOP'}
}
export function effective(g:Grant|undefined,ctx:Context,now:Date){
 if(!g)return 'INACTIVE';
 if(g.revoked)return 'REVOKED';
 if(g.expires<=now)return 'EXPIRED';
 if(!ctx||g.scope!==ctx.scope||g.generation!==ctx.c.generation||g.connection!==ctx.c.id||
 g.seller!==binding.seller||g.business!==binding.businessId||g.environment!=='testing')return 'STALE';
 if(ctx.c.expiresAt<=now)return 'CONNECTION';
 return gate(ctx,g.epoch);
}
export async function clock(tx:Tx){return (await tx.$queryRaw<{at:Date}[]>`SELECT clock_timestamp() AS at`)[0]!.at}
class Rejection extends Error{constructor(readonly status:number){super('operational')}}
function publicKey(encoded:string){
 const key=createPublicKey({key:Buffer.from(encoded,'base64url'),format:'der',type:'spki'});
 if(key.asymmetricKeyType!=='ed25519'||key.export({format:'der',type:'spki'}).toString('base64url')!==encoded)throw Error('key');
 return key;
}
async function manage(tx:Tx,digest:string,x:Command){
 const {revision,grant}=await lock(tx);
 const ctx=await context(tx);
 const now=await clock(tx);
 const session=await tx.adminSession.findFirst({where:{digest,scope:readConfig().prefix,revokedAt:null,
  expiresAt:{gt:now},idleUntil:{gt:now},user:{active:true,businessId:binding.businessId,roles:{some:{role:{code:'OWNER'}}}}},select:{userId:true}});
 if(!session)throw new Rejection(403);
 const actor=session.userId;
 if('page' in x){
  const offset=(x.page-1)*25;
  const rows=x.op==='history'?await tx.$queryRaw`SELECT id::text,at,event,version,actor,instance,job FROM "OperationalAudit" ORDER BY id DESC LIMIT 25 OFFSET ${offset}`:
   await tx.$queryRaw`SELECT version,capability,issued,expires,revoked,reason,revocation FROM "OperationalGrant" ORDER BY version DESC LIMIT 25 OFFSET ${offset}`;
  return {principal:revision?principal:null,revision,capabilities:[capability,...salesCaps],effective:effective(grant,ctx,now),scope:ctx?.scope,rows};
 }
 if(x.expected!==revision)throw new Rejection(409);
 const next=revision+1;
 if(x.op==='register'){
  if(grant&&!grant.revoked)throw new Rejection(409);
  const verifier=file('operational.pub');
  publicKey(verifier);
  await tx.$executeRaw`INSERT INTO "OperationalPrincipal"(id,revision,verifier,registered_by)
   VALUES(${principal},${next},${verifier},${actor}::uuid)
   ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,verifier=excluded.verifier,registered_by=excluded.registered_by,registered_at=clock_timestamp()`;
  await audit(tx,'REGISTERED',next,actor);
 }else{
  if(!revision)throw new Rejection(409);
  if(x.op==='grant'||x.op==='salesGrant'){
   const kind=x.op==='grant'?capability:'SALES_PIPELINE';
   const epoch=file('epoch');
   if(!ctx||gate(ctx,epoch)!=='ACTIVE'||ctx.c.expiresAt<=now)throw new Rejection(403);
   if(grant&&!grant.revoked)throw new Rejection(409);
   await tx.$executeRaw`INSERT INTO "OperationalGrant"(principal,version,business,seller,connection,generation,environment,scope,epoch,capability,issued_by,issued,expires,reason)
    VALUES(${principal},${next},${binding.businessId}::uuid,${binding.seller},${ctx.c.id}::uuid,${ctx.c.generation}::uuid,'testing',${ctx.scope},${epoch}::uuid,${kind},${actor}::uuid,${now},${now}::timestamptz+${x.minutes}*interval '1 minute',${x.reason})`;
   if(x.op==='salesGrant'){
    await tx.$executeRaw`INSERT INTO "SalesPermission"(grant_id,capabilities)
      SELECT id,${x.capabilities}::text[] FROM "OperationalGrant" WHERE principal=${principal} AND version=${next}`;
   }
   await audit(tx,'GRANTED',next,actor);
  }else{
   if(!grant||grant.revoked)throw new Rejection(409);
   await tx.$executeRaw`UPDATE "OperationalGrant" SET revoked=clock_timestamp(),revoked_by=${actor}::uuid,revocation=${x.reason} WHERE id=${grant.id}::uuid`;
   await audit(tx,'REVOKED',next,actor);
  }
  await tx.$executeRaw`UPDATE "OperationalPrincipal" SET revision=${next} WHERE id=${principal}`;
 }
 return {revision:next};
}
export function registerOperational(server:FastifyInstance,db:Database){
 server.post('/admin/operational',{bodyLimit:4096},async(req,res)=>{
  res.header('Cache-Control','private, no-store');
  try{
   frontendOnly();
   const cookie=req.headers.cookie?.match(/(?:^|;\s*)lumaes_session=([\w-]{43})(?:;|$)/)?.[1];
   if(!cookie)return res.code(401).send();
   const body=req.body;
   if(req.url!=='/admin/operational'||!command(body))return res.code(400).send();
   const digest=createHash('sha256').update(cookie).digest('hex');
   return res.send({...base,...await db.$transaction(tx=>manage(tx,digest,body))});
  }catch(e){return res.code(e instanceof Rejection?e.status:503).send()}
 });
}

export type Ticket={principal:string;instance:string;scope:string;version:number;job:string;
 capability:string;phase:'reserve'|'commit';until:number};
export function ticket(x:Ticket){
 return exact(x,'capability,instance,job,phase,principal,scope,until,version')&&
  x.principal===principal&&typeof x.instance==='string'&&uuid.test(x.instance)&&typeof x.job==='string'&&uuid.test(x.job)&&
  typeof x.scope==='string'&&x.scope.length<=100&&typeof x.capability==='string'&&x.capability.length<=32&&
  version(x.version)&&Number.isSafeInteger(x.until)&&(x.phase==='reserve'||x.phase==='commit');
}
// Only the trusted mediator owns a database connection. No HTTP service endpoint.
export async function executeOperational(db:Database,body:string,signature:string){
 try{
  frontendOnly();
  if(typeof body!=='string'||body.length>1024||typeof signature!=='string'||signature.length!==86)return {code:'INVALID'};
  const x:Ticket=JSON.parse(body);
  if(!ticket(x)||JSON.stringify(x)!==body)return {code:'INVALID'};
  return await db.$transaction(async tx=>{
   const {grant:g,verifier,revision}=await lock(tx);
   const valid=verifier&&verify(null,Buffer.from(body),publicKey(verifier),Buffer.from(signature,'base64url'));
   const deny=async(code:string)=>{
    await audit(tx,code,revision,null,valid?x.instance:null,valid?x.job:null,true);
    return {code};
   };
   if(!valid)return deny('CREDENTIAL');
   if(x.capability!==capability)return deny('CAPABILITY');
   const ctx=await context(tx);
   const now=await clock(tx);
   const state=effective(g,ctx,now);
   if(!g||!ctx||state!=='ACTIVE')return deny(state);
   if(x.version!==revision||g.version!==revision||x.scope!==g.scope||x.capability!==g.capability)return deny('STALE');
   if(x.until<=+now||x.until>+now+30000)return deny('WINDOW');
   // A reservation never implies authorization to commit. Roll back if the last check fails.
   const reserve=x.phase==='reserve';
   const count=reserve?undefined:await tx.salesOrder.count({where:{scope:g.scope}});
   const changed=reserve?
    await tx.$executeRaw`INSERT INTO "OperationalReservation"(job,grant_id,instance,until_at)
    VALUES(${x.job}::uuid,${g.id}::uuid,${x.instance}::uuid,clock_timestamp()+interval '30 seconds')
    ON CONFLICT(job) DO UPDATE SET instance=excluded.instance,until_at=excluded.until_at
    WHERE "OperationalReservation".completed IS NULL AND "OperationalReservation".grant_id=excluded.grant_id
    AND "OperationalReservation".until_at<=clock_timestamp() AND "OperationalReservation".instance<>excluded.instance`:
    await tx.$executeRaw`UPDATE "OperationalReservation" SET completed=clock_timestamp() WHERE job=${x.job}::uuid
    AND grant_id=${g.id}::uuid AND instance=${x.instance}::uuid AND completed IS NULL AND until_at>clock_timestamp()`;
   if(!changed)return deny('CONFLICT');
   const code=reserve?'RESERVED':'CONFIRMED';
   await audit(tx,code,revision,null,x.instance,x.job);
   const end=await clock(tx);
   if(effective(g,ctx,end)!=='ACTIVE'||x.until<=+end)throw Error('closed');
   return {code,count};
  });
 }catch{return {code:'UNAVAILABLE'}}
}

