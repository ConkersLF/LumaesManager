import {replyTenant} from './replies';
import {createHash,randomUUID} from 'node:crypto';
import type {Database} from '../inbox';
import type {Binding} from './client';
import {classifyCatalog} from './catalog-engine';
import {payment,contact,render,type Proof,type Piece} from './decision-engine';

type Tx=Pick<Database,'replySource'|'decisionRecord'|'decisionEvidence'|'decisionTemplate'|'catalogEvaluation'|'catalogRule'|
  'catalogProduct'|'salesOrder'|'marketConnection'|'$queryRaw'>;
type Context=Binding&{connectionId:string;generation:string};
type Saved={orders:{external:string;revision:string;pack:string|null;status:string}[];
  lines:{id:string;order:string;item:string;variation:string|null;sku:string|null;quantity:string;
    rule:string|null;version:number|null;classification:string}[]};
const flags={commercial:false,automationAllowed:false,source:'contract'};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
type RecordRow=Awaited<ReturnType<Database['decisionRecord']['findFirstOrThrow']>>;
export function view(r:RecordRow,now:Date){
  const stale=!!r.invalidated||r.expires<=now||r.state==='STALE';
  return {...flags,id:r.id,version:r.version,state:stale?'STALE':r.state,original:r.state,
    reason:r.reason,created:r.created,expires:r.expires,invalidated:r.invalidated,
    orders:r.orders,template:r.template,evidence:r.evidence,evaluation:r.evaluation,
    draft:stale?null:r.draft};
}

