import {encrypt,mac,type Ring} from './custody';
import {createHash,randomUUID} from 'node:crypto';
import {Queue,Worker} from 'bullmq';
import {readConfig} from '@lumaes/config';
import type {Database} from '../inbox';
import {guard,id,fail} from './client';
import {object} from './schemas';
import {Market} from './connection';
import {Sales,scopeOf} from './sales';
import type {Context} from './send-evidence';
import {Interlock} from './network';

type Tx=Pick<Database,'$queryRaw'|'salesNotice'|'salesOrder'|'salesEffect'|'salesLine'|'salesCursor'|'salesShipment'|
 'buyerReply'|'replySource'|'replyAudit'|'decisionRecord'|'decisionEvidence'|'catalogEvaluation'|'sendIntent'|'adminSession'>;
type Ticket={id:string;owner:string};
type Actor={userId:string;digest:string};
type Route={pack:string;buyer:string;conversation:string;members:string[];complete:boolean};
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const replyTenant=(c:Context)=>hash([c.provider,c.kind,c.businessId,c.application,c.seller,c.environment,c.site]);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
function token(x:unknown){
 if(typeof x!=='string'||!/^[-a-zA-Z0-9_.]{1,96}$/.test(x))return fail('invalid');
 return x;
}
function metadata(raw:unknown){
 if(raw==null)return [];
 if(!Array.isArray(raw)||raw.length>10)return fail('invalid');
 return raw.map(entry=>{
   const a=object(entry),size=a.size===undefined?null:String(a.size);
   if(size!==null&&!/^\d{1,15}$/.test(size))return fail('invalid');
   const mime=typeof a.type==='string'&&/^[a-z0-9.-]+\/[a-z0-9.+-]+$/i.test(a.type)?a.type:null;
   const ext=typeof a.name==='string'?a.name.match(/\.(png|jpg|jpeg|pdf|svg)$/i)?.[1]:null;
   return {id:token(a.id),type:mime,name:ext?'archivo.'+ext.toLowerCase():null,size,availability:'unverified'};
 });
}
async function audit(tx:Tx,notice:string,actor:string,event:string){
 await tx.replyAudit.create({data:{id:randomUUID(),notice,actor,event,at:new Date()}});
}

