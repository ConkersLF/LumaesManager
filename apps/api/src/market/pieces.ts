import {assess,operations} from './assessment';
import {randomUUID} from 'node:crypto';
import type {Database} from '../inbox';
import {classifyCatalog} from './catalog-engine';
import {composePiece,object,parsePlan,within,type Input} from './piece-plan';
import {decrypt,encrypt,mac,readMessage,type Ring} from './custody';

type Tx=Pick<Database,'workEvent'|'pieceAssessment'|'pieceRequirement'|'$queryRaw'|'salesOrder'|'catalogProduct'|'catalogRule'|'catalogEvaluation'|
 'pieceRevision'|'pieceAudit'|'pieceSource'|'replySource'|'buyerReply'>;
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const flags={source:'contract',commercial:false,automationAllowed:false,requiresReview:true};
export async function pieces(tx:Tx,scope:string,tenant:string,actor:string,input:Input,ring:Ring|undefined,
 fail:(n:number)=>never){
 const {op,sale,line,notice,version,piece,before,expected,evaluation,reason,notices=[],list,column,confirm}=input;
 function check(ok:unknown,n=400):asserts ok{if(!ok)fail(n)}
 function keys(...names:string[]){check(Object.keys(input).every(k=>['op','sale',...names].includes(k)))}
 check(typeof op==='string'&&typeof sale==='string'&&/^[1-9]\d{0,29}$/.test(sale));
 const event=op;
 await tx.$queryRaw`SELECT id FROM "SalesOrder" WHERE scope=${scope} AND external=${sale} FOR SHARE`;
 const order=await tx.salesOrder.findFirst({where:{scope,external:sale},include:{lines:true}});
 check(order,404);
 const parent=order;
 const uncertain=order.quality!=='valid'||order.reasons.some(x=>['ambiguous_line','conflict','no_version','missing_reference','payment'].includes(x));
 async function audit(target:string,outcome='OK'){
  await tx.pieceAudit.create({data:{id:randomUUID(),scope,actor,event,target,at:new Date(),outcome}});
  return {...flags,outcome};
 }
 async function source(id:string){
  const s=await tx.replySource.findFirst({where:{scope,tenant,notice:id,state:'CORRELATED',orders:{has:parent.external},conflict:null}});
  check(s?.reply&&s.pack===parent.pack,404);
  check(!await tx.replySource.findFirst({where:{tenant,reply:s.reply,conflict:{not:null}},select:{notice:true}}),409);
  const members=await tx.salesOrder.findMany({where:{scope,pack:s.pack},select:{external:true,status:true}});
  check(members.length===s.orders.length&&members.every(x=>s.orders.includes(x.external)&&x.status!=='cancelled'),409);
  const msg=await tx.buyerReply.findFirst({where:{tenant,id:s.reply,pack:s.pack}});
  check(msg,404);
  try{
   const data=readMessage(ring,msg);
   if(!data)return {outcome:'UNAVAILABLE'} as const;
   const files=data.attachments.map((a,i)=>({
    id:id+'/'+i,name:a.name,size:a.size,declared:a.type,verified:null,digest:null,
    state:a.size&&Number(a.size)>0&&Number(a.size)<=5242880&&a.name&&
     ((a.type==='image/png'&&a.name==='archivo.png')||(a.type==='image/jpeg'&&/^archivo\.jpe?g$/.test(a.name)))?
      'UNVERIFIED':'BLOCKED'
   }));
   return {outcome:'OK',reply:s.reply,observed:s.observed,origin:s.origin,text:data.text,files} as const;
  }catch{return {outcome:'DAMAGED'} as const}
 }
 if(operations.includes(op))return assess(tx,scope,tenant,actor,order.id,uncertain,input,ring,source,fail);
 if(op==='replyContent'||op==='replyFiles'){
  keys('notice');check(uuid(notice));
  const s=await source(notice),meta=await audit(notice,s.outcome);
  return s.outcome==='OK'?{...meta,reply:s.reply,observed:s.observed,origin:s.origin,
    ...(op==='replyContent'?{text:s.text}:{files:s.files})}:meta;
 }
 const now=new Date(),where={scope,sale:order.id};
 const products=await tx.catalogProduct.findMany({where:{scope}});
 const rules=await tx.catalogRule.findMany({where:{scope}});
 function classify(l:typeof parent.lines[number]){
  return classifyCatalog(scope,{...l,quantity:l.quantity.toFixed()},products,rules,now);
 }
 const summary=(v:{id:string;line:string;quantity:number;assigned:number;version:number;previous:number|null;
  revision:string;rule:string;ruleVersion:number;actor:string;created:Date;evaluation:string},superseded=false)=>{
  const l=parent.lines.find(x=>x.id===v.line);
  const stale=uncertain||!l?.active||parent.status!=='paid'||v.revision!==parent.revision||
    classify(l).rule!==v.rule||l.quantity.toFixed()!==String(v.quantity);
  return {...v,sealed:undefined,pending:v.quantity-v.assigned,stale,
   state:superseded?'SUPERSEDED':stale?'STALE':!v.assigned?'DRAFT':v.assigned<v.quantity?'PARTIAL':'RECORDED'};
 };
 if(op==='pieceList'){
  keys();
  const rows=await tx.pieceRevision.findMany({where,distinct:['line'],orderBy:{version:'desc'},omit:{sealed:true}});
  return {...await audit(order.id),rows:rows.map(v=>summary(v))};
 }
 check(uuid(line));
 const l=order.lines.find(x=>x.id===line);
 check(l,404);
 const filter={...where,line};
 const latest=await tx.pieceRevision.findFirst({where:filter,orderBy:{version:'desc'}});
 if(op==='pieceHistory'){
  keys('line','before');check(before===undefined||within(before,2147483647));
  const rows=await tx.pieceRevision.findMany({where:{...filter,version:{lt:before}},take:20,orderBy:{version:'desc'},omit:{sealed:true}});
  return {...await audit(line),rows:rows.map(v=>summary(v,v.id!==latest?.id))};
 }
 const aad=(v:{id:string;version:number;revision:string;rule:string;quantity:number;assigned:number;actor:string;evaluation:string})=>
  JSON.stringify([scope,parent.id,l.id,v.id,v.version,v.revision,v.rule,v.quantity,v.assigned,v.actor,v.evaluation]);
 if(op==='pieceRead'){
  keys('line','version','piece');check(version===undefined||within(version,2147483647));
  const row=version?await tx.pieceRevision.findFirst({where:{...filter,version}}):latest;
  check(row,404);check(piece===undefined||within(piece,row.quantity));
  let content;
  try{
   const plain=decrypt(ring,aad(row),row.sealed);
   if(!plain)return audit(row.id,'UNAVAILABLE');
   content=JSON.parse(plain);
  }catch{return audit(row.id,'DAMAGED')}
  return {...await audit(row.id),...summary(row,row.id!==latest?.id),...content,
   effective:piece?composePiece(content.plan,piece):undefined};
 }
 check(op==='pieceSave'||op==='piecePreview');
 keys('line','expected','evaluation','plan','reason','notices','list','column',...(op==='pieceSave'?['confirm']:[]));
 check(uuid(evaluation)&&(expected===0||within(expected,2147483646))&&typeof reason==='string'&&reason.trim()&&reason.length<=200);
 check(Array.isArray(notices)&&notices.length<=10&&notices.every(uuid)&&new Set(notices).size===notices.length);
 check(!uncertain&&expected===(latest?.version??0)&&order.status==='paid'&&l.active,409);
 const quantity=Number(l.quantity.toFixed()),live=classify(l);
 check(within(quantity,10000)&&live.classification==='engraving'&&live.rule&&live.version,409);
 const rule=rules.find(x=>x.id===live.rule);
 const ev=await tx.catalogEvaluation.findFirst({where:{scope,request:evaluation,orders:{has:sale}}});
 const result=ev?.result;
 check(rule&&ev&&object(result)&&Array.isArray(result.orders)&&Array.isArray(result.lines)&&
  result.orders.some(x=>object(x)&&x.external===sale&&x.revision===order.revision&&x.status===order.status)&&
  result.lines.some(x=>object(x)&&x.order===sale&&x.id===line&&x.rule===live.rule&&x.version===live.version&&
    x.item===l.item&&x.variation===l.variation&&x.quantity===String(quantity)&&x.classification==='engraving'),409);
 check(ring&&ring.keys.has(ring.active),503);
 const files=new Set<string>();
 for(const id of notices){
  const s=await source(id);
  if(s.outcome!=='OK')return audit(id,s.outcome);
  for(const f of s.files)if(f.state==='UNVERIFIED')files.add(f.id);
 }
 const {plan,assigned,duplicates}=parsePlan(input.plan,quantity,rule.design,rule.additional,files,list,column,fail);
 const content={plan,reason,notices};
 if(list!==undefined){
  const token=mac(ring.integrity,JSON.stringify([scope,actor,sale,line,evaluation,expected,content]));
  if(op==='piecePreview')return {...await audit(line),plan,duplicates,assigned,pending:quantity-assigned,confirm:token};
  check(confirm===token,409);
 }else check(op==='pieceSave'&&confirm===undefined);
 const row={...filter,id:randomUUID(),actor,created:now,version:expected+1,previous:expected||null,
  revision:order.revision,quantity,item:l.item,variation:l.variation,evaluation:ev.id,rule:live.rule,ruleVersion:live.version,assigned};
 await tx.pieceRevision.create({data:{...row,sealed:encrypt(ring,aad(row),JSON.stringify(content))}});
 if(notices.length)await tx.pieceSource.createMany({data:notices.map(notice=>({revision:row.id,notice}))});
 return {...await audit(row.id),...summary(row)};
}