// Internal entry point only. Caller already holds the F11.1 transaction and scope lock.
export async function decisions(tx:Tx,context:Context,scope:string,actor:string,input:Record<string,unknown>,
  reject:(code:number)=>never){
  const {op,request}=input;
  const now=new Date();
  const ownerKey=hash([context.businessId,context.provider,context.environment,context.site,context.seller,'engraving']);
  if(Object.keys(input).some(k=>k!=='op'&&k!=='request'))return reject(400);
  if(op==='decisionReview'){
    if(request!==undefined)return reject(400);
    const rows=await tx.decisionRecord.findMany({where:{scope,state:{in:['BLOCKED','MANUAL_REVIEW']},
      invalidated:null,expires:{gt:now}},orderBy:{created:'desc'},take:50});
    return {...flags,records:rows.map(r=>view(r,now))};
  }
  if(typeof request!=='string'||!/^\w{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(request)||
     !/^[a-f0-9-]+$/.test(request))return reject(400);
  const evaluation=await tx.catalogEvaluation.findUnique({where:{scope_request:{scope,request}}});
  if(!evaluation)return reject(404);
  const orders=evaluation.orders;
  if(op==='decisionHistory'||op==='decisionCurrent'){
    const rows=await tx.decisionRecord.findMany({where:{scope,evaluation:evaluation.id},
      orderBy:[{created:'desc'},{version:'desc'}],take:op==='decisionCurrent'?1:50});
    return {...flags,records:rows.map(r=>view(r,now))};
  }
  if(op!=='decide'&&op!=='decisionPreview')return reject(400);
  await tx.$queryRaw`SELECT id FROM "MarketConnection" WHERE id=${context.connectionId}::uuid FOR SHARE`;
  const connection=await tx.marketConnection.findFirst({where:{id:context.connectionId,generation:context.generation,
    status:'CONNECTED',expiresAt:{gt:now},permissions:{has:'orders'},scopes:{has:'read'}},
    select:{permissions:true,expiresAt:true}});
  if(!connection)return reject(403);
  await tx.$queryRaw`SELECT id FROM "SalesOrder" WHERE scope=${scope}
    AND external IN (SELECT jsonb_array_elements_text(${JSON.stringify(orders)}::jsonb)) ORDER BY id FOR SHARE`;
  const rows=await tx.salesOrder.findMany({where:{scope,external:{in:orders}},orderBy:{external:'asc'},
    include:{lines:{where:{active:true},orderBy:{id:'asc'}}}});
  if(!rows.length||rows.length!==orders.length)return reject(404);
  const saved=evaluation.result as unknown as Saved;
  const pack=rows[0].pack;
  const response=pack?await tx.replySource.findFirst({where:{tenant:replyTenant(context),pack},select:{notice:true}}):null;
  const subject=pack?'pack:'+pack:'order:'+orders[0];
  const evidence=await tx.decisionEvidence.findFirst({where:{scope,subject},orderBy:{version:'desc'}});
  const delayed=evidence&&evidence.version>1&&await tx.decisionEvidence.findFirst({
    where:{scope,subject,version:{lt:evidence.version},observed:{gt:evidence.observed}},select:{id:true}});
  const proof=evidence?.proof as unknown as Proof|undefined;
  const conversation=evidence?.conversation??null;
  const products=await tx.catalogProduct.findMany({where:{scope}});
  const rules=await tx.catalogRule.findMany({where:{scope}});
  const template=await tx.decisionTemplate.findFirst({where:{scope,OR:[{active:true},{action:'deactivate'},{action:null}]},orderBy:{version:'desc'}});
  const pieces:Piece[]=[];
  const expected:{line:string;quantity:string;revision:string}[]=[];
  const facts=rows.map(o=>({external:o.external,revision:o.revision,status:o.status,pack:o.pack,
    paid:o.paid?.toFixed()??null,total:o.total?.toFixed()??null,currency:o.currency,
    payment:payment({...o,total:o.total?.toFixed()??null,paid:o.paid?.toFixed()??null}),
    paymentDigest:hash(o.payments),cancellationDigest:hash(o.cancellation)}));
  const lines=rows.flatMap(o=>o.lines.map(l=>({order:o.external,id:l.id,item:l.item,sku:l.sku,
    variation:l.variation,quantity:l.quantity.toFixed()})));
  const members=pack?(await tx.salesOrder.findMany({where:{scope,pack},select:{external:true},orderBy:{external:'asc'}}))
    .map(o=>o.external):orders;
  const prior=await tx.decisionRecord.findFirst({where:{ownerKey,subject},orderBy:{version:'desc'}});
  const related=await tx.decisionRecord.findFirst({where:{ownerKey,OR:[{subject},{orders:{hasSome:orders}},
    ...(conversation?[{conversation}]:[])],AND:[{OR:[{draft:{not:null}},{state:{in:['ALREADY_REQUESTED','ALREADY_PROVIDED','BLOCKED']}}]}]},
    orderBy:{created:'desc'}});
  const same=(a:string[],b:string[])=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
  function outcome(state:string,reason:string,draft:string|null=null){return {state,reason,draft}}
  function resolve(){
    if(facts.some(f=>f.payment==='CANCELLED'))return outcome('CANCELLED','cancelled');
    if(response)return outcome('MANUAL_REVIEW','incoming_review');
    if(rows.some(o=>!saved.orders.some(x=>x.external===o.external&&x.revision===o.revision&&
      x.pack===o.pack&&x.status===o.status)))return outcome('STALE','order_revision');
    if(rows.some(o=>o.pack!==pack)||(!pack&&orders.length!==1))return outcome('MANUAL_REVIEW','unrelated_orders');
    if(facts.some(f=>f.payment==='MANUAL_REVIEW'))return outcome('MANUAL_REVIEW','commercial_state');
    if(facts.some(f=>f.payment==='WAITING_PAYMENT'))return outcome('WAITING_PAYMENT','payment_pending');
    if(facts.some(f=>f.payment!=='settled'))return outcome('WAITING_DATA','payment_incomplete');
    if(rows.some(o=>!o.lines.length)||lines.length!==saved.lines.length)return outcome('WAITING_DATA','line_coverage');
    for(const line of lines){
      const old=saved.lines.find(l=>l.id===line.id);
      if(!old?.quantity)return outcome('WAITING_DATA','missing_quantity');
      const fresh=classifyCatalog(scope,line,products,rules,now);
      if(old.order!==line.order||old.item!==line.item||old.variation!==line.variation||old.sku!==line.sku||
        old.quantity!==line.quantity||fresh.rule!==old.rule||fresh.version!==old.version||
        fresh.classification!==old.classification)return outcome('STALE','catalog_revision');
      if(fresh.review)return outcome('MANUAL_REVIEW',fresh.reason);
      if(fresh.classification==='standard')continue;
      const rule=rules.find(r=>r.id===fresh.rule);
      const product=products.find(p=>p.id===rule?.product);
      if(!rule||!product||!rule.additional||rule.instructions||rule.template)
        return outcome('MANUAL_REVIEW','additional_or_instructions');
      expected.push({line:line.id,quantity:line.quantity,revision:rows.find(o=>o.external===line.order)!.revision});
      pieces.push({...line,name:product.name,design:rule.design});
    }
    if(!pieces.length)return outcome('NOT_REQUIRED','standard');
    if(!same(orders,members))return outcome('WAITING_DATA','partial_pack');
    if(delayed)return outcome('BLOCKED','late_response');
    if(!evidence||!proof)return outcome(pack?'WAITING_DATA':'WAITING_CONVERSATION','missing_evidence');
    if(proof.completePack!==true||pack!==evidence.pack||!same(orders,evidence.orders))return outcome('WAITING_DATA','package_proof');
    if(!conversation?.trim()||proof.verified!==true)return outcome('WAITING_CONVERSATION','unverified');
    if(!connection?.permissions.includes('messages'))return outcome('BLOCKED','permission');
    if(evidence.observed>now||+now-+evidence.observed>=300000)return outcome('WAITING_DATA','expired_evidence');
    if(related&&related.scope!==scope)return outcome('BLOCKED','generation_reconciliation');
    const status=contact(proof,+now,expected);
    if(status!=='clear')return outcome(status,'contact_'+status.toLowerCase());
    if(related&&(!related.draft||related.subject!==subject||related.conversation!==conversation))
      return outcome('MANUAL_REVIEW','previous_contact');
    if(!template?.active||template.variables.join(',')!=='productos')return outcome('MANUAL_REVIEW','template');
    const draft=render(template.body,pieces,Math.min(template.ceiling,proof.limit));
    return draft?outcome('DRAFT_READY','local_only',draft):outcome('MANUAL_REVIEW','template_or_limit');
  }
  let result=resolve();
  const snapshot={facts,lines:saved.lines,pieces,expected,pack,templateVersion:template?.version??null,
    proofVersion:evidence?.version??null,purpose:'engraving'};
  const fingerprint=hash([evaluation.id,evidence?.id,template?.id,snapshot,result]);
  const repeat=prior&&prior.scope===scope&&prior.fingerprint===fingerprint&&!prior.invalidated&&prior.expires>now;
  if(!repeat&&result.draft&&related?.draft)result=outcome('MANUAL_REVIEW','prepared_before');
  if(op==='decisionPreview')return {...flags,...result,preview:true,templateVersion:template?.version??null};
  if(repeat)return view(prior,now);
  await tx.decisionRecord.updateMany({where:{scope,invalidated:null,OR:[{subject},{orders:{hasSome:orders}},
    ...(conversation?[{conversation}]:[])]},data:{invalidated:now}});
  const expires=new Date(Math.min(+connection.expiresAt,+now+300000,
    ...(result.draft&&evidence&&proof?[+evidence.observed+300000,Date.parse(proof.purchased)+86400001]:[])));
  const record=await tx.decisionRecord.create({data:{id:randomUUID(),scope,actor,created:now,expires,
    connectionId:context.connectionId,ownerKey,subject,conversation,orders,items:[...new Set(lines.map(l=>l.item))],
    evaluation:evaluation.id,evidence:evidence?.id,template:template?.id,version:(prior?.version??0)+1,
    snapshot,fingerprint,automationAllowed:false,...result}});
  return view(record,now);
}
