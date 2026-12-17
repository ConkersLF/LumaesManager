import {createHash,randomUUID} from 'node:crypto';
import {Queue,Worker} from 'bullmq';
import {readConfig} from '@lumaes/config';
import type {Database} from '../inbox';
import {Market} from './connection';
import {Failure,fail,guard,id,type Topic} from './client';
import {missed} from './schemas';

type Context=Awaited<ReturnType<Market['salesContext']>>;
type Order=Awaited<ReturnType<Market['order']>>;
type Tx=Pick<Database,'salesNotice'|'salesOrder'|'salesEffect'|'salesLine'|'salesCursor'|'salesShipment'|'$queryRaw'>;
export type SalesBoundary=(tx:Tx,phase:'check'|'receive'|'reserve'|'commit'|'page',data?:{id:string;owner?:string;review?:boolean})=>Promise<void>;
type Ticket={id:string;owner:string};
type Notice=ReturnType<typeof missed>['notices'][number];
type Rule={item:string;variation:string|null;ref:string;kind:'engraving'|'standard'};
type Mode='initial'|'incremental'|'reconcile'|'missed';
type Hook=(phase:'reserved'|'read'|'committed'|'page'|'confirmed')=>Promise<void>;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const scopeOf=(c:Pick<Context,'businessId'|'connectionId'|'generation'|'application'|'seller'|'site'|'environment'|'provider'|'kind'>)=>'contract:testing:'+digest([c.businessId,c.connectionId,c.generation,c.application,c.seller,c.site,c.environment,c.provider,c.kind]);
const category=(e:unknown)=>e instanceof Failure?e.category:'storage';
const stamp=(s:string|null)=>s?new Date(s):null;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function classify(line:Order['lines'][number],rules:readonly Rule[]){
  const candidates=rules.filter(x=>x.item===line.item&&x.variation===line.variation);
  const r=candidates[0];
  if(candidates.length===1&&r&&/^[\w.-]{1,64}$/.test(r.ref)&&['standard','engraving'].includes(r.kind))
    return {classification:r.kind,rule:r.ref};
  return {classification:candidates.length?'ambiguous':'unknown',rule:null};
}
export const orderRevision=(o:Order)=>digest({...o,lines:o.lines.map(l=>({...l,index:0})).sort((a,b)=>digest(a).localeCompare(digest(b)))});
async function project(tx:Tx,scope:string,o:Order,rules:readonly Rule[],observed:Date){
  const external=o.id,updated=stamp(o.updated),now=new Date();
  const old=await tx.salesOrder.findUnique({where:{scope_external:{scope,external}}});
  const groups=o.lines.map(l=>digest([l.item,l.variation,l.sku]));
  const revision=orderRevision(o);
  if(old){
    if(old.revision===revision){
      await tx.salesOrder.update({where:{id:old.id},data:{synced:now}});
      return 'DONE';
    }
    if(updated&&old.updated&&updated<old.updated)return 'DONE';
    if(!updated||!old.updated||+updated===+old.updated||o.quality!=='valid'||
      (old.status==='cancelled'&&o.status.raw!=='cancelled')){
      await tx.salesOrder.update({where:{id:old.id},data:{reconcile:true,reasons:[...new Set([...old.reasons,'conflict'])]}});
      return 'REVIEW';
    }
  }
  const reasons=new Set<string>();
  if(!updated)reasons.add('no_version');
  if(o.quality!=='valid')reasons.add(o.quality);
  if(o.status.raw==='paid'&&!o.payments?.some(p=>p.status.raw==='approved'))reasons.add('payment');
  const lines=o.lines.map((l,i)=>{
    const rule=classify(l,rules);
    const ambiguous=groups.filter(x=>x===groups[i]).length>1;
    if(ambiguous)reasons.add('ambiguous_line');
    if(!rule.rule)reasons.add('rule');
    if(l.price===null)reasons.add('price');
    const identity=ambiguous?digest([groups[i],revision,i]):groups[i]!;
    return {identity,item:l.item,variation:l.variation,sku:l.sku,price:l.price,quantity:l.quantity,
      currency:o.currency,...rule,quality:ambiguous||!rule.rule||!l.price?'review':'valid',active:true};
  });
  if(old&&(old.shipment&&!o.shipment||old.pack&&!o.pack))reasons.add('missing_reference');
  const data={updated,observed,synced:now,status:o.status.raw,currency:o.currency,total:o.total,paid:o.paid,
    pack:o.pack??old?.pack??null,shipment:o.shipment??old?.shipment??null,cancellation:o.cancellation??{},
    payments:o.payments??[],quality:o.quality,reasons:[...reasons],revision,reconcile:reasons.size>0,automationAllowed:false};
  const orderId=old?.id??randomUUID();
  if(old)await tx.salesOrder.update({where:{id:orderId},data});
  else await tx.salesOrder.create({data:{id:orderId,scope,external,...data}});
  await tx.salesLine.updateMany({where:{orderId,active:true},data:{active:false}});
  for(const {identity,...line} of lines){
    await tx.salesLine.upsert({where:{orderId_identity:{orderId,identity}},update:line,
      create:{...line,id:randomUUID(),orderId,identity}});
  }
  await tx.salesEffect.create({data:{id:randomUUID(),scope,resource:external,purpose:'order',revision,created:now}});
  return 'DONE';
}

