import {createHash,randomUUID} from 'node:crypto';
import type {Database} from '../inbox';
import {within,type Input} from './piece-plan';

export const workOps=['workReleases','releaseUnits','workApply','workStatus','workHistory','workMessages','workUnits'];
type Tx=Pick<Database,'workEvent'>;
type Entry=Awaited<ReturnType<Tx['workEvent']['findMany']>>[number];
type Line={line:string;eligible:number;instructions:string|null;requirementVersion:number|null;notices:string[]};
type Review={notice:string;reply:string|null;state:string;orders:string[]};
type Snapshot={lines:Line[];summary:{reasons:string[];sale:string;state:string;status:string;revision:string;eligible:number};evidence:Review[]};
type Range=[number,number];
type Details={line?:string;ranges?:Range[];notice?:string;lines?:Line[];binding?:string;restart?:boolean};
type Unit={state:string;attempt:number;incidents:number};
const flags={commercial:false,automationAllowed:false,source:'contract',synthetic:true};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
const transitions:Record<string,[string[],string]>={
 PREPARE:[['PENDING'],'PREPARED'],START:[['PREPARED'],'IN_PROGRESS'],ENGRAVE:[['IN_PROGRESS'],'ENGRAVED'],
 VERIFY:[['ENGRAVED'],'QUALITY_APPROVED'],FAIL:[['ENGRAVED'],'INCIDENT'],
 INCIDENT:[['PENDING','PREPARED','IN_PROGRESS','ENGRAVED'],'INCIDENT'],REPLACE:[['INCIDENT'],'PENDING']
};
const problems=['WRONG_TEXT','DAMAGED','INCOMPLETE','LAYOUT','DESIGN','DEFECT','PREPARATION','LOST','DATE','QUANTITY','AMBIGUOUS'];
const resolutions=['UNCHANGED','INCORPORATED','PARTIAL','CORRECTION','AMBIGUOUS','INTERVENTION'];
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function reviewBinding(lines:{line:string;id:string}[]){
 return digest(lines.map(x=>[x.line,x.id]).sort());
}
export function resolutionMap(events:Entry[],binding:string){
 const reviews=new Map<string,Entry>();
 for(const e of events){
  const d=e.details as Details;
  if(e.action==='REVIEW'&&d.binding===binding&&d.notice)reviews.set(d.notice,e);
 }
 return reviews;
}
function apply(units:Unit[],ranges:Range[],action:string,fail:(n:number)=>never){
 const [from,to]=transitions[action];
 for(const [start,end] of ranges)for(let n=start;n<=end;n++){
  const u=units[n-1];
  if(!u||!from.includes(u.state))fail(409);
  u.state=to;
  if(to==='INCIDENT')u.incidents++;
  if(action==='REPLACE')u.attempt++;
 }
}
// Replay only the current release. Earlier releases retain their own ordinal space.
function project(events:Entry[],fail:(n:number)=>never){
 const last=(actions:string[])=>[...events].reverse().find(e=>actions.includes(e.action));
 const decision=last(['APPROVE','REJECT','CORRECT']);
 const release=last(['RELEASE']);
 const control=last(['SUSPEND','RELEASE','FINISH']);
 const lines=(release?.details as Details|undefined)?.lines??[];
 const units=new Map(lines.map(l=>[l.line,Array.from({length:l.eligible},():Unit=>({state:'PENDING',attempt:1,incidents:0}))]));
 if(release)for(const e of events){
  if(e.version<=release.version||!Object.hasOwn(transitions,e.action))continue;
  const d=e.details as Details;
  apply(units.get(d.line!)!,d.ranges!,e.action,fail);
 }
 return {decision,release,control,lines,units};
}
export function workProjection(events:Entry[],fail:(n:number)=>never,summary:{status:string;state:string;eligible:number},assessment:string|null,fingerprint:string,paid:boolean){
 const {decision,release,control,lines,units}=project(events,fail);
 const version=events.at(-1)?.version??0;
 const cancelled=summary.status==='cancelled';
 const valid=!!assessment&&summary.state==='SUFFICIENT'&&paid&&summary.eligible>0;
 const approved=valid&&decision?.action==='APPROVE'&&decision.fingerprint===fingerprint&&decision.assessment===assessment;
 const released=approved&&!!release&&release.version>decision!.version&&release.fingerprint===fingerprint&&control?.action!=='SUSPEND';
 const finished=released&&control?.action==='FINISH';
 const approval=cancelled?'CANCELLED':!decision?'PENDING_APPROVAL':decision.fingerprint!==fingerprint?'STALE':
  decision.action==='APPROVE'?(approved?'APPROVED':'STALE'):decision.action==='REJECT'?'REJECTED':'CORRECTION_REQUIRED';
 const stage=cancelled?'CANCELLED':!release?'UNRELEASED':!released?'SUSPENDED':finished?'COMPLETED':'RELEASED';
 const states:Record<string,number>={PENDING:0,PREPARED:0,IN_PROGRESS:0,ENGRAVED:0,QUALITY_APPROVED:0,INCIDENT:0,SUSPENDED:0,CANCELLED:0};
 let attempts=0,incidents=0,total=0;
 const effective=(u:Unit)=>cancelled?'CANCELLED':released?u.state:'SUSPENDED';
 for(const group of units.values())for(const u of group){
  total++;attempts+=u.attempt;incidents+=u.incidents;states[effective(u)]++;
 }
 return {valid,decision,release,control,lines,units,version,cancelled,approved,released,finished,approval,stage,states,attempts,incidents,total,effective} as const;
}
export async function work(tx:Tx,scope:string,sale:string,actor:string,input:Input,snapshot:Snapshot,
 fingerprint:string,assessment:string|null,events:Entry[],binding:string,accessible:Set<string>,paid:boolean,fail:(n:number)=>never){
 const {op,action,reason,line,ranges,count,expected,request,page=1,size=20,notice,human,restart,fields}=input;
 function check(ok:unknown,n=400):asserts ok{if(!ok)fail(n)}
 function keys(...extra:string[]){check(Object.keys(input).every(k=>['op','sale',...extra].includes(k)))}
 const summary=snapshot.summary;
 const {valid,decision,release,control,lines,units,version,cancelled,approved,released,finished,approval,stage,states,attempts,incidents,total,effective}=workProjection(events,fail,summary,assessment,fingerprint,paid);
 const authorized=snapshot.lines.filter(x=>x.eligible).map(({line,eligible,instructions,requirementVersion,notices})=>
  ({line,eligible,instructions,requirementVersion,notices}));
 const meta={...flags,version,fingerprint,assessment,approval,decision:decision?.id??null,release:release?.id??null,stage};
 if(op!=='workApply'){
  keys('page','size',...(op==='releaseUnits'?['release','line','from','to']:op==='workUnits'?['line']:op==='workHistory'?['action']:[]));
  check(within(page,1000000)&&within(size,50));
  const skip=(page-1)*size,end=skip+size;
  function slice<T>(rows:T[],total?:number){return {...meta,page,size,total:total??rows.length,rows:total===undefined?rows.slice(skip,end):rows}}
  if(op==='workReleases'||op==='releaseUnits'){
   const journal=events.filter(e=>e.action==='RELEASE');
   function info(e:Entry){
    const next=journal.find(x=>x.version>e.version);
    const span=events.filter(x=>x.version>e.version&&(!next||x.version<next.version));
    const current=e.id===release?.id&&released;
    const d=e.details as Details&{approval:string;revision:string};
    return {id:e.id,version:e.version,created:e.created,approval:d.approval,assessment:e.assessment,revision:d.revision,
     lines:d.lines,latest:e.id===release?.id,current,stops:span.filter(x=>['SUSPEND','REJECT','CORRECT'].includes(x.action)).map(x=>x.reason),
     reasons:next?['SUPERSEDED']:current?[]:[stage,...snapshot.summary.reasons]};
   }
   if(op==='workReleases')return slice([...journal].reverse().slice(skip,end).map(info),journal.length);
   check(uuid(input.release)&&uuid(line));
   const chosen=journal.find(x=>x.id===input.release);
   check(chosen,404);
   const selected=info(chosen);
   const span=events.filter(e=>e.id===chosen.id||(e.version>chosen.version&&(e.details as {release?:string}).release===chosen.id));
   const group=(selected.latest?units:project(span,fail).units).get(line);
   check(group,404);
   const {from=1,to=group.length}=input;
   check(within(from,group.length)&&within(to,group.length)&&from<=to);
   const physical:Record<string,number>={};
   for(let i=from-1;i<to;i++)physical[group[i].state]=(physical[group[i].state]??0)+1;
   const rows=group.slice(from-1+skip,Math.min(to,from-1+end)).map((u,i)=>{
    const piece=from+skip+i;
    const last=[...span].reverse().find(e=>{
     const d=e.details as Details;
     return d.line===line&&d.ranges?.some(([a,b])=>a<=piece&&piece<=b);
    })??chosen;
    return {...u,piece,effective:selected.current?u.state:cancelled?'CANCELLED':'SUSPENDED',
     last:last.action,lastAt:last.created,verified:u.state==='QUALITY_APPROVED'};
   });
   return {...meta,readOnly:true,selected,physical,from,to,page,size,total:to-from+1,rows};
  }

  if(op==='workHistory'){
   check(action===undefined||typeof action==='string');
   return slice(events.filter(e=>!action||e.action===action).reverse().map(({id,actor,action,reason,version,created,details,assessment,fingerprint})=>
    ({id,actor,action,reason,version,created,details,assessment,fingerprint})));
  }
  if(op==='workMessages'){
   const current=resolutionMap(events,binding);
   return slice(snapshot.evidence.map(e=>({notice:e.notice,state:e.state,accessible:accessible.has(e.notice),
    resolution:current.get(e.notice)?.reason??null,version:current.get(e.notice)?.version??null})));
  }
  if(op==='workUnits'){
   check(uuid(line));const group=units.get(line);check(group,404);
   return {...meta,page,size,total:group.length,rows:group.slice(skip,end).map((u,i)=>({
    piece:skip+i+1,...u,effective:effective(u)}))};
  }
  return {...slice(lines),summary,approved:approved?summary.eligible:0,released:released?total:0,
   states,attempts,additionalAttempts:attempts-total,incidents,completed:finished,canWork:released&&!finished};
 }
 check(uuid(request)&&typeof action==='string'&&typeof reason==='string');
 const signature=digest(Object.entries(input).sort(([a],[b])=>a.localeCompare(b)));
 const prior=await tx.workEvent.findFirst({where:{scope,request}});
 const receipt=(e:Entry,replay:boolean)=>({...flags,id:e.id,version:e.version,action:e.action,replay});
 if(prior){check(prior.sale===sale&&prior.actor===actor&&prior.digest===signature,409);return receipt(prior,true)}
 check(input.fingerprint===fingerprint&&expected===version,409);
 const batch=Object.hasOwn(transitions,action),reject=action==='REJECT'||action==='CORRECT';
 keys('request','action','reason','expected','fingerprint',...(batch||reject?['line','ranges','count']:[]),
  ...(reject?['fields']:action==='REVIEW'?['notice']:action==='APPROVE'?['human','restart']:[]));
 const details:Record<string,unknown>={revision:summary.revision};
 if(batch||reject&&(line!==undefined||ranges!==undefined||count!==undefined)){
  check(uuid(line)&&Array.isArray(ranges)&&ranges.length&&ranges.length<=200);
  const limit=(batch?lines:authorized).find(x=>x.line===line)?.eligible;
  check(limit,409);
  let end=0,n=0;
  for(const pair of ranges){
   check(Array.isArray(pair)&&pair.length===2);
   const [a,b]=pair;
   check(within(a,limit)&&within(b,limit)&&a>end&&b>=a);n+=b-a+1;end=b;
  }
  check(n===count);
  Object.assign(details,{line,ranges,count});
 }
 if(action==='REVIEW'){
  check(uuid(notice)&&resolutions.includes(reason));
  const e=snapshot.evidence.find(x=>x.notice===notice);
  check(e&&accessible.has(notice)&&e.orders.includes(summary.sale),409);
  if(reason==='INCORPORATED')check(authorized.some(x=>x.notices.includes(notice)),409);
  Object.assign(details,{notice,reply:e.reply,binding,lines:authorized});
 }else if(reject){
  check(problems.includes(reason)&&Array.isArray(fields)&&fields.length>0&&fields.length<=8&&
   fields.every(k=>['name','text','phrase','date','logo','design','file','notes'].includes(k)));
  Object.assign(details,{fields,lines:authorized});
 }else if(action==='APPROVE'){
  check(human===true&&reason==='CHECKED'&&(restart===undefined||restart===true));
  check(valid&&!finished&&(!approved||control?.action==='SUSPEND'&&control.version>decision!.version),409);
  if(decision&&['CORRECT','REJECT'].includes(decision.action)){
   const old=(decision.details as Details).lines??[];
   const target=(decision.details as Details).line;
   check(authorized.some(x=>(!target||x.line===target)&&!old.some(y=>x.line===y.line&&x.instructions===y.instructions)),409);
  }
  if(release)check(restart===true,409);
  Object.assign(details,{lines:authorized,human,restart:!!restart,priorRelease:release?.id??null});
 }else if(action==='RELEASE'){
  check(reason==='CHECKED'&&approved&&(!release||release.version<decision!.version),409);
  Object.assign(details,{approval:decision!.id,lines:authorized});
 }else if(action==='SUSPEND'){
  check(problems.includes(reason)&&released&&!finished,409);
  details.release=release!.id;
 }else{
  check(released&&!finished,409);
  details.release=release!.id;
  if(action==='FINISH')check(reason==='CHECKED'&&total===summary.eligible&&states.QUALITY_APPROVED===total,409);
  else{
   check(batch&&uuid(line));
   check(['INCIDENT','FAIL'].includes(action)?problems.includes(reason):reason==='CHECKED');
   const group=units.get(line)!;
   const before:{from:number;to:number;state:string;attempt:number}[]=[];
   for(const [start,end] of ranges as Range[])for(let ordinal=start;ordinal<=end;ordinal++){
    const u=group[ordinal-1],prior=before.at(-1);
    if(prior&&prior.to===ordinal-1&&prior.state===u.state&&prior.attempt===u.attempt)prior.to=ordinal;
    else before.push({from:ordinal,to:ordinal,state:u.state,attempt:u.attempt});
   }
   details.before=before;
   details.instructions=lines.find(x=>x.line===line)!.instructions;
   apply(group,ranges as Range[],action,fail);
  }
 }
 const event=await tx.workEvent.create({data:{scope,sale,actor,request,action,reason,assessment,fingerprint,
  id:randomUUID(),version:version+1,digest:signature,created:new Date(),details:JSON.parse(JSON.stringify(details))}});
 return receipt(event,false);
}