// Explicit fixture manifest supplied independently of notification and browser.
export class ReplyFlow {
 readonly scope:string;
 readonly tenant:string;
 private readonly name:string;
 private constructor(private db:Database,private market:Market,private sales:Sales,private c:Context,
  private actor:Actor,private gate:Interlock,private key:Buffer|Ring,private route:(external:string)=>Route,
  private hook:(stage:string)=>Promise<void>){
   this.scope=scopeOf(c);this.tenant=replyTenant(c);this.name='reply-'+this.scope.slice(-64);
 }
 static async open(db:Database,market:Market,actor:Actor,gate:Interlock,key:Buffer|Ring,
   route:(external:string)=>Route,hook: (stage:string)=>Promise<void>=async()=>{}){
   guard();
   if(!(gate instanceof Interlock)||gate.mode!=='simulation'||(Buffer.isBuffer(key)?key.length!==32:!key?.keys?.has(key.active)))fail('blocked');
   const c=await market.salesContext(actor);
   return new ReplyFlow(db,market,await Sales.contract(db,market),c,{...actor},gate,Buffer.isBuffer(key)?Buffer.from(key):key,route,hook);
 }
 private check(cap:'receive'|'consume'|'dispatch'){
   guard();
   const row={id:this.c.connectionId,generation:this.c.generation};
   if(!this.gate.allows(cap,this.c,row)||!this.gate.allows('messages',this.c,row))fail('blocked');
   this.market.permit(cap,row);
 }
 private async fence(tx:Tx,cap:'receive'|'consume'|'dispatch'){
   this.check(cap);
   const c=this.c;
   const ok=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "MarketConnection" WHERE id=${c.connectionId}::uuid
    AND generation=${c.generation}::uuid AND status='CONNECTED' AND "expiresAt">clock_timestamp()
    AND permissions @> ARRAY['orders','messages']::text[] AND scopes @> ARRAY['read']::text[] FOR SHARE`;
   const now=new Date();
   if(!ok.length||!await tx.adminSession.findFirst({where:{userId:this.actor.userId,digest:this.actor.digest,
     scope:readConfig().prefix,revokedAt:null,idleUntil:{gt:now},expiresAt:{gt:now},
     user:{active:true,businessId:c.businessId,roles:{some:{role:{code:'OWNER'}}}}},select:{digest:true}}))fail('blocked');
 }
 private async lock(tx:Tx){
   await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${this.scope},0))`;
 }
 async receive(payload:unknown,origin:'created'|'sync'|'reconcile'='created'){
   this.check('receive');
   const raw=object(payload);
   if(!Array.isArray(raw.actions)||raw.actions.length!==1||raw.actions[0]!=='created'||
     typeof raw.resource!=='string'||!(/^[a-f0-9]{32}$/i.test(raw.resource))||!uuid(raw.id??raw._id))fail('invalid');
   const pack=id(this.route(String(raw.resource)).pack);
   return this.db.$transaction(async tx=>{
     await this.lock(tx);await this.fence(tx,'receive');
     const n=await this.sales.replyNotice(tx,payload);
     const prior=await tx.replySource.findUnique({where:{notice:n.id}});
     if(prior){
       if(prior.pack!==pack)fail('invalid');
       await audit(tx,n.id,this.actor.userId,'REDELIVERY');
       return n.id;
     }
     if(n.status!=='PENDING'||n.collision)return n.id; // historical REVIEW stays untouched
     await tx.replySource.create({data:{notice:n.id,scope:this.scope,tenant:this.tenant,pack,origin,
       state:'PENDING',observed:new Date(),orders:[],requests:[],decisions:[],intents:[],duplicate:false}});
     await tx.decisionRecord.updateMany({where:{scope:this.scope,subject:'pack:'+pack,invalidated:null,draft:{not:null}},data:{invalidated:new Date()}});
     await audit(tx,n.id,this.actor.userId,'NOTICE');
     return n.id;
   });
 }
 async reserve(limit=10){
   if(!Number.isInteger(limit)||limit<1||limit>50)fail('invalid');
   return this.db.$transaction(async tx=>{
     await this.fence(tx,'dispatch');
     return tx.$queryRaw<Ticket[]>`WITH ready AS (SELECT n.id FROM "SalesNotice" n JOIN "ReplySource" r ON r.notice=n.id
       WHERE n.scope=${this.scope} AND n.topic='messages' AND n.status IN ('PENDING','LEASED')
       AND n.due<=now() AND NOT n.collision ORDER BY n.due,n.id LIMIT ${limit} FOR UPDATE OF n SKIP LOCKED)
       UPDATE "SalesNotice" n SET status='LEASED',owner=gen_random_uuid(),attempts=attempts+1,
       due=now()+interval '30 seconds' FROM ready WHERE n.id=ready.id RETURNING n.id,n.owner`;
   });
 }
 queue(){
   this.check('dispatch');
   return new Queue<Ticket>(this.name,{prefix:readConfig().prefix,connection:{...readConfig().redis,
     maxRetriesPerRequest:1,retryStrategy:()=>null,connectTimeout:1500,enableOfflineQueue:false,commandTimeout:2000}});
 }
 worker(){
   this.check('consume');
   return new Worker<Ticket>(this.name,job=>this.consume(job.data),{prefix:readConfig().prefix,
     connection:{...readConfig().redis,maxRetriesPerRequest:null}});
 }
 async dispatch(q:ReturnType<ReplyFlow['queue']>){
   if(q.name!==this.name)fail('blocked');
   const batch=await this.reserve();
   for(const t of batch){
     this.check('dispatch');
     await q.add('read',t,{jobId:t.owner,attempts:1,removeOnComplete:100,removeOnFail:100});
   }
   return batch;
 }
 private async fetchMessage(external:string,pack:string){
   const route=structuredClone(this.route(external));
   if(route.pack!==pack||id(route.buyer)===this.c.seller||!route.conversation.startsWith('fixture-')||
     !Array.isArray(route.members)||route.members.length>50||new Set(route.members.map(id)).size!==route.members.length)fail('identity');
   const conversation=token(route.conversation);
   let total:string|undefined,lane:string|null|undefined;
   for(let offset=0;offset<100;){
     this.check('consume');
     const {page,raw}=await this.market.fixtureReplyPage(pack,{offset,limit:10});
     if(page.status!=='active'||page.paging.offset!==String(offset)||!page.messages.length||
       page.messages.length>10||Number(page.paging.total)<offset+page.messages.length||
       (total!==undefined&&(total!==page.paging.total||lane!==page.lane)))fail('incomplete');
     total=page.paging.total;lane=page.lane;
     const index=page.messages.findIndex(m=>m.id===external);
     if(index>=0){
       const m=page.messages[index],v=object(raw[index]);
       if(m.outbound||!m.created||Date.parse(m.created)>Date.now()||v.conversation_id!==conversation||
         object(v.from).user_id!==route.buyer||object(v.to).user_id!==this.c.seller)fail('identity');
       const attachments=metadata(v.message_attachments??v.attachments);
       const text=v.text??'';
       if(typeof text!=='string'||text.length>4096||(!text.trim()&&!attachments.length))fail('invalid');
       const participant=mac(Buffer.isBuffer(this.key)?this.key:this.key.alias,route.buyer);
       const reported=new Date(m.created),plain=JSON.stringify({text,attachments,conversation,pack,participant,reported});
       const tenant=this.tenant;
       const legacy=Buffer.isBuffer(this.key)?this.key:this.key.legacy;
       const oldPrint=legacy?mac(legacy,JSON.stringify({text,attachments,conversation,pack,
         participant:mac(legacy,route.buyer),reported})):undefined;
       return {route,oldPrint,data:{external,tenant,pack,conversation,participant,reported,attachments,
         fingerprint:mac(Buffer.isBuffer(this.key)?this.key:this.key.integrity,plain),
         sealed:encrypt(this.key,tenant+external,plain)}};
     }
     offset+=page.messages.length;
     if(offset>=Number(total))break;
   }
   return fail('incomplete');
 }
 async consume(t:Ticket){
   if(!t||!uuid(t.id)||!uuid(t.owner))fail('invalid');
   const scope=this.scope,notice=t.id,actor=this.actor.userId;
   const where={scope,id:notice,owner:t.owner,status:'LEASED',topic:'messages',collision:false};
   const n=await this.db.$transaction(async tx=>{
     await this.fence(tx,'consume');
     return tx.salesNotice.findFirst({where:{...where,due:{gt:new Date()}}});
   });
   if(!n)return false;
   const source=await this.db.replySource.findUniqueOrThrow({where:{notice}});
   let found:Awaited<ReturnType<typeof this.fetchMessage>>;
   try{found=await this.fetchMessage(n.resource,source.pack)}
   catch{
     return this.db.$transaction(async tx=>{
       await this.fence(tx,'consume');
       const end=n.attempts>=5;
       const claim=await tx.salesNotice.updateMany({where:{...where,due:{gt:new Date()}},data:{
         owner:null,status:end?'REVIEW':'PENDING',due:new Date(Date.now()+Math.min(60000,1000*2**n.attempts)),
         error:'unverified',finished:end?new Date():null}});
       if(claim.count){
         if(end)await tx.replySource.update({where:{notice},data:{state:'BLOCKED'}});
         await audit(tx,notice,actor,end?'BLOCKED':'RETRY');
       }
       return false;
     });
   }
   await this.hook('read');
   const {data,route}=found;
   const result=await this.db.$transaction(async tx=>{
     await this.lock(tx);await this.fence(tx,'consume');
     const now=new Date();
     const claim=await tx.salesNotice.updateMany({where:{...where,due:{gt:now}},
       data:{owner:null,status:'DONE',finished:now,error:null}});
     if(!claim.count)return false;
     const {pack,external,tenant,conversation}=data;
     const inserted=await tx.buyerReply.createMany({data:[{...data,id:randomUUID(),observed:now}],skipDuplicates:true});
     const prior=await tx.buyerReply.findUniqueOrThrow({where:{tenant_external:{tenant,external}}});
     const expected=prior.sealed.includes('.')?(Buffer.isBuffer(this.key)?undefined:data.fingerprint):found.oldPrint;
     const conflict=prior.fingerprint!==expected;
     const sales=await tx.$queryRaw<{external:string;status:string}[]>`SELECT external,status FROM "SalesOrder"
       WHERE scope=${scope} AND pack=${pack} ORDER BY external FOR SHARE`;
     const orders=sales.map(o=>o.external);
     const verified=route.complete===true&&orders.length>0&&hash([...route.members].sort())===hash([...orders].sort());
     const records=verified&&!conflict?await tx.decisionRecord.findMany({where:{scope,conversation,subject:'pack:'+pack,
       state:{in:['DRAFT_READY','ALREADY_REQUESTED']},created:{lte:data.reported}},select:{id:true,evaluation:true,orders:true}}):[];
     const candidates=records.filter(r=>hash([...r.orders].sort())===hash([...orders].sort()));
     const decisions=candidates.map(r=>r.id);
     const requests=(await tx.catalogEvaluation.findMany({where:{scope,id:{in:candidates.map(r=>r.evaluation)}},select:{request:true}})).map(r=>r.request);
     const sends=await tx.sendIntent.findMany({where:{scope,conversation,decision:{in:decisions},created:{lte:data.reported}},
       select:{id:true,state:true}});
     const ambiguous=decisions.length>1||requests.length>1||sends.length>1;
     const state=conflict?'MANUAL_REVIEW':!sales.length?'UNMATCHED':!verified?'MANUAL_REVIEW':
       sales.some(r=>r.status==='cancelled')?'BLOCKED':ambiguous?'AMBIGUOUS':'CORRELATED';
     await this.hook('beforeCommit');
     await this.fence(tx,'consume');
     if(n.due<=new Date())throw Error('expired');
     await tx.replySource.update({where:{notice},data:{reply:prior.id,observed:now,state,
       orders:verified&&!conflict?orders:[],requests,decisions,intents:sends.map(s=>s.id),
       duplicate:!inserted.count,conflict:conflict?data.sealed:null}});
     await audit(tx,notice,actor,expected===undefined?'KEY_UNAVAILABLE':conflict?'CONFLICT':inserted.count?'RECEIVED':'DUPLICATE');
     await audit(tx,notice,actor,state);
     return true;
   });
   if(result)await this.hook('committed');
   return result;
 }
}

