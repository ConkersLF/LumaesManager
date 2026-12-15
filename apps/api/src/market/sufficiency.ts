import type {PiecePlan} from '@lumaes/contracts';
import {composePiece} from './piece-plan';

export type Requirements={alternatives:string[][];exclusions:string[][]};
export function requirements(raw:unknown,excluded:unknown,design:string|null,additional:boolean):Requirements|undefined{
 const allowed=additional?['name','text','phrase','date','logo','design','file','notes']:
  ['notes',design,...(['logo','design'].includes(design??'')?['file']:[])];
 function valid(group:unknown):group is string[]{
  return Array.isArray(group)&&group.length>0&&group.length<=8&&new Set(group).size===group.length&&
   group.every(f=>typeof f==='string'&&allowed.includes(f));
 }
 if(!Array.isArray(raw)||!raw.length||raw.length>4||!raw.every(valid)||!Array.isArray(excluded)||
   excluded.length>12||!excluded.every(pair=>valid(pair)&&pair.length===2))return;
 return {alternatives:raw,exclusions:excluded};
}

export function state(reasons:string[],eligible:number,assigned:number){
 if(reasons.includes('CANCELLED'))return 'CANCELLED';
 if(reasons.includes('STALE'))return 'STALE';
 if(reasons.includes('CONFLICT'))return 'CONFLICT';
 if(reasons.some(x=>!x.startsWith('MISSING_')&&!['UNASSIGNED','NO_PLAN','NO_EVALUATION','FILE_PENDING'].includes(x)))return 'MANUAL_REVIEW';
 if(!eligible)return 'NOT_REQUIRED';
 if(assigned<eligible)return assigned?'PARTIAL_COVERAGE':'UNASSIGNED';
 if(reasons.includes('FILE_PENDING'))return 'FILE_PENDING';
 return reasons.length?'INCOMPLETE':'SUFFICIENT';
}
export function totals(){
 return {eligible:0,assigned:0,unassigned:0,complete:0,incomplete:0,conflicts:0,review:0,files:0};
}
export function ratios(t:ReturnType<typeof totals>){
 const percent=(n:number)=>t.eligible?Number((100*n/t.eligible).toFixed(4)):null;
 return {coverage:percent(t.assigned),sufficiency:percent(t.complete)};
}

export function validateUnits(quantity:number,plan:PiecePlan|undefined,config:Requirements|undefined,
 base:string[],files:Map<string,string>,filter:string,skip:number,take:number){
 const counts=totals(),reasons=new Set(base);
 const rows:{piece:number;complete:boolean;reasons:string[];origin:Record<string,string>;replaced:string[];reference?:string}[]=[];
 let matches=0;
 const unreadable=!plan&&(base.includes('UNAVAILABLE')||base.includes('DAMAGED'));
 const units=new Map(plan?.units?.map(u=>[u.piece,u])),groups=plan?.groups??[];
 let cursor=0;
 for(let piece=1;piece<=quantity;piece++){
  while(cursor<groups.length&&groups[cursor].to<piece)cursor++;
  const unit=units.get(piece),group=groups[cursor];
  const {fields,origin,replaced}=composePiece({common:plan?.common,groups:group?[group]:[],units:unit?[unit]:[]},piece);
  const issues=[...base],present=(k:string)=>Object.hasOwn(fields,k);
  const assigned=Object.keys(fields).length>0;
  if(!assigned&&!unreadable)issues.push('UNASSIGNED');
  if(config&&!unreadable){
   const missing=config.alternatives.map(set=>set.filter(k=>!present(k)));
   if(!missing.some(set=>!set.length))issues.push(...new Set(missing.flat().map(k=>'MISSING_'+k.toUpperCase())));
   if(config.exclusions.some(pair=>pair.every(present)))issues.push('CONFLICT');
  }
  if(fields.file)issues.push(files.get(fields.file)==='UNVERIFIED'?'FILE_PENDING':'FILE_BLOCKED');
  const complete=!issues.length;
  counts.eligible++;
  if(assigned)counts.assigned++;else counts.unassigned++;
  if(complete)counts.complete++;else counts.incomplete++;
  if(issues.includes('CONFLICT'))counts.conflicts++;
  if(fields.file)counts.files++;
  if(['MANUAL_REVIEW','STALE','CONFLICT','CANCELLED'].includes(state(issues,1,Number(assigned))))counts.review++;
  issues.forEach(x=>reasons.add(x));
  if(take&&(filter==='all'||(filter==='files'?!!fields.file:filter===(complete?'complete':'incomplete')))){
   if(matches++>=skip&&rows.length<take)rows.push({piece,complete,reasons:issues,origin,replaced,
    ...(fields.file&&files.has(fields.file)?{reference:fields.file}:{})});
  }
 }
 return {counts,reasons:[...reasons],rows,matches};
}
