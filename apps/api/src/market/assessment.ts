import {witness} from './board-proof';
import {work,workOps,reviewBinding,resolutionMap} from './work';
import {randomUUID,createHash} from 'node:crypto';
import type {PiecePlan} from '@lumaes/contracts';
import type {Database} from '../inbox';
import {classifyCatalog,current} from './catalog-engine';
import {decrypt,type Ring} from './custody';
import {object,within,type Input} from './piece-plan';
import {ratios,requirements,state,totals,validateUnits} from './sufficiency';

type Tx=Pick<Database,'workEvent'|'pieceRequirement'|'pieceAssessment'|'catalogEvaluation'|'catalogProduct'|'catalogRule'|
 'salesOrder'|'pieceSource'|'pieceRevision'|'replySource'>;
type Source=(notice:string)=>Promise<{outcome:string;files?:{id:string;state:string}[]}>;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const flags={source:'contract',commercial:false,automationAllowed:false,approved:false,production:false};
export const operations=[...workOps,'pieceRequirements','assessmentPreview','assessmentSave','assessmentCurrent','assessmentHistory','assessmentUnits'];
export async function assess(tx:Tx,scope:string,tenant:string,actor:string,id:string,uncertain:boolean,
 input:Input,ring:Ring|undefined,source:Source,fail:(n:number)=>never){
 const {op,rule,expected,page=1,size=20,line,filter='all'}=input;
 function check(ok:unknown,n=400):asserts ok{if(!ok)fail(n)}
 function keys(...names:string[]){check(Object.keys(input).every(k=>['op','sale',...names].includes(k)))}
 const now=new Date();
 const order=await tx.salesOrder.findFirstOrThrow({where:{scope,id},include:{lines:{orderBy:{id:'asc'}}}});
 const products=await tx.catalogProduct.findMany({where:{scope}});
 const rules=await tx.catalogRule.findMany({where:{scope}});
 const live=current(rules,now);
 const lines=order.lines.map(l=>({l,c:classifyCatalog(scope,{...l,quantity:l.quantity.toFixed()},products,live,now)}));
 if(op==='pieceRequirements'){
  keys('rule','expected','alternatives','exclusions');
  const r=live.find(x=>x.id===rule);
  check(r&&lines.some(({l,c})=>l.active&&c.rule===r.id&&c.classification==='engraving'),409);
  const spec=requirements(input.alternatives,input.exclusions===undefined?[]:input.exclusions,r.design,r.additional);
  check(spec);
  const last=await tx.pieceRequirement.findFirst({where:{scope,rule:r.id},orderBy:{version:'desc'}});
  check(expected===(last?.version??0),409);
  const record=await tx.pieceRequirement.create({data:{id:randomUUID(),actor,scope,rule:r.id,created:now,version:expected+1,...spec}});
  return {...flags,id:record.id,rule:r.id,version:record.version};
 }
 const units=op==='assessmentUnits';
 const working=typeof op==='string'&&workOps.includes(op);
 if(!working)keys('page','size',...(units?['line','filter']:op==='assessmentSave'?['expected']:[]));
 check(within(page,1000000)&&within(size,50));
 check(typeof filter==='string'&&['all','complete','incomplete','files'].includes(filter));
 if(units)check(lines.some(x=>x.l.id===line),404);
 const skip=(page-1)*size,where={scope,sale:id};
 const versions=await tx.pieceRevision.findMany({where,distinct:['line'],orderBy:{version:'desc'}});
 const configs=await tx.pieceRequirement.findMany({where:{scope,rule:{in:live.map(r=>r.id)}},distinct:['rule'],orderBy:{version:'desc'}});
 const links=await tx.pieceSource.findMany({where:{revision:{in:versions.map(v=>v.id)}},orderBy:{notice:'asc'}});
 const evidence=order.pack?await tx.replySource.findMany({where:{scope,tenant,pack:order.pack},orderBy:{notice:'asc'},
  select:{notice:true,observed:true,state:true,reply:true,orders:true,duplicate:true}}):[];
 const events=await tx.workEvent.findMany({where,orderBy:{version:'asc'}});
 const binding=reviewBinding(versions);
 const reviews=resolutionMap(events,binding);
 const accessible=new Set<string>();
 for(const e of evidence){
  if(e.state!=='CORRELATED'||!e.orders.includes(order.external)||(!reviews.has(e.notice)&&!working))continue;
  try{if((await source(e.notice)).outcome==='OK')accessible.add(e.notice)}catch{ /* keep restricted */ }
 }
 const evaluations=await tx.catalogEvaluation.findMany({where:{scope,id:{in:versions.map(v=>v.evaluation)}}});
 const global:string[]=[];
 if(order.status==='cancelled')global.push('CANCELLED');
 else if(uncertain||order.status!=='paid'||!lines.some(x=>x.l.active))global.push('SALE_REVIEW');
 const all=new Set(global),counts=totals();
 let acquired:bigint|null=0n,detail:ReturnType<typeof validateUnits>|undefined;
 const summaries=[];
 for(const {l,c} of lines){
  const v=versions.find(x=>x.line===l.id);
  if(!l.active&&!v)continue;
  const q=c.quantity===null?null:Number(c.quantity);
  if(l.active)acquired=acquired===null||!c.quantity?null:acquired+BigInt(c.quantity);
  const eligible=l.active&&c.classification==='engraving'&&within(q,10000)?q:0;
  const issues=[...global];
  if(!within(q,10000))issues.push('INVALID_QUANTITY');
  if(c.review)issues.push(c.classification==='ambiguous'?'AMBIGUOUS':'UNKNOWN');
  const config=configs.find(x=>x.rule===c.rule),r=live.find(x=>x.id===c.rule);
  const spec=config&&r?requirements(config.alternatives,config.exclusions,r.design,r.additional):undefined;
  if(eligible&&!spec)issues.push('NO_REQUIREMENTS');
  let plan:PiecePlan|undefined;
  const files=new Map<string,string>();
  const notices=links.filter(x=>x.revision===v?.id).map(x=>x.notice);
  if(v){
   if(String(v.quantity)!==c.quantity)issues.push('QUANTITY_CHANGED');
   if(c.rule!==v.rule||c.version!==v.ruleVersion)issues.push('RULE_CHANGED');
   if(!l.active||v.item!==l.item||v.variation!==l.variation||v.revision!==order.revision||
    issues.includes('QUANTITY_CHANGED')||issues.includes('RULE_CHANGED'))issues.push('STALE');
   const ev=evaluations.find(x=>x.id===v.evaluation)?.result;
   if(!object(ev)||!Array.isArray(ev.orders)||!ev.orders.some(x=>object(x)&&x.external===order.external&&x.revision===order.revision)||
    !Array.isArray(ev.lines)||!ev.lines.some(x=>object(x)&&x.id===l.id&&x.rule===c.rule&&x.quantity===c.quantity))issues.push('CATALOG_STALE');
   if(eligible&&!issues.includes('STALE')){
    try{
     const aad=JSON.stringify([scope,id,l.id,v.id,v.version,v.revision,v.rule,v.quantity,v.assigned,v.actor,v.evaluation]);
     const plain=decrypt(ring,aad,v.sealed);
     if(!plain)issues.push('UNAVAILABLE');
     else{
      const data=JSON.parse(plain);
      if(hash([...data.notices].sort())!==hash(notices))issues.push('SOURCE_INVALID');
      plan=data.plan;
     }
    }catch{issues.push('DAMAGED')}
    for(const notice of notices){
     try{
      const s=await source(notice);
      if(s.outcome!=='OK')issues.push(s.outcome);
      for(const f of s.files??[])files.set(f.id,f.state);
     }catch{issues.push('SOURCE_INVALID')}
    }
   }
  }else if(eligible)issues.push('NO_PLAN','NO_EVALUATION');
  if(eligible)for(const e of evidence){
   const review=reviews.get(e.notice);
   if(review&&(!accessible.has(e.notice)||!['UNCHANGED','INCORPORATED'].includes(review.reason))){
    issues.push('SOURCE_REVIEW');continue;
   }
   if(review?.reason==='UNCHANGED')continue;
   if(e.state!=='CORRELATED')issues.push('SOURCE_REVIEW');
   else if(e.orders.includes(order.external)&&!notices.includes(e.notice)&&
    !evidence.some(a=>a.reply===e.reply&&notices.includes(a.notice)))issues.push('MESSAGE_REVIEW');
  }
  const selected=units&&l.id===line;
  const result=validateUnits(eligible,plan,spec,[...new Set(issues)],files,filter,skip,selected?size:0);
  // The immutable count remains available even when ordinal details cannot be opened.
  if(v&&eligible&&!plan&&!issues.includes('STALE')&&(issues.includes('DAMAGED')||issues.includes('UNAVAILABLE'))){
   result.counts.assigned=v.assigned;
   result.counts.unassigned=eligible-v.assigned;
  }
  if(selected)detail=result;
  for(const k of Object.keys(counts) as (keyof typeof counts)[])counts[k]+=result.counts[k];
  result.reasons.forEach(x=>all.add(x));
  summaries.push({line:l.id,item:l.item,variation:l.variation,active:l.active,quantity:c.quantity,classification:c.classification,
   rule:c.rule,ruleVersion:c.version,requirements:spec??null,requirementVersion:config?.version??null,
   evaluation:v?.evaluation??null,instructions:v?.id??null,version:v?.version??null,notices,
   state:state(result.reasons,eligible,result.counts.assigned),...result.counts,...ratios(result.counts),reasons:result.reasons});
 }
 const reasons=[...all];
 const unresolvedLines=summaries.filter(x=>x.active&&x.reasons.some(code=>['UNKNOWN','AMBIGUOUS','INVALID_QUANTITY'].includes(code))).length;
 const summary={unresolvedLines,sale:order.external,revision:order.revision,status:order.status,acquired:acquired?.toString()??null,
  ...counts,...ratios(counts),reasons,state:state(reasons,counts.eligible,counts.assigned)};
 const result={summary,lines:summaries,evidence:evidence.map(e=>({...e,observed:e.observed.toISOString()}))};
  const resolutions=[...reviews.values()].map(e=>e.id);
 const fingerprint=hash(resolutions.length?[1,scope,id,result,resolutions]:[1,scope,id,result]);
 if(units&&detail)return {...flags,fingerprint,page,size,total:detail.matches,rows:detail.rows};
 if(op==='assessmentHistory'){
  const records=await tx.pieceAssessment.findMany({where,skip,take:size,orderBy:[{created:'desc'},{id:'desc'}]});
  return {...flags,page,size,total:await tx.pieceAssessment.count({where}),rows:records.map(x=>({
   id:x.id,actor:x.actor,created:x.created,current:x.fingerprint===fingerprint,
   state:x.fingerprint===fingerprint?summary.state:'STALE',summary:object(x.result)?x.result.summary:null}))};
 }
 let saved=await tx.pieceAssessment.findUnique({where:{scope_sale_fingerprint:{...where,fingerprint}},select:{id:true,created:true}});
 if(working){
  const paid=order.status==='paid'&&Array.isArray(order.payments)&&order.payments.some(p=>
   object(p)&&object(p.status)&&p.status.raw==='approved')&&!!order.paid&&!!order.total&&order.paid.gte(order.total);
  return work(tx,scope,id,actor,input,result,fingerprint,saved?.id??null,events,binding,accessible,paid,fail);
 }
 if(op==='assessmentSave'){
  check(expected===fingerprint,409);
  if(!saved)saved=await tx.pieceAssessment.create({data:{...where,id:randomUUID(),actor,created:now,fingerprint,result:{...result,witness:witness(ring,fingerprint,resolutions)}},
   select:{id:true,created:true}});
 }
 const status=saved?summary.state:op==='assessmentCurrent'?
  (await tx.pieceAssessment.count({where})?'STALE':'UNASSESSED'):summary.state;
 return {...flags,summary,status,fingerprint,saved,page,size,total:summaries.length,rows:summaries.slice(skip,skip+size)};
}
