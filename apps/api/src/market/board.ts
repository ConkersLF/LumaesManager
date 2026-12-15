import type {AssessmentLine,AssessmentSummary,BoardAmounts,BoardFilters,BoardResponse,BoardRow,BoardState,BoardTotals,UnitState} from '@lumaes/contracts';
import type {Database} from '../inbox';
import {classifyCatalog,current} from './catalog-engine';
import {object,within,type Input} from './piece-plan';
import type {Ring} from './custody';
import {witness} from './board-proof';
import {workProjection,resolutionMap,reviewBinding} from './work';

type Tx=Pick<Database,'$queryRaw'|'catalogProduct'|'catalogRule'|'pieceRequirement'|'salesOrder'|'pieceRevision'|
 'pieceAssessment'|'workEvent'|'replySource'>;
const categories:BoardState[]=['UNKNOWN','WAITING','PARTIAL','INCOMPLETE','REVIEW','READY','APPROVED','RELEASED',
 'PREPARING','ENGRAVING','QUALITY','INCIDENT','SUSPENDED','COMPLETED','CANCELLED','STANDARD'];
const groups=<T>(rows:T[],key:(r:T)=>string)=>{
 const map=new Map<string,T[]>();
 for(const row of rows){const k=key(row),items=map.get(k)??[];items.push(row);map.set(k,items)}
 return map;
};
function primary(row:Omit<BoardRow,'category'>):BoardState{
 const s=row.effective;
 if(row.status==='cancelled')return 'CANCELLED';
 if(row.stage==='SUSPENDED')return 'SUSPENDED';
 if(s.INCIDENT)return 'INCIDENT';
 if(row.stage==='COMPLETED')return 'COMPLETED';
 if(s.IN_PROGRESS)return 'ENGRAVING';
 if(s.ENGRAVED||row.stage==='RELEASED'&&s.QUALITY_APPROVED===row.released)return 'QUALITY';
 if(s.PREPARED||s.QUALITY_APPROVED)return 'PREPARING';
 if(row.stage==='RELEASED')return 'RELEASED';
 if(row.approval==='APPROVED')return 'APPROVED';
 if(row.eligible===null||row.pendingMessage||row.approval!=='PENDING_APPROVAL'||row.status!=='paid'||
  ['STALE','MANUAL_REVIEW','CONFLICT','FILE_PENDING'].includes(row.assessment))return 'REVIEW';
 if(row.eligible===0)return 'STANDARD';
 if(row.reasons.includes('SALE_REVIEW')||row.reasons.includes('STALE')||!row.paid||row.assigned&&row.reasons.includes('NO_REQUIREMENTS'))return 'REVIEW';
 if(!row.assigned)return 'WAITING';
 if(row.assigned<row.eligible)return 'PARTIAL';
 if(row.assessment==='SUFFICIENT')return 'READY';
 return row.complete===null?'UNKNOWN':'INCOMPLETE';
}
function aggregate(rows:BoardRow[]):BoardTotals{
 const totals:BoardTotals={eligible:0,assigned:0,complete:0,released:0,verified:0,pending:0,incidents:0,
  categories:Object.fromEntries(categories.map(c=>[c,0])) as Record<BoardState,number>,
  inProduction:0,withIncident:0,withPendingMessage:0,approvedOrders:0,releasedOrders:0,reviewOrders:0,incompleteOrders:0};
 for(const row of rows){
  totals.categories[row.category]++;
  if(row.inProduction)totals.inProduction++;
  if(row.incidents)totals.withIncident++;
  if(row.pendingMessage)totals.withPendingMessage++;
  if(row.approval==='APPROVED')totals.approvedOrders++;
  if(row.released)totals.releasedOrders++;
  if(row.pendingMessage||row.category==='REVIEW'||row.category==='SUSPENDED')totals.reviewOrders++;
  if(row.complete!==null&&row.eligible!==null&&row.complete<row.eligible)totals.incompleteOrders++;
  for(const key of ['eligible','assigned','complete','pending'] as const){
   const n=row[key],prior=totals[key];totals[key]=n===null||prior===null?null:n+prior;
  }
  totals.verified+=row.verified;totals.released+=row.released;totals.incidents+=row.incidents;
 }
 return totals;
}
export async function board(tx:Tx,scope:string,tenant:string,input:Input,ring:Ring|undefined,fail:(n:number)=>never,
 measure?:(ms:number)=>void):Promise<BoardResponse>{
 function check(ok:unknown):asserts ok{if(!ok)fail(400)}
 const {filters={},sort='desc',page=1,size=20}=input;
 check(Object.keys(input).every(k=>['op','filters','sort','page','size'].includes(k))&&object(filters)&&
  within(page,1000000)&&within(size,50)&&(sort==='asc'||sort==='desc'));
 for(const [key,v] of Object.entries(filters)){
  if(key==='incident'||key==='pendingMessage'){check(typeof v==='boolean');continue}
  check(typeof v==='string');
  switch(key){
   case 'sale':check(/^[1-9]\d{0,29}$/.test(v));break;
   case 'sku':check(/^[\p{L}\d ._/-]{1,100}$/u.test(v));break;
   case 'item':check(/^MLM[1-9]\d{0,29}$/.test(v));break;
   case 'status':check(/^[a-z_]{1,40}$/.test(v));break;
   case 'category':check(categories.some(x=>x===v));break;
   case 'approval':check(['PENDING_APPROVAL','APPROVED','REJECTED','CORRECTION_REQUIRED','STALE','CANCELLED'].includes(v));break;
   case 'production':check(['PENDING','PREPARED','IN_PROGRESS','ENGRAVED','QUALITY_APPROVED','INCIDENT','SUSPENDED','CANCELLED'].includes(v));break;
   case 'from':case 'to':check(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v);break;
   default:fail(400);
  }
 }
 const f=filters as BoardFilters;
 check(!f.from||!f.to||f.from<f.to);
 // Lock candidate parents in the same order as catalog evaluation, before reading their lines.
 const ids=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "SalesOrder" WHERE scope=${scope}
  AND (${f.sale??null}::text IS NULL OR external=${f.sale??null})
  AND (${f.status??null}::text IS NULL OR status=${f.status??null})
  AND (${f.from??null}::timestamptz IS NULL OR observed>=${f.from??null}::timestamptz)
  AND (${f.to??null}::timestamptz IS NULL OR observed<${f.to??null}::timestamptz)
  ORDER BY id FOR SHARE`;
 const selected=ids.map(x=>x.id);
 const orders=await tx.salesOrder.findMany({where:{scope,id:{in:selected}},orderBy:[{observed:sort},{id:sort}],
  select:{id:true,external:true,observed:true,revision:true,status:true,pack:true,paid:true,total:true,payments:true,
   quality:true,reasons:true,lines:{where:{active:true},orderBy:{id:'asc'},select:{id:true,item:true,sku:true,variation:true,quantity:true}}}});
 const now=new Date();
 const products=await tx.catalogProduct.findMany({where:{scope}});
 const labels=new Map(products.map(p=>[p.item+'/'+p.variation,p.name]));
 const rules=current(await tx.catalogRule.findMany({where:{scope}}),now);
 const requirements=new Map((await tx.pieceRequirement.findMany({where:{scope},orderBy:{version:'asc'},
  select:{rule:true,version:true}})).map(x=>[x.rule,x.version]));
 const where={scope,sale:{in:selected}};
 const versions=groups(await tx.pieceRevision.findMany({where,distinct:['line'],orderBy:{version:'desc'},
  select:{id:true,line:true,sale:true,version:true,rule:true,quantity:true,revision:true,assigned:true}}),x=>x.sale);
 const events=groups(await tx.workEvent.findMany({where,orderBy:{version:'asc'}}),x=>x.sale);
 const evidence=groups(await tx.replySource.findMany({where:{scope,tenant,pack:{in:orders.flatMap(o=>o.pack?[o.pack]:[])}},orderBy:{notice:'asc'},
  select:{notice:true,observed:true,state:true,reply:true,orders:true,duplicate:true,pack:true,conflict:true}}),x=>x.pack);
 const assessments=new Map((await tx.pieceAssessment.findMany({where,distinct:['sale'],orderBy:[{created:'desc'},{id:'desc'}],
  select:{id:true,sale:true,fingerprint:true,result:true}})).map(x=>[x.sale,x]));
 const rows:BoardRow[]=[];
 for(const o of orders){
  if((f.item||f.sku)&&!o.lines.some(l=>(!f.item||l.item===f.item)&&(!f.sku||l.sku===f.sku)))continue;
  const revisions=versions.get(o.id)??[],journal=events.get(o.id)??[],messages=o.pack?evidence.get(o.pack)??[]:[];
  const byLine=new Map(revisions.map(v=>[v.line,v]));
  const saved=assessments.get(o.id);
  const data=saved?.result as unknown as {summary:AssessmentSummary;lines:AssessmentLine[];evidence:{notice:string;observed:string;state:string;orders:string[];reply:string|null;duplicate:boolean}[];witness?:string}|undefined;
  const reviews=resolutionMap(journal,reviewBinding(revisions));
  const issues=new Set<string>();
  let eligible=0,assigned=0,unknown=!o.lines.length;
  let matches=!!saved&&!!data?.witness&&data.witness===witness(ring,saved.fingerprint,[...reviews.values()].map(e=>e.id))&&
   data.summary.revision===o.revision&&data.summary.status===o.status&&data.lines.filter(x=>x.active).length===o.lines.length&&
   data.evidence.length===messages.length&&data.evidence.every((e,i)=>e.notice===messages[i].notice&&
    e.state===messages[i].state&&!messages[i].conflict&&e.reply===messages[i].reply&&e.duplicate===messages[i].duplicate&&
    JSON.stringify(e.orders)===JSON.stringify(messages[i].orders)&&e.observed===messages[i].observed.toISOString());
  const lines=o.lines.map(l=>{
   const quantity=l.quantity.toFixed(),c=classifyCatalog(scope,{...l,quantity},products,rules,now);
   const v=byLine.get(l.id),prior=data?.lines.find(x=>x.line===l.id);
   if(!prior||prior.instructions!==(v?.id??null)||prior.rule!==c.rule||prior.classification!==c.classification||
    prior.quantity!==quantity||prior.requirementVersion!==(requirements.get(c.rule??'')??null))matches=false;
   if(c.review||!within(Number(quantity),10000)){unknown=true;issues.add(c.review?c.classification.toUpperCase():'INVALID_QUANTITY')}
   else if(c.classification==='engraving'){
    eligible+=Number(quantity);
    if(!requirements.has(c.rule!))issues.add('NO_REQUIREMENTS');
    if(v&&v.rule===c.rule&&v.revision===o.revision&&v.quantity===Number(quantity))assigned+=v.assigned;
    else if(v)issues.add('STALE');
   }
   return {line:l.id,item:l.item,product:labels.get(l.item+'/'+(l.variation??''))??null,variation:l.variation,sku:l.sku,quantity:c.quantity,classification:c.classification,version:v?.version??null,rule:c.rule};
  });
  if(o.quality!=='valid'||o.reasons.some(x=>['ambiguous_line','conflict','no_version','missing_reference','payment'].includes(x))){
   matches=false;issues.add('SALE_REVIEW');
  }
  const summary=matches?data?.summary:undefined;
  if(saved&&!summary)issues.add('STALE');
  summary?.reasons.forEach(x=>issues.add(x));
  const pendingMessage=summary?summary.reasons.some(x=>['MESSAGE_REVIEW','SOURCE_REVIEW','SOURCE_INVALID'].includes(x)):
   messages.some(m=>m.state!=='CORRELATED'||m.orders.includes(o.external));
  const paid=o.status==='paid'&&Array.isArray(o.payments)&&o.payments.some(p=>object(p)&&object(p.status)&&p.status.raw==='approved')&&
   !!o.paid&&!!o.total&&o.paid.gte(o.total);
  const assessment=summary?.state??(saved?'STALE':'UNASSESSED');
  const projection=workProjection(journal,fail,{status:o.status,state:assessment,eligible},matches?saved!.id:null,matches?saved!.fingerprint:'',paid);
  const {approval,stage,states,units}=projection;
  const physical:Partial<Record<UnitState,number>>={};
  for(const group of units.values())for(const u of group){
   const k=u.state as UnitState;physical[k]=(physical[k]??0)+1;
  }
  const verified=states.QUALITY_APPROVED;
  const counts:BoardAmounts={eligible:unknown?null:eligible,assigned:unknown?null:assigned,
   complete:unknown?null:summary?.complete??(assigned?null:0),released:projection.released?projection.total:0,
   verified,pending:unknown?null:eligible-verified,incidents:physical.INCIDENT??0};
  const row:Omit<BoardRow,'category'>={...counts,sale:o.external,status:o.status,paid,observed:o.observed.toISOString(),lines,
   assessment,approval,stage,messages:messages.length,pendingMessage,reasons:[...issues],physical,effective:states,
   inProduction:!!(states.PREPARED||states.IN_PROGRESS||states.ENGRAVED),coverage:eligible&&!unknown?Number((100*assigned/eligible).toFixed(4)):null,
   sufficiency:unknown?null:summary?.sufficiency??(eligible&&!assigned?0:null)};
  const category=primary(row);
  if(f.category&&category!==f.category||f.approval&&approval!==f.approval||f.production&&!states[f.production]||
   f.incident!==undefined&&f.incident!==!!counts.incidents||f.pendingMessage!==undefined&&f.pendingMessage!==pendingMessage)continue;
  rows.push({...row,category});
 }
 const start=performance.now(),indicators=aggregate(rows);
 measure?.(performance.now()-start);
 return {commercial:false,automationAllowed:false,source:'contract',filters:f,sort,page,size,total:rows.length,
  rows:rows.slice((page-1)*size,page*size),indicators};
}