export async function replyReport(tx:Tx,scope:string,actor:string,input:Record<string,unknown>,reject:(n:number)=>never){
 const {page=1,size=20,sale,conversation,request,state,notice}=input;
 const base={source:'contract',commercial:false,automationAllowed:false,requiresReview:true,complete:false};
 if(Object.keys(input).some(k=>!['op','page','size','sale','conversation','request','state','notice','provenance'].includes(k))||
   typeof page!=='number'||!Number.isInteger(page)||page<1||page>1000000||
   typeof size!=='number'||!Number.isInteger(size)||size<1||size>50||
   (request!==undefined&&!uuid(request))||(notice!==undefined&&!uuid(notice))||
   (sale!==undefined&&(typeof sale!=='string'||!(/^[1-9]\d{0,29}$/.test(sale))))||
   (conversation!==undefined&&(typeof conversation!=='string'||!/^fixture-[\w.-]{1,88}$/.test(conversation)))||
   (state!==undefined&&(typeof state!=='string'||!['PENDING','CORRELATED','AMBIGUOUS','UNMATCHED','MANUAL_REVIEW','BLOCKED','STALE'].includes(state))))return reject(400);
 const allSources=input.provenance===true;
 if(input.provenance!==undefined&&typeof input.provenance!=='boolean')return reject(400);
 // Project the current evidence per identity before pagination. Conflicts are sticky.
 const chosen=notice||allSources?undefined:await tx.$queryRaw<{notice:string}[]>`SELECT DISTINCT ON (coalesce(reply,notice)) notice
  FROM "ReplySource" WHERE scope=${scope}
  ORDER BY coalesce(reply,notice),(conflict IS NOT NULL) DESC,observed DESC,notice DESC`;
 const filter={scope,notice:chosen?{in:chosen.map(s=>s.notice)}:notice,state,orders:sale?{has:sale}:undefined,requests:request?{has:request}:undefined,
   ...(conversation?{reply:{in:(await tx.$queryRaw<{id:string}[]>`SELECT DISTINCT b.id FROM "BuyerReply" b
    JOIN "ReplySource" s ON s.reply=b.id AND s.tenant=b.tenant WHERE s.scope=${scope} AND b.conversation=${conversation} AND s.conflict IS NULL`).map(r=>r.id)}}:{})};

 const total=await tx.replySource.count({where:filter});
 if(notice&&!total)return reject(404);
 const sources=await tx.replySource.findMany({where:filter,orderBy:[{observed:'desc'},{notice:'asc'}],skip:(page-1)*size,take:size});
 const rows=[];
 for(const s of sources){
   const msg=!s.conflict&&s.reply?await tx.buyerReply.findFirst({where:{id:s.reply,tenant:s.tenant},
     select:{id:true,external:true,conversation:true,reported:true,attachments:true}}):null;
   const history=notice?await tx.replyAudit.findMany({where:{notice},orderBy:[{at:'desc'},{id:'desc'}],
     take:50,select:{event:true,at:true}}):undefined;
   const cancelled=!!s.orders.length&&await tx.salesOrder.count({where:{scope,external:{in:s.orders},status:'cancelled'}});
   rows.push({notice:s.notice,pack:s.pack,origin:s.origin,observed:s.observed,duplicate:s.duplicate,
     state:cancelled?'BLOCKED':s.state,recorded:s.state,orders:s.orders,requests:s.requests,decisions:s.decisions,
     intents:s.intents,message:msg?{...msg,direction:'incoming'}:null,history});
 }
 if(rows.length)await tx.replyAudit.createMany({data:rows.map(r=>({id:randomUUID(),notice:r.notice,actor,event:'ACCESS',at:new Date()}))});
 return {...base,page,size,total,rows};
}

