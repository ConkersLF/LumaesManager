import type {Market} from './connection';
import type {Database} from '../inbox';
import {orderRevision,scopeOf} from './sales';
import {readPages,type Proof} from './decision-engine';
import {fingerprint} from './private-channel';

export type Context=Awaited<ReturnType<Market['salesContext']>>;
export type WindowPolicy={start:number;age:number;ttl:number;grant:'fixture_engraving'};
export type Attestation={scope:string;seller:string;pack:string;members:string[];conversation:string;recipient:string;
  complete:boolean;history:boolean;allowed:boolean;available:number;limit:number;uncertain:boolean;observed:number;
  verified:boolean;messages:Proof['messages'];coverage?:Proof['coverage']};
export type Source=(pack:string)=>Promise<Attestation>;

// The private manifest is independent of the visible F08 page. Never accept it from HTTP clients.
export async function verifyEvidence(db:Database,market:Market,c:Context,policy:WindowPolicy,source:Source,pack:string){
  const scope=scopeOf(c);
  const rows=await db.salesOrder.findMany({where:{scope,pack},orderBy:{external:'asc'}});
  const a=structuredClone(await source(pack));
  const now=Date.now(),orders=rows.map(o=>o.external);
  if(!rows.length||rows.length>50||a.scope!==scope||a.seller!==c.seller||a.pack!==pack||
    !a.complete||!a.verified||!a.history||!Number.isSafeInteger(a.observed)||a.observed>now||now-a.observed>=policy.ttl||
    !Number.isSafeInteger(a.limit)||a.limit<1||a.limit>350||
    ![a.conversation,a.recipient].every(x=>/^fixture-[a-z0-9-]{1,72}$/.test(x))||
    fingerprint([...a.members].sort())!==fingerprint(orders))throw Error('incomplete');
  let first=now;
  for(const row of rows){
    const live=await market.order(row.external);
    const purchased=Date.parse(live.created??'');
    if(live.pack!==pack||!Number.isFinite(purchased)||purchased<policy.start||purchased>now||
       now-purchased>policy.age||orderRevision(live)!==row.revision)throw Error('stale');
    first=Math.min(first,purchased);
  }
  const page=await readPages(market,pack);
  if(!page.paged||page.messages.length!==a.messages.length||!page.messages.length)throw Error('coverage');
  const messages=page.messages.map(m=>{
    const v=a.messages.find(x=>x.id===m.id);
    if(!m.created||!v||v.outbound!==m.outbound||v.created!==m.created||typeof v.verified!=='boolean'||
      !['requested','provided','unclear','unrelated'].includes(v.meaning))throw Error('metadata');
    return {...m,created:m.created,meaning:v.meaning,verified:v.verified};
  });
  const coverage=a.coverage?.map(({line,quantity,revision})=>({line,quantity,revision}))??[];
  const proof:Proof={source:'controlled',completePack:true,verified:true,historyComplete:true,
    allowed:a.allowed===true&&Number.isSafeInteger(a.available)&&a.available>0,limit:a.limit,
    purchased:new Date(first).toISOString(),uncertain:a.uncertain!==false,coverage,messages};
  return {proof,orders,subject:'pack:'+pack,pack,conversation:a.conversation,recipient:a.recipient,
    observed:new Date(a.observed),routeHash:fingerprint([a.recipient,a.conversation,a.available,proof,orders,rows.map(r=>r.revision)])};
}
