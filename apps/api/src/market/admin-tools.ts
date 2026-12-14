import {randomUUID} from 'node:crypto';
import type {Database} from '../inbox';
import {view} from './decision';
import {render,validBody,type Piece} from './decision-engine';
import {classifyCatalog,type Product,type Revision} from './catalog-engine';
import {sendReport} from './send-report';
type Tx=Pick<Database,'decisionTemplate'|'sendIntent'|'decisionRecord'|'catalogEvaluation'|'salesOrder'|'sendAudit'>;
type Input=Record<string,unknown>;
const flags={commercial:false,automationAllowed:false,source:'contract'};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const digits=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{0,29}$/.test(v);
const label=(v:unknown):v is string=>typeof v==='string'&&/^[\p{L}\d .,_-]{1,100}$/u.test(v)&&!!v.trim();
export function paging(i:Input,fail:(code:number)=>never){
  const {page=1,size=20}=i;
  if(typeof page!=='number'||typeof size!=='number'||!Number.isInteger(page)||!Number.isInteger(size)||
    page<1||page>1000000||size<1||size>50)return fail(400);
  return {page,size,skip:(page-1)*size};
}
export async function administration(tx:Tx,scope:string,actor:string,i:Input,now:Date,
  keys:(...k:string[])=>void,fail:(code:number)=>never,products:(Product&{name:string})[],
  rules:(Revision&{design:string|null;instructions:string|null})[]){
  const {op,id,sale}=i;
  const {page,size,skip}=paging(i,fail);
  if(op==='orderPersonalization'){
    keys('sale','page','size');
    if(!digits(sale))return fail(400);
    const order=await tx.salesOrder.findFirst({where:{scope,external:sale},select:{pack:true}});
    if(!order)return fail(404);
    const where={scope,orders:{has:sale}};
    const total=await tx.catalogEvaluation.count({where});
    const rows=await tx.catalogEvaluation.findMany({where,skip,take:size,orderBy:[{created:'desc'},{id:'desc'}]});
    const requests=[];
    for(const row of rows){
      const records=await tx.decisionRecord.findMany({where:{scope,evaluation:row.id},orderBy:{version:'desc'}});
      const intents=await tx.sendIntent.findMany({where:{scope,request:row.request},select:{id:true,decision:true}});
      const sends=[];
      for(const intent of intents)sends.push({decision:intent.decision,...await sendReport(tx,scope,intent.id)});
      requests.push({request:row.request,evaluation:row.result,records:records.map(r=>view(r,now)),sends});
    }
    return {...flags,sale,pack:order.pack,page,size,total,requests};
  }
  if(op==='decisionReview'){
    keys('page','size','reason');
    const {reason}=i;
    if(reason!==undefined&&(typeof reason!=='string'||!/^\w{1,80}$/.test(reason)))return fail(400);
    const where={scope,state:{in:['BLOCKED','MANUAL_REVIEW']},invalidated:null,expires:{gt:now},reason};
    const total=await tx.decisionRecord.count({where});
    const records=await tx.decisionRecord.findMany({where,skip,take:size,orderBy:[{created:'desc'},{id:'desc'}]});
    return {...flags,page,size,total,records:records.map(r=>view(r,now))};
  }
  if(op==='sendPage'){
    keys('page','size','state','sale','request','id','from','to','reason');
    const {state,request,from,to,reason}=i;
    const date=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
    if((state!==undefined&&(typeof state!=='string'||!['PREPARED','QUEUED','RESERVED','VALIDATING','SENDING','ACCEPTED','CONFIRMED','REJECTED','UNCERTAIN','BLOCKED','CANCELLED','STALE','MANUAL_REVIEW'].includes(state)))||
      (sale!==undefined&&!digits(sale))||(request!==undefined&&!uuid(request))||(id!==undefined&&!uuid(id))||
      (from!==undefined&&!date(from))||(to!==undefined&&!date(to))||(from&&to&&from>to)||
      (reason!==undefined&&(typeof reason!=='string'||!/^\w{1,80}$/.test(reason))))return fail(400);
    const where={scope,state,id,request,orders:sale?{has:sale}:undefined,
      created:{gte:from?new Date(from):undefined,lt:to?new Date(to):undefined},
      ...(reason?{OR:[{error:reason},{decision:{in:(await tx.decisionRecord.findMany({where:{scope,reason},select:{id:true}})).map(d=>d.id)}}]}:{})};
    const rows=await tx.sendIntent.findMany({where,skip,take:size,orderBy:[{created:'desc'},{id:'desc'}],
      select:{id:true,orders:true,request:true,state:true,attempts:true,created:true,updated:true,error:true,duplicates:true}});
    const groups=await tx.sendIntent.groupBy({where,by:['state'],_count:true,_sum:{duplicates:true},_min:{created:true}});
    const pending=groups.filter(g=>['PREPARED','QUEUED','RESERVED','VALIDATING','SENDING'].includes(g.state));
    const last=await tx.sendIntent.findFirst({where,orderBy:[{updated:'desc'},{id:'desc'}],select:{id:true,state:true,updated:true}});
    const latest=await tx.sendIntent.findFirst({where:{...where,error:{not:null}},orderBy:{updated:'desc'},select:{error:true,updated:true}});
    return {...flags,page,size,rows,groups:groups.map(g=>({state:g.state,count:g._count})),last,latest,
      total:groups.reduce((n,g)=>n+g._count,0),duplicates:groups.reduce((n,g)=>n+(g._sum.duplicates??0),0),
      pending:pending.reduce((n,g)=>n+g._count,0),oldestMs:pending.length?Math.max(0,...pending.map(g=>+now-Number(g._min.created))):null,
      consumer:'unknown',interlock:'unknown'};
  }
  const all=await tx.decisionTemplate.findMany({where:{scope},orderBy:{version:'desc'}});
  const head=all[0]?.version??0;
  const selected=all.find(t=>t.active||t.action==='deactivate'||!t.action);
  const current=selected?.active?selected.id:null;
  const rows=all.map(t=>({id:t.id,series:t.series??t.id,name:t.name,version:t.version,created:t.created,
    purpose:t.purpose,actor:t.actor,reason:t.reason,action:t.action,active:t.id===current,body:t.body,
    variables:t.variables,required:['productos'],ceiling:t.ceiling}));
  const row=rows.find(t=>t.id===id);
  if(op==='templateList'){
    keys('page','size');
    const seen=new Set<string>();
    const unique=rows.filter(t=>!seen.has(t.series)&&seen.add(t.series));
    return {...flags,head,current,page,size,total:unique.length,rows:unique.slice(skip,skip+size)};
  }
  if(op!=='templateCreate'&&!uuid(id))return fail(400);
  if(op!=='templateCreate'&&!row)return fail(404);
  if(op==='templateDetail'&&row){
    keys('id');
    return {...flags,head,current,row,history:rows.filter(t=>t.series===row.series)};
  }
  if(op==='templatePreview'&&row){
    keys('id','lines');
    if(!Array.isArray(i.lines)||!i.lines.length||i.lines.length>20)return fail(400);
    const pieces:Piece[]=[],warnings:string[]=[],instructions:string[]=[];
    for(const line of i.lines){
      if(!line||typeof line!=='object'||Object.keys(line).some(k=>!['product','quantity'].includes(k))||
        !uuid(line.product)||!digits(line.quantity))return fail(400);
      const p=products.find(p=>p.id===line.product);
      if(!p)return fail(404);
      const result=classifyCatalog(scope,{...p,variation:p.variation||null,quantity:line.quantity},products,rules,now);
      const rule=rules.find(r=>r.id===result.rule);
      if(result.classification!=='engraving'||!rule){warnings.push(result.classification);continue}
      if(rule.instructions)instructions.push(rule.instructions);
      pieces.push({item:p.item,variation:p.variation||null,quantity:line.quantity,design:rule.design,name:p.name});
    }
    const text=pieces.length?render(row.body,pieces,row.ceiling):null;
    return {...flags,text,length:text?Array.from(text).length:null,limit:row.ceiling,variables:row.variables,
      instructions,warnings,errors:!pieces.length?['no_engraving']:!text?['invalid_or_too_long']:[]};
  }
  const edit=op==='templateCreate'||op==='templateRevise';
  if(!edit&&op!=='templateActivate'&&op!=='templateDeactivate')return fail(400);
  keys('expected','reason',...(op==='templateCreate'?[]:['id']),...(edit?['name','body','ceiling']:[]));
  if(!label(i.reason)||typeof i.expected!=='number'||!Number.isSafeInteger(i.expected))return fail(400);
  if(i.expected!==head||(row&&rows.find(t=>t.series===row.series)?.id!==id)||
    (op==='templateActivate'&&row?.active)||(op==='templateDeactivate'&&!row?.active))return fail(409);
  const {body,name,ceiling}=edit?i:row!;
  if(!label(name)||typeof body!=='string'||!validBody(body)||typeof ceiling!=='number'||
    !Number.isInteger(ceiling)||ceiling<1||ceiling>350||Array.from(body).length>ceiling)return fail(400);
  const next=randomUUID(),action=String(op).slice(8).toLowerCase();
  const affected=await tx.decisionRecord.count({where:{scope,invalidated:null,draft:{not:null},expires:{gt:now}}});
  await tx.decisionTemplate.create({data:{id:next,scope,actor,series:row?.series??next,version:head+1,
    purpose:'engraving',name,body,ceiling,created:now,variables:['productos'],active:op==='templateActivate',
    action:row?.active&&edit?'deactivate':action,reason:i.reason}});
  return {...flags,id:next,head:head+1,affected};
}
