import {Interlock,privateTLS,WireError,type Capability} from './network';
import {randomUUID} from 'node:crypto';
import {setTimeout as pause} from 'node:timers/promises';
import {localResources, requireTesting} from '@lumaes/config';

export type Fault='blocked'|'invalid'|'incomplete'|'identity'|'permissions'|'missing'|'expired'|'unauthorized'|
  'quota'|'unavailable'|'timeout'|'cancelled'|'redirect'|'oversize'|'uncertain'|'crypto'|'revoked'|'stale'|'grant';
export class Failure extends Error {
  constructor(readonly category:Fault){super(category)}
}
export function fail(category:Fault):never{throw new Failure(category)}
export function guard(){
  requireTesting();
  const env=localResources();
  if(!env.simulation||env.remoteRead||env.remoteWrite||process.env.ML_MODE!=='disabled')fail('blocked');
}
export function id(x:unknown){
  return typeof x==='string'&&/^[1-9][0-9]{0,29}$/.test(x)?x:fail('invalid');
}
export function listing(x:unknown){
  return typeof x==='string'&&/^MLM[1-9][0-9]{0,23}$/.test(x)?x:fail('invalid');
}
export type Permission='identity'|'orders'|'items'|'shipments'|'messages'|'feeds';
export type Binding={businessId:string;application:string;seller:string;site:'MLM';environment:'testing';kind:'contract';provider:'mercadolibre'};
export function check(b:Binding){
  guard();
  if(!/^[a-f0-9-]{36}$/.test(b.businessId)||b.site!=='MLM'||b.provider!=='mercadolibre'||b.kind!=='contract'||b.environment!=='testing')fail('blocked');
  id(b.application);id(b.seller);
}
export type Topic='orders_v2'|'messages'|'payments'|'shipments'|'items';
export type Page={limit:number;offset:number;window?:{from:string;to:string}};
export type Query={op:'identity'}|{op:'order'|'item'|'shipment'|'shipmentOrders';id:string}|
  {op:'search';page:Page}|{op:'conversation';pack:string;page:Page}|{op:'missed';topic:Topic;page:Page};
type TokenRequest={op:'exchange';code:string;verifier:string}|{op:'renew';refresh:string};
type Operation=Query|TokenRequest;
const api='https://api.mercadolibre.com';
export const redirect='https://api.lumaes.store/auth/mercadolibre/callback';
const topics=new Set(['orders_v2','messages','payments','shipments','items']);
function pagination(p:Page){
  if(!p||!Number.isSafeInteger(p.limit)||p.limit<1||p.limit>10||!Number.isSafeInteger(p.offset)||p.offset<0||p.offset>10000)fail('invalid');
  return {limit:String(p.limit),offset:String(p.offset)};
}
type Plan={url:string;method:'GET'|'POST';headers:Record<string,string>;body?:string;redirect:'error'};
function build(b:Binding,q:Operation,credential:string):Plan{
  if(!/^[A-Za-z0-9._~+/-]{1,4096}={0,2}$/.test(credential))fail('invalid');
  const headers:Record<string,string>={accept:'application/json'};
  let path:string;
  let params:Record<string,string>={};
  switch(q.op){
    case 'identity':path='/users/me';break;
    case 'order':path='/orders/'+id(q.id);break;
    case 'search':path='/orders/search';params={seller:b.seller,...pagination(q.page)};
      if(q.page.window){
        const {from,to}=q.page.window;
        if(![from,to].every(x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x)||from>=to)fail('invalid');
        Object.assign(params,{'order.date_created.from':from,'order.date_created.to':to,sort:'date_asc'});
      }
      break;
    case 'item':path='/items/'+listing(q.id);params={include_attributes:'all'};break;
    case 'shipment':path='/shipments/'+id(q.id);headers['x-format-new']='true';break;
    case 'shipmentOrders':path='/shipments/'+id(q.id)+'/orders';headers['X-New-Domain']='true';break;
    case 'conversation':
      path='/messages/packs/'+id(q.pack)+'/sellers/'+b.seller;
      params={tag:'post_sale',mark_as_read:'false',...pagination(q.page)};break;
    case 'missed':
      if(!topics.has(q.topic))fail('invalid');
      path='/missed_feeds';params={app_id:b.application,topic:q.topic,...pagination(q.page)};
      if(q.topic==='items')params.site_id=b.site;
      break;
    case 'exchange':case 'renew':{
      const form=new URLSearchParams({client_id:b.application,client_secret:credential});
      if(q.op==='exchange'){
        if(!/^[\w.-]{1,2048}$/.test(q.code)||!/^[\w.~-]{43,128}$/.test(q.verifier))fail('invalid');
        form.set('grant_type','authorization_code');form.set('code',q.code);
        form.set('redirect_uri',redirect);form.set('code_verifier',q.verifier);
      }else{
        if(!q.refresh)fail('invalid');
        form.set('grant_type','refresh_token');form.set('refresh_token',q.refresh);
      }
      headers['content-type']='application/x-www-form-urlencoded';
      return {url:api+'/oauth/token',method:'POST',headers,body:form.toString(),redirect:'error'};
    }
    default:return fail('blocked');
  }
  headers.authorization='Bearer '+credential;
  const url=new URL(path,api);url.search=new URLSearchParams(params).toString();
  return {url:url.href,method:'GET',headers,redirect:'error'};
}