async function logistics(tx:Tx,scope:string,shipment:Awaited<ReturnType<Market['shipment']>>,observed:Date){
  const external=shipment.id,where={scope_external:{scope,external}};
  const old=await tx.salesShipment.findUnique({where});
  const updated=stamp(shipment.updated),revision=digest(shipment);
  if(old){
    if(old.revision===revision||updated&&old.updated&&updated<old.updated)return 'DONE';
    if(!updated||!old.updated||+updated===+old.updated){
      await tx.salesShipment.update({where,data:{reconcile:true}});
      return 'REVIEW';
    }
  }
  const data={updated,observed,revision,status:shipment.status.raw,substatus:shipment.substatus,
    mode:shipment.mode,logisticType:shipment.logisticType,reconcile:!updated||!shipment.status.known};
  if(old)await tx.salesShipment.update({where,data});
  else await tx.salesShipment.create({data:{...data,scope,external,id:randomUUID()}});
  await tx.salesEffect.create({data:{id:randomUUID(),scope,resource:external,purpose:'shipment',revision,created:observed}});
  return 'DONE';
}

// Local recovery budget. A complete provider page does not certify historical coverage.
export function missedGap(from:number,to:number,reference:number,previousEnd?:number){
  const budget=48*60*60*1000;
  return to-from>budget || from<reference-budget || (previousEnd!==undefined && from>previousEnd);
}

