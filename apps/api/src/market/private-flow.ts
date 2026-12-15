import {replyTenant} from './replies';
import {isDeepStrictEqual} from 'node:util';
import {randomUUID} from 'node:crypto';
import {Queue,Worker} from 'bullmq';
import {readConfig} from '@lumaes/config';
import type {Database} from '../inbox';
import {Sales,scopeOf} from './sales';
import {Market} from './connection';
import {Interlock} from './network';
import {catalog} from './catalog';
import {verifyEvidence,type Context,type Source,type WindowPolicy} from './send-evidence';
import {PrivateChannel,fingerprint,type Envelope} from './private-channel';

type Ticket={id:string;ticket:string};
type Intent=Awaited<ReturnType<Database['sendIntent']['findFirstOrThrow']>>;
type Hook=(phase:string,id:string)=>Promise<void>;
const deadline=()=>new Date(Date.now()+30000);
const queueName=(scope:string)=>'fixture-engraving-'+scope.slice(-64);
const result=(state:string,id?:string)=>({state,id,commercial:false,automationAllowed:false});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export class PrivateFlow {
  private readonly scope:string;
  constructor(private db:Database,private market:Market,private c:Context,private digest:string,
    private gate:Interlock,private policy:WindowPolicy,private source:Source,private channel:PrivateChannel,
    private hook:Hook=async()=>{}){
    this.scope=scopeOf(c);
    this.policy=Object.freeze({...policy});
    this.c=Object.freeze({...c});
    this.check();
  }
  private check(){
    const p=this.policy;
    if(!(this.channel instanceof PrivateChannel)||!(this.gate instanceof Interlock)||this.gate.mode!=='simulation'||
      p.grant!=='fixture_engraving'||!Number.isSafeInteger(p.start)||p.start>Date.now()||
      !Number.isSafeInteger(p.age)||p.age<1||p.age>86400000||!Number.isSafeInteger(p.ttl)||p.ttl<1||p.ttl>300000||
      !(['orders','messages','consume','dispatch','receive'] as const).every(k=>this.gate.allows(k,this.c,
        {id:this.c.connectionId,generation:this.c.generation})))throw Error('closed');
  }
  private async authorize(){
    this.check();
    if(scopeOf(await this.market.salesContext())!==this.scope)throw Error('generation');
    const now=new Date();
    const active=await this.db.adminSession.findFirst({where:{digest:this.digest,scope:readConfig().prefix,
      revokedAt:null,expiresAt:{gt:now},idleUntil:{gt:now},user:{active:true,businessId:this.c.businessId,
        roles:{some:{role:{code:'OWNER'}}}}},select:{userId:true}});
    if(!active)throw Error('session');
    const current=await this.db.marketConnection.findFirst({where:{id:this.c.connectionId,generation:this.c.generation,
      status:'CONNECTED',permissions:{hasEvery:['orders','messages']},scopes:{has:'read'},expiresAt:{gt:new Date()}},select:{id:true}});
    if(!current)throw Error('permission');
    this.check();
  }
  // Only private notification input. A replay can resume a previously persisted projection.
  async receive(event:unknown){
    await this.authorize();
    const sales=await Sales.contract(this.db,this.market);
    const notice=await sales.receive(event);
    const row=await this.db.salesNotice.findUniqueOrThrow({where:{id:notice}});
    if(row.scope!==this.scope||row.collision||row.received.getTime()<this.policy.start)return result('BLOCKED');
    if(row.status!=='DONE'){
      this.check();
      const tickets=await sales.reserve(1,notice);
      for(const ticket of tickets){this.check();await sales.consume(ticket)}
    }
    const done=await this.db.salesNotice.findFirst({where:{id:notice,scope:this.scope,status:'DONE',collision:false}});
    if(!done)return result('WAITING_DATA');
    return this.prepare(done.id);
  }
  async prepare(notice:string){
    await this.authorize();
    const db=this.db,scope=this.scope;
    const n=await db.salesNotice.findFirstOrThrow({where:{id:notice,scope,status:'DONE',topic:'orders_v2',
      collision:false,received:{gte:new Date(this.policy.start)}}});
    const external=n.resource.split('/').pop()!;
    const o=await db.salesOrder.findUniqueOrThrow({where:{scope_external:{scope,external}}});
    if(!o.pack)return result('WAITING_CONVERSATION');
    const pack=o.pack,subject='pack:'+pack;
    const existing=await db.sendIntent.findFirst({where:{scope,subject}});
    if(existing){
      await db.sendIntent.update({where:{id:existing.id},data:{duplicates:{increment:1}}});
      return result(existing.state,existing.id);
    }
    const members=await db.salesOrder.findMany({where:{scope,pack},select:{external:true},orderBy:{external:'asc'}});
    const priorDraft=await db.decisionRecord.findFirst({where:{scope,subject,invalidated:null,state:'DRAFT_READY',expires:{gt:new Date()}}});
    const original=priorDraft?await db.catalogEvaluation.findFirst({where:{scope,id:priorDraft.evaluation}}):null;
    const request=original?.request??randomUUID(),orders=members.map(x=>x.external);
    const run=(op:string)=>catalog(db,this.c,this.digest,{op,request,...(op==='evaluate'?{orders}:{})});
    if(!original)await run('evaluate');
    this.check();
    let e:Awaited<ReturnType<typeof verifyEvidence>>;
    try{e=await verifyEvidence(db,this.market,this.c,this.policy,this.source,pack)}
    catch{return result('WAITING_DATA')}
    if(fingerprint(e.orders)!==fingerprint(orders))return result('STALE');
    this.check();
    const evidence=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${scope},0))`;
      const prior=await tx.decisionEvidence.findFirst({where:{scope,subject},orderBy:{version:'desc'}});
      if(prior&&prior.observed>e.observed)throw Error('late');
      if(priorDraft&&prior&&prior.id===priorDraft.evidence&&prior.conversation===e.conversation&&
         isDeepStrictEqual(prior.proof,e.proof)&&isDeepStrictEqual(prior.orders,orders))return prior;
      return tx.decisionEvidence.create({data:{id:randomUUID(),scope,subject,pack,orders,conversation:e.conversation,
        observed:e.observed,version:(prior?.version??0)+1,proof:e.proof}});
    });
    this.check();
    const decision=await run('decide') as {id:string;state:string};
    if(decision.state!=='DRAFT_READY')return result(decision.state);
    await this.hook('beforeIntent',decision.id);
    await this.authorize();
    const intent=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${scope},0))`;
      const d=await tx.decisionRecord.findFirstOrThrow({where:{id:decision.id,scope,invalidated:null,evidence:evidence.id,
        expires:{gt:new Date()},state:'DRAFT_READY'}});
      const template=await tx.decisionTemplate.findFirstOrThrow({where:{id:d.template!,scope,active:true}});
      const keys=[subject,'conversation:'+e.conversation,...orders.map(x=>'order:'+x)].map(x=>fingerprint([d.ownerKey,x]));
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${d.ownerKey},0))`;
      this.check();
      if(await tx.sendKey.findFirst({where:{key:{in:keys}}}))return null;
      const id=randomUUID(),now=new Date();
      const row=await tx.sendIntent.create({data:{id,scope,subject,ownerKey:d.ownerKey,conversation:e.conversation,orders,
        decision:d.id,request,connectionId:this.c.connectionId,generation:this.c.generation,actor:d.actor,policy:this.policy,
        routeHash:e.routeHash,contentHash:fingerprint(d.draft),draftVersion:d.version,templateVersion:template.version,
        state:'PREPARED',created:now,updated:now,attempts:0,duplicates:0}});
      await tx.sendKey.createMany({data:keys.map(key=>({key,intent:id}))});
      return row;
    });
    if(!intent)return result('BLOCKED');
    await this.hook('prepared',intent.id);
    return result(intent.state,intent.id);
  }
  queue(){
    this.check();
    return new Queue<Ticket>(queueName(this.scope),{prefix:readConfig().prefix,
      connection:{...readConfig().redis,maxRetriesPerRequest:1,retryStrategy:()=>null,connectTimeout:1500,enableOfflineQueue:false,commandTimeout:2000}});
  }
  worker(){
    this.check();
    return new Worker<Ticket>(queueName(this.scope),job=>this.consume(job.data),
      {prefix:readConfig().prefix,concurrency:2,connection:{...readConfig().redis,maxRetriesPerRequest:null}});
  }
  async recover(){
    this.check();
    const where={scope:this.scope,lease:{lte:new Date()}};
    const lost=await this.db.sendIntent.updateMany({where:{...where,state:'SENDING'},data:{
      state:'UNCERTAIN',error:'lost_after_arm',lease:null,updated:new Date()}});
    this.check();
    const safe=await this.db.sendIntent.updateMany({where:{...where,state:{in:['QUEUED','RESERVED','VALIDATING']},attempts:0},
      data:{state:'PREPARED',ticket:null,lease:null,updated:new Date()}});
    return {uncertain:lost.count,prepared:safe.count};
  }
  async automatic(event:unknown,queue:ReturnType<PrivateFlow['queue']>){
    const created=await this.receive(event);
    if(created.state==='PREPARED')await this.dispatch(queue);
    return created;
  }
  async dispatch(queue:ReturnType<PrivateFlow['queue']>,limit=10){
    await this.authorize();
    if(!Number.isInteger(limit)||limit<1||limit>25||queue.name!==queueName(this.scope))throw Error('dispatch');
    await this.recover();
    if(await queue.getWaitingCount()>=100)return [];
    const batch=await this.db.$queryRaw<Ticket[]>`WITH next AS (
      SELECT id FROM "SendIntent" WHERE scope=${this.scope} AND state='PREPARED' AND attempts=0
      ORDER BY created LIMIT ${limit} FOR UPDATE SKIP LOCKED)
      UPDATE "SendIntent" s SET state='QUEUED',ticket=gen_random_uuid(),lease=now()+interval '30 seconds',updated=now()
      FROM next WHERE s.id=next.id RETURNING s.id,s.ticket`;
    for(const t of batch){
      this.check();
      await queue.add('fixture',t,{jobId:t.ticket,attempts:1,removeOnComplete:100,removeOnFail:100});
      await this.hook('queued',t.id);
    }
    return batch;
  }
  private envelope(i:Intent,recipient:string):Envelope{
    return {id:i.id,conversation:i.conversation,recipient,purpose:'engraving',digest:i.contentHash,created:i.created.toISOString()};
  }
  async consume(t:Ticket){
    await this.authorize();
    if(!t||!uuid.test(t.id)||!uuid.test(t.ticket))throw Error('ticket');
    const db=this.db,scope=this.scope,where={id:t.id,ticket:t.ticket,scope};
    const move=async(from:string,state:string,error:string|null=null)=>db.sendIntent.updateMany({
      where:{...where,state:from,attempts:0,lease:{gt:new Date()}},
      data:{state,updated:new Date(),error,lease:['RESERVED','VALIDATING'].includes(state)?deadline():null}});
    if(!(await move('QUEUED','RESERVED')).count)return false;
    await this.hook('reserved',t.id);
    this.check();
    if(!(await move('RESERVED','VALIDATING')).count)return false;
    const i=await db.sendIntent.findFirstOrThrow({where});
    const d=await db.decisionRecord.findFirstOrThrow({where:{id:i.decision,scope}});
    if(d.invalidated||d.expires<=new Date()){
      const cancelled=await db.salesOrder.count({where:{scope,external:{in:i.orders},status:'cancelled'}});
      await move('VALIDATING',cancelled?'CANCELLED':'STALE','invalidated');return false;
    }
    await this.hook('validating',t.id);
    let e:Awaited<ReturnType<typeof verifyEvidence>>;
    try{
      await this.authorize();
      e=await verifyEvidence(db,this.market,this.c,this.policy,this.source,i.subject.slice(5));
      const preview=await catalog(db,this.c,this.digest,{op:'decisionPreview',request:i.request}) as
        {draft:string;state:string;templateVersion:number};
      const original=i.policy as unknown as WindowPolicy;
      if(preview.state!=='DRAFT_READY'||!preview.draft||preview.templateVersion!==i.templateVersion||
        fingerprint(preview.draft)!==i.contentHash||i.routeHash!==e.routeHash||i.conversation!==e.conversation||
        original.start!==this.policy.start||original.ttl!==this.policy.ttl||original.age!==this.policy.age||
        !e.proof.allowed||e.proof.uncertain)throw Error('changed');
    }catch{
      await move('VALIDATING','BLOCKED','revalidation');return false;
    }
    await this.hook('beforeArm',i.id);
    const tenant=replyTenant(this.c),replyPack=i.subject.slice(5);
    this.check();
    const count=await db.$executeRaw`UPDATE "SendIntent" s SET state='SENDING',attempts=1,updated=now(),lease=now()+interval '30 seconds'
      FROM "DecisionRecord" d,"MarketConnection" c WHERE s.id=${i.id}::uuid AND s.ticket=${t.ticket}::uuid
      AND s.state='VALIDATING' AND s.attempts=0 AND s.lease>now() AND d.id=s.decision AND NOT EXISTS (SELECT 1 FROM "ReplySource" r WHERE r.tenant=${tenant} AND r.pack=${replyPack}) AND d.invalidated IS NULL
      AND d.state='DRAFT_READY' AND d.expires>now() AND d.version=s."draftVersion" AND c.id=s."connectionId"
      AND c.generation=s.generation AND c.status='CONNECTED' AND c."expiresAt">now()`;
    if(count!==1){await move('VALIDATING','STALE','fence');return false}
    await this.hook('armed',i.id);
    const stop=setInterval(()=>{void this.gate.stopped},20);
    try{
      await this.authorize();
      const [live]=await db.$queryRaw<{draft:string}[]>`SELECT d.draft FROM "SendIntent" s
        JOIN "DecisionRecord" d ON d.id=s.decision
        JOIN "MarketConnection" c ON c.id=s."connectionId"
        WHERE s.id=${i.id}::uuid AND s.ticket=${t.ticket}::uuid AND s.state='SENDING' AND s.lease>now()
        AND NOT EXISTS (SELECT 1 FROM "ReplySource" r WHERE r.tenant=${tenant} AND r.pack=${replyPack}) AND d.invalidated IS NULL AND d.expires>now() AND c.status='CONNECTED' AND c.generation=s.generation
        AND c."expiresAt">now() AND c.permissions @> ARRAY['orders','messages']::text[]`;
      if(!live?.draft||fingerprint(live.draft)!==i.contentHash||Date.now()-+e.observed>=this.policy.ttl||
        Date.now()-Date.parse(e.proof.purchased)>this.policy.age)throw Error('stale');
      this.check();
      const reply=await this.channel.send(this.envelope(i,e.recipient),live.draft,this.gate.signal);
      await this.hook('transmitted',i.id);
      if(this.gate.stopped)throw Error('cut');
      const saved=await db.sendIntent.updateMany({where:{...where,state:'SENDING',lease:{gt:new Date()}},data:{
        state:reply.state,updated:new Date(),lease:null,receipt:reply.receipt,error:reply.state==='UNCERTAIN'?'no_confirmation':null}});
      return saved.count===1;
    }catch{
      await db.sendIntent.updateMany({where:{...where,state:'SENDING'},data:{state:'UNCERTAIN',updated:new Date(),
        lease:null,error:'interrupted'}});
      return false;
    }finally{clearInterval(stop)}
  }
  async reconcile(id:string){
    await this.authorize();
    const i=await this.db.sendIntent.findFirstOrThrow({where:{id,scope:this.scope,state:{in:['UNCERTAIN','ACCEPTED']}}});
    const a=await this.source(i.subject.slice(5));
    if(a.scope!==i.scope||a.conversation!==i.conversation||a.seller!==this.c.seller||!a.verified)return false;
    this.check();
    const answer=await this.channel.lookup(this.envelope(i,a.recipient),this.gate.signal);
    if(answer.state!=='CONFIRMED'||!answer.receipt||(i.receipt&&i.receipt!==answer.receipt))return false;
    return (await this.db.sendIntent.updateMany({where:{id,scope:this.scope,state:i.state},
      data:{state:'CONFIRMED',receipt:answer.receipt,updated:new Date(),error:null}})).count===1;
  }
}