// Node 24 exposes the original numeric lexeme even when the intermediate Number rounded it.
export function decode(raw:string):unknown{
  try{
    return JSON.parse(raw,(_key:string,v:unknown,ctx?:{source?:string})=>
      typeof v==='number'?(ctx?.source??fail('invalid')):v);
  }catch{return fail('invalid')}
}
export type Reply={status:number;body:string;delay?:number;retryAfter?:string;type?:string};
type Metric={op:string;correlation:string;attempt:number;status:number;ms:number};
export type Observation=Omit<Plan,'body'|'headers'>&{bearer:boolean;headers:Record<string,string>;fields:string[]};
export interface Transport { send(plan:Plan,signal:AbortSignal):Promise<Reply> }
const transports=new WeakSet<Transport>();
const approved=new WeakSet<Plan>();
const capability:Record<Operation['op'],Capability>={identity:'identity',exchange:'oauth',renew:'renew',order:'orders',search:'orders',
  item:'items',shipment:'shipments',shipmentOrders:'shipments',conversation:'messages',missed:'feeds'};
export class Controlled implements Transport {
  readonly seen:Observation[]=[];
  readonly metrics:Metric[]=[];
  readonly #replies:Reply[];
  readonly #tls?:{gate:Interlock;ca:Buffer;port:number};
  constructor(replies:Reply[],tls?:{gate:Interlock;ca:Buffer;port:number}){
    if(tls){
      if(!(tls.gate instanceof Interlock)||replies.length)fail('blocked');
      this.#tls={...tls};
    }
    guard();
    if(new.target!==Controlled)fail('blocked');
    this.#replies=replies;
    transports.add(this);
  }
  get policy(){return this.#tls?.gate}
  authorize(cap:Capability,b:Binding,row?:{id:string;generation:string}){
    guard();
    if(this.#tls&&!this.#tls.gate.allows(cap,b,row))fail('blocked');
  }
  async send(plan:Plan,signal:AbortSignal,max=1048576){
    guard();
    if(!approved.delete(plan))fail('blocked');
    const u=new URL(plan.url);
    if(u.origin!==api||u.username||u.password||u.hash||plan.redirect!=='error'||
      (plan.method==='POST'?u.pathname!=='/oauth/token':plan.method!=='GET')||u.searchParams.has('access_token'))fail('blocked');
    if(this.#tls){
      const {gate,ca,port}=this.#tls;
      const timer=setInterval(()=>{void gate.stopped},50);
      try{return await privateTLS(plan,ca,port,AbortSignal.any([signal,gate.signal]),max)}
      catch(e){
        if(gate.stopped)fail('blocked');
        if(e instanceof WireError)fail(e.message as Fault);
        fail('unavailable');
      }finally{clearInterval(timer)}
    }
    const {authorization,...headers}=plan.headers;
    this.seen.push({method:plan.method,url:plan.url,headers,redirect:'error',bearer:!!authorization?.startsWith('Bearer '),
      fields:[...new URLSearchParams(plan.body).keys()]});
    const r=this.#replies.shift()??fail('unavailable');
    if(r.delay)await pause(r.delay,undefined,{signal});
    return r;
  }
}
Object.freeze(Controlled.prototype);
export function select(t:Controlled){
  guard();
  if(!transports.has(t)||t.send!==Controlled.prototype.send)fail('blocked');
  return t;
}
function retryAfter(value?:string){
  if(!value)return 0;
  if(/^\d+$/.test(value))return Number(value)*1000;
  return Math.max(0,(Date.parse(value)||0)-Date.now());
}
export async function request(b:Binding,q:Operation,credential:string,transport:Controlled,
  options:{timeout?:number;maxBytes?:number;signal?:AbortSignal}={}):Promise<unknown>{
  check(b);
  const t=select(transport),plan=build(b,q,credential);
  const {timeout=2500,maxBytes=1048576,signal}=options;
  if(!Number.isInteger(timeout)||timeout<1||timeout>10000||!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>2097152)fail('invalid');
  const timer=AbortSignal.timeout(timeout);
  const abort=signal?AbortSignal.any([timer,signal]):timer;
  const correlation=randomUUID(),start=Date.now();
  for(let attempt=1;attempt<=3;attempt++){
    let status=0;
    try{
      if(abort.aborted)fail(signal?.aborted?'cancelled':'timeout');
      check(b);
      t.authorize(capability[q.op],b);
      approved.add(plan);
      const r=await select(t).send(plan,abort,maxBytes);
      t.authorize(capability[q.op],b);
      status=r.status;
      if(Buffer.byteLength(r.body)>maxBytes)fail('oversize');
      if(status>=300&&status<400)fail('redirect');
      if(status===429||status>=500){
        const wait=Math.max(retryAfter(r.retryAfter),25*2**(attempt-1)+Math.random()*25);
        if(attempt<3&&plan.method==='GET'&&Date.now()-start+wait<timeout){
          await pause(wait,undefined,{signal:abort});continue;
        }
        fail(status===429?'quota':'unavailable');
      }
      if(status===400&&plan.method==='POST'){
        const reason=(decode(r.body) as {error?:string})?.error;
        if(reason==='invalid_grant')fail('grant');
        if(reason==='invalid_client')fail('unauthorized');
      }
      if(status===401)fail('unauthorized');
      if(status===403)fail('permissions');
      if(status===404)fail('missing');
      if(status!==200||!/^application\/json(?:;|$)/i.test(r.type??'application/json'))fail('invalid');
      return decode(r.body);
    }catch(e){
      if(abort.aborted)fail(signal?.aborted?'cancelled':'timeout');
      if(e instanceof Failure)throw e;
      fail('unavailable');
    }finally{if(t.metrics.length>=512)t.metrics.shift();t.metrics.push({op:q.op,correlation,attempt,status,ms:Date.now()-start})}
  }
  return fail('unavailable');
}