export class Sales {
  readonly scope:string;
  private constructor(private db:Database,private market:Market,private c:Context,
    private rules:readonly Rule[],private hook?:Hook,private boundary?:SalesBoundary){this.scope=scopeOf(c)}
  static async contract(db:Database,market:Market,rules:readonly Rule[]=[],hook?:Hook,boundary?:SalesBoundary){
    guard();
    if(!(market instanceof Market))fail('blocked');
    return new Sales(db,market,await market.salesContext(),structuredClone(rules),hook,boundary);
  }
  private permit(cap:import('./network').Capability){
    this.market.permit(cap,{id:this.c.connectionId,generation:this.c.generation});
  }
  private async fence(tx:Tx){
    if(this.market.gate?.stopped)fail('blocked');
    guard();
    await this.boundary?.(tx,'check');
    const c=this.c;
    const rows=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "MarketConnection"
      WHERE id=${c.connectionId}::uuid AND generation=${c.generation}::uuid AND "businessId"=${c.businessId}::uuid
      AND seller=${c.seller} AND application=${c.application} AND site='MLM' AND environment='testing'
      AND kind='contract' AND provider='mercadolibre' AND status='CONNECTED' FOR SHARE`;
    if(!rows.length)fail('stale');
  }
  private async save(tx:Tx,n:Notice,incoming=false){
    const {connectionId,generation,businessId,application,seller,site,environment}=this.c;
    const scope=this.scope,topic=n.topic,event=n.event,now=new Date();
    const supported=incoming||topic==='orders_v2'||topic==='shipments';
    const data={id:randomUUID(),scope,connectionId,generation,businessId,application,seller,site,environment,
      topic,event,resource:n.resource,reported:stamp(n.sent),received:now,duplicates:0,collision:false,
      status:supported?'PENDING':'REVIEW',attempts:0,due:now,
      finished:supported?null:now,error:supported?null:'unsupported'};
    const inserted=await tx.salesNotice.createMany({data:[data],skipDuplicates:true});
    if(inserted.count||!event)return data.id;
    const where={scope_topic_event:{scope,topic,event}};
    const old=await tx.salesNotice.findUniqueOrThrow({where});
    if(old.resource!==data.resource||(old.reported&&data.reported&&+old.reported!==+data.reported)){
      await tx.salesNotice.update({where,data:{collision:true}});
      return (await tx.salesNotice.create({data:{...data,event:null,collision:true,status:'REVIEW',error:'collision',finished:now}})).id;
    }
    await tx.salesNotice.update({where,data:{duplicates:{increment:1}}});
    return old.id;
  }
  // Internal capability only. No HTTP registration and no identity selection from the payload.
  async replyNotice(tx:Tx,payload:unknown){
    guard();this.permit('receive');
    const n=missed({messages:[payload]},this.c,'messages').notices[0]!;
    await this.fence(tx);
    const key=await this.save(tx,n,true);
    return tx.salesNotice.findUniqueOrThrow({where:{id:key}});
  }
  async receive(payload:unknown,topic:Topic='orders_v2'){
    guard();
    this.permit('receive');
    const n=missed({messages:[payload]},this.c,topic).notices[0]!;
    return this.db.$transaction(async tx=>{await this.fence(tx);const id=await this.save(tx,n);await this.boundary?.(tx,'receive',{id});return id});
  }
  async reserve(limit=20,notice?:string){
    guard();
    this.permit('dispatch');
    if(!Number.isInteger(limit)||limit<1||limit>100)fail('invalid');
    return this.db.$transaction(async tx=>{
      await this.fence(tx);
      const tickets=await tx.$queryRaw<Ticket[]>`WITH ready AS (SELECT id FROM "SalesNotice" WHERE topic<>'messages' AND scope=${this.scope}
        AND (${notice??null}::uuid IS NULL OR id=${notice??null}::uuid) AND (status='PENDING' OR (status='LEASED' AND NOT ${!!this.boundary})) AND due<=now() ORDER BY due,id LIMIT ${limit} FOR UPDATE SKIP LOCKED)
        UPDATE "SalesNotice" n SET status='LEASED',owner=gen_random_uuid(),attempts=attempts+1,
        due=now()+interval '30 seconds' FROM ready WHERE n.id=ready.id RETURNING n.id,n.owner`;
      for(const t of tickets)await this.boundary?.(tx,'reserve',t);
      return tickets;
    });
  }
  private live(t:Ticket){return {id:t.id,owner:t.owner,scope:this.scope,status:'LEASED'}}
  private async retry(t:Ticket,reason:string){
    await this.db.$executeRaw`UPDATE "SalesNotice" SET owner=NULL,error=${reason},
      status=CASE WHEN attempts>=6 THEN 'FAILED' ELSE 'PENDING' END,
      finished=CASE WHEN attempts>=6 THEN now() ELSE NULL END,
      due=now()+make_interval(secs=>LEAST(60,POWER(2,LEAST(attempts,6))))
      WHERE id=${t.id}::uuid AND scope=${this.scope} AND owner=${t.owner}::uuid AND status='LEASED'`;
  }
  queue(){
    guard();
    return new Queue<Ticket>('sales-'+this.scope.slice(-64),{prefix:readConfig().prefix,
      connection:{...readConfig().redis,maxRetriesPerRequest:1,enableOfflineQueue:false,commandTimeout:2000}});
  }
  worker(){
    this.permit('consume');
    guard();
    return new Worker<Ticket>('sales-'+this.scope.slice(-64),job=>this.consume(job.data),
      {prefix:readConfig().prefix,connection:{...readConfig().redis,maxRetriesPerRequest:null}});
  }
  async dispatch(queue:ReturnType<Sales['queue']>){
    const batch=await this.reserve();
    for(const t of batch){
      await this.hook?.('reserved');
      this.permit('dispatch');
      try{await queue.add('order',t,{jobId:t.id+'-'+t.owner,removeOnComplete:100,removeOnFail:100})}
      catch{await this.retry(t,'queue')}
    }
    return batch;
  }
  async consume(t:Ticket){
    this.permit('consume');
    guard();
    if(!t||typeof t.id!=='string'||typeof t.owner!=='string'||!uuid.test(t.id)||!uuid.test(t.owner))fail('invalid');
    const where=this.live(t);
    const n=await this.db.salesNotice.findFirst({where});
    if(!n)return false;
    try{
      if(!['orders_v2','shipments'].includes(n.topic)||n.connectionId!==this.c.connectionId||n.generation!==this.c.generation||
        n.businessId!==this.c.businessId||n.application!==this.c.application||n.seller!==this.c.seller||
        n.environment!=='testing'||n.site!=='MLM'||scopeOf(await this.market.salesContext())!==this.scope)fail('stale');
      if(this.boundary)await this.db.$transaction(tx=>this.fence(tx));
      const order=n.topic==='orders_v2'?await this.market.order(id(n.resource)):null;
      const shipment=order?null:await this.market.shipment(id(n.resource));
      const observed=new Date();
      await this.hook?.('read');
      this.permit('consume');
      const done=await this.db.$transaction(async tx=>{
        await this.fence(tx);
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${this.scope+':'+n.topic+':'+n.resource},0))`;
        const claimed=await tx.salesNotice.updateMany({where:{...where,due:{gt:new Date()}},
          data:{status:'DONE',owner:null,finished:new Date(),error:null}});
        if(!claimed.count)return false;
        const result=order?await project(tx,this.scope,order,this.rules,observed):
          await logistics(tx,this.scope,shipment!,observed);
        if(result==='REVIEW')await tx.salesNotice.update({where:{id:n.id},data:{status:result,error:'conflict'}});
        await this.boundary?.(tx,'commit',{...t,review:result==='REVIEW'});
        return true;
      });
      if(done)await this.hook?.('committed');
      return done;
    }catch(e){
      if(this.boundary)throw e;
      if(this.market.gate?.stopped)return false;
      const reason=category(e);
      if(['stale','identity','invalid','blocked'].includes(reason)){
        await this.db.salesNotice.updateMany({where,data:{status:reason==='stale'?'STALE':'REVIEW',
          owner:null,error:reason,finished:new Date()}});
      }else await this.retry(t,reason);
      return false;
    }
  }

  async page(mode:Mode,from:Date,to:Date,signal?:AbortSignal,topic:Topic='orders_v2',reference=Date.now()){
    guard();
    if(!Number.isFinite(reference)||!['initial','incremental','reconcile','missed'].includes(mode)||!(from<to)||
      (mode!=='missed'&&topic!=='orders_v2'))fail('invalid');
    this.permit(mode==='reconcile'?'reconcile':mode==='missed'?'feeds':'sync');
    const scope=this.scope,key={scope,mode,topic},where={scope_mode_topic:key};
    if(scopeOf(await this.market.salesContext())!==scope)fail('stale');
    const prior=await this.db.salesCursor.findUnique({where});
    const resume=prior&&!prior.complete&&prior.error!=='incomplete';
    if(resume&&(+from!==+prior.start||+to!==+prior.end))fail('stale');
    if(prior?.complete&&+to<=+prior.end)fail('stale');
    const offset=resume?prior.offset:0,limit=10;
    const signatures=resume?prior.signatures:[];
    const start=mode==='incremental'?new Date(+from-300000):from;
    const base={...key,start:from,end:to,offset,lastPage:resume?prior.lastPage:-1,total:resume?prior.total:null,
      signatures,complete:false,updated:new Date(),version:(prior?.version??0)+1};
    const write=async(tx:Tx,state:typeof base&{gap:boolean;error:string|null})=>{
      if(!prior)await tx.salesCursor.create({data:{id:randomUUID(),...state}});
      else{
        const {start,end,offset,lastPage,total,signatures,complete,updated,version,gap,error}=state;
        const values={start,end,offset,lastPage,total,signatures,complete,updated,version,gap,error};
        if(!(await tx.salesCursor.updateMany({where:{id:prior.id,version:prior.version},data:values})).count)fail('stale');
      }
    };
    try{
      if(signal?.aborted)fail('cancelled');
      if(this.boundary)await this.db.$transaction(tx=>this.fence(tx));
      let notices:Notice[],paging,partial=false;
      if(mode==='missed'){
        const feed=await this.market.missed(topic,{limit,offset},signal);
        notices=feed.notices;paging=feed.paging;partial=feed.possibleGap;
      }else{
        const result=await this.market.search({limit,offset,window:{from:start.toISOString(),to:to.toISOString()}},signal);
        paging=result.paging;
        partial=result.results.some(o=>o.quality!=='valid');
        notices=result.results.map(o=>({topic,event:null,resource:o.id,sent:o.updated,received:null}));
      }
      const total=Number(paging?.total);
      const signature=digest(notices.map(x=>[x.event,x.resource]).sort());
      if(!paging||Number(paging.offset)!==offset||Number(paging.limit)!==limit||
        notices.length!==Math.min(limit,Math.max(0,total-offset))||offset>total||partial||
        signatures.includes(signature)||base.total!==null&&base.total!==total)fail('incomplete');
      const complete=offset+notices.length>=total;
      const gap=!!prior?.gap&&(mode==='missed'||!prior.error||prior.complete)||mode==='missed'&&missedGap(+from,+to,reference,prior?.end.getTime())||
        mode==='incremental'&&!!prior&&+start>+prior.end;
      await this.db.$transaction(async tx=>{
        await this.fence(tx);
        for(const n of notices)await this.save(tx,n);
        await this.hook?.('page');
        if(signal?.aborted)fail('cancelled');
        await write(tx,{...base,offset:complete?total:offset+limit-1,lastPage:offset,total,complete,
          signatures:[...signatures,signature],gap,error:null});
        await this.boundary?.(tx,'page');
      });
    }catch(e){
      if(category(e)!=='stale')await this.db.$transaction(async tx=>{
        await this.fence(tx);
        await write(tx,{...base,gap:true,error:category(e)});
      });
      throw e;
    }
    await this.hook?.('confirmed');
    return this.db.salesCursor.findUniqueOrThrow({where});
  }
  async diagnostics(actor:{userId:string;digest:string}){
    if(!actor||typeof actor.digest!=='string'||!/^[0-9a-f]{64}$/.test(actor.digest)||
      typeof actor.userId!=='string'||!uuid.test(actor.userId))fail('unauthorized');
    if(scopeOf(await this.market.salesContext(actor))!==this.scope)fail('stale');
    return salesSummary(this.db,this.scope);
  }
}

export async function salesSummary(db:Pick<Database,'salesNotice'|'salesOrder'|'salesCursor'|'salesShipment'>,scope:string){

    const pending={scope,status:{in:['PENDING','LEASED']}};

    const [groups,duplicates,orders,review,incomplete,oldest,cursors,logisticsReview]=await Promise.all([
      db.salesNotice.groupBy({by:['status','error'],where:{scope},_count:true}),
      db.salesNotice.aggregate({where:{scope},_sum:{duplicates:true}}),
      db.salesOrder.count({where:{scope}}),db.salesOrder.count({where:{scope,reconcile:true}}),
      db.salesOrder.count({where:{scope,quality:{not:'valid'}}}),
      db.salesNotice.findFirst({where:pending,orderBy:{received:'asc'},select:{received:true}}),
      db.salesCursor.findMany({where:{scope},select:{mode:true,topic:true,updated:true,complete:true,gap:true,error:true}}),
      db.salesShipment.count({where:{scope,reconcile:true}})]);
    return {groups,logisticsReview,duplicates:duplicates._sum.duplicates??0,orders,review,incomplete,cursors,
      oldestMs:oldest?Math.max(0,Date.now()-+oldest.received):null,automationAllowed:false};
  }
