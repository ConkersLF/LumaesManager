import {closeSync,constants,fstatSync,openSync,readFileSync} from 'node:fs';
import {createPrivateKey} from 'node:crypto';
import {request} from 'node:https';
import {createGunzip} from 'node:zlib';
import {Transform,Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';
import {requireTesting,localResources} from '@lumaes/config';
import type {Binding,Reply,Permission} from './client';

export type Capability=Permission|'oauth'|'renew'|'receive'|'dispatch'|'consume'|'sync'|'reconcile'|'send'|'write';
type Grant={mode:'disabled'|'simulation'|'monitoring'|'automation';binding:Binding;connectionId:string;generation:string;
  permissions:Permission[];allow:Capability[];approved:boolean;epoch:string};
const same=(a:Binding,b:Binding)=>a.businessId===b.businessId&&a.application===b.application&&a.seller===b.seller&&
  a.environment===b.environment&&a.provider===b.provider&&a.site===b.site&&a.kind===b.kind;
const permitted=new Set(['identity','orders','items','shipments','messages','feeds','oauth','renew','receive','dispatch','consume','sync','reconcile']);
const required:Partial<Record<Capability,Permission>>={oauth:'identity',renew:'identity',receive:'orders',dispatch:'orders',consume:'orders',sync:'orders',reconcile:'orders'};
export class Interlock {
  readonly #grant:Grant;
  #stop=new AbortController();
  constructor(grant:Grant,private readonly file:string){
    this.#grant=structuredClone(grant);
  }
  get signal():AbortSignal{return this.#stop.signal}
  get enabled(){return this.#grant.allow.filter(c=>this.allows(c))}
  get mode(){return this.#grant.mode}
  get stopped(){
    try{
      if(!/^[\da-f-]{36}$/.test(this.#grant.epoch)||readBounded(this.file,128,false).toString('utf8').trim()!==this.#grant.epoch)this.#stop.abort();
    }catch{this.#stop.abort()}
    return this.#stop.signal.aborted;
  }
  allows(cap:Capability,b=this.#grant.binding,row?:{id:string;generation:string}){
    requireTesting();
    const g=this.#grant,r=localResources();
    return !this.stopped&&g.approved===true&&['simulation','monitoring'].includes(g.mode)&&
      b.environment==='testing'&&b.kind==='contract'&&b.site==='MLM'&&b.provider==='mercadolibre'&&same(b,g.binding)&&
      process.env.ML_MODE==='disabled'&&r.simulation&&!r.remoteRead&&!r.remoteWrite&&
      (!row||row.id===g.connectionId&&row.generation===g.generation)&&
      (g.connectionId==='initial'?g.generation==='initial'&&['oauth','identity'].includes(cap):
        [g.connectionId,g.generation].every(x=>/^[0-9a-f-]{36}$/.test(x)))&&
      permitted.has(cap)&&g.allow.includes(cap)&&g.permissions.includes(required[cap]??cap as Permission);
  }
}
function readBounded(file:string,max:number,secret:boolean){
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const s=fstatSync(fd);
    if(!s.isFile()||s.nlink!==1||!s.size||s.size>max||(s.mode&(secret?0o077:0o022)))throw Error('secret');
    const data=readFileSync(fd);
    if(data.length!==s.size)throw Error('secret');
    return data;
  }finally{closeSync(fd)}
}
const roles={engraving:['content-v1','content-v2','integrity','alias','legacy'],market:['client','pkce','vault'],api:['database','redis','admin'],worker:['database','redis'],
  proxy:['tls-key'],renew:['client','vault','database','redis']} as const;
export function provision(dir:string,role:keyof typeof roles,name:string){
  requireTesting();
  if(!Object.hasOwn(roles,role)||!(roles[role] as readonly string[]).includes(name))throw Error('secret');
  const data=readBounded(join(dir,name),name==='tls-key'?16384:32,true);
  if(name==='tls-key'){
    createPrivateKey(data);
  }else if(data.length!==32||data.every(n=>n===data[0]))throw Error('secret');
  return data;
}
export function secrets(dir:string){
  const read=(file:string)=>provision(dir,'market',file);
  const [client,pkce,key]=['client','pkce','vault'].map(read);
  if(new Set([client,pkce,key].map(k=>k.toString('hex'))).size!==3)throw Error('secret');
  return {clientSecret:client.toString('base64url'),pkce,kid:'contract-v1',keys:new Map([['contract-v1',key]])};
}
type Wire={method:'GET'|'POST';url:string;headers:Record<string,string>;body?:string};
let active=0;
export const deniedEgress={count:0};
function denyEgress():never{
  deniedEgress.count++;
  throw new WireError('blocked');
}
// No caller can supply a destination, resolver, proxy or production credentials.
export function transportPolicy(kind:string,environment:string,mode:string){
  requireTesting();
  if(kind!=='contract'||environment!=='testing'||mode!=='disabled'||process.env.ML_MODE!=='disabled'||
    !localResources().simulation)return denyEgress();
  return {hostname:'127.0.0.1',servername:'provider.contract.test',minVersion:'TLSv1.2',rejectUnauthorized:true,agent:false} as const;
}
export class WireError extends Error{}
function counter(limit:number){
  let bytes=0;
  return new Transform({transform(chunk,_encoding,cb){
    bytes+=chunk.length;
    if(bytes>limit)cb(new WireError('oversize'));else cb(null,chunk);
  }});
}
// No DNS, proxy or external destination in the F10 composition.
export async function privateTLS(plan:Wire,ca:Buffer,port:number,signal:AbortSignal,max:number){
  requireTesting();
  const target=transportPolicy('contract',process.env.APP_ENV??'',process.env.ML_MODE??'');
  if(!URL.canParse(plan.url))denyEgress();
  const u=new URL(plan.url);
  if(plan.url!==u.href||new Set(u.searchParams.keys()).size!==u.searchParams.size||
     [...u.searchParams.keys()].some(k=>/token|secret|authorization/i.test(k)))denyEgress();
  const read=/^\/(users\/me|orders\/(search|\d+)|items\/MLM\d+|shipments\/\d+(\/orders)?|messages\/packs\/\d+\/sellers\/\d+|missed_feeds)$/;
  if(u.origin!=='https://api.mercadolibre.com'||u.username||u.password||u.hash||u.searchParams.has('access_token')||
    (plan.method==='GET'?!read.test(u.pathname):plan.method!=='POST'||u.pathname!=='/oauth/token'||u.search)||
    (u.pathname.startsWith('/messages/')&&u.searchParams.get('mark_as_read')!=='false')||
    !Number.isInteger(port)||port<1024||port>65535||!Number.isInteger(max)||max<1||max>2097152)denyEgress();
  if(active>=8)throw new WireError('quota');
  active++;
  try{
    return await new Promise<Reply>((resolve,reject)=>{
      const headers:Record<string,string>={accept:'application/json','accept-encoding':'gzip'};
      if(plan.method==='GET')headers.authorization=plan.headers.authorization;
      else headers['content-type']='application/x-www-form-urlencoded';
      const req=request({...target,port,ca,signal,method:plan.method,path:u.pathname+u.search,headers},res=>{
        clearTimeout(connect);
        const status=res.statusCode??0,encoding=res.headers['content-encoding']??'identity';
        if(status>=300&&status<400){res.destroy();return reject(new WireError('redirect'))}
        if(!['gzip','identity'].includes(encoding)){res.destroy();return reject(new WireError('invalid'))}
        const chunks:Buffer[]=[];
        const sink=new Writable({write(chunk,_e,cb){chunks.push(chunk);cb()}});
        const streams=encoding==='gzip'?[createGunzip(),counter(max)]:[];
        void pipeline([res,counter(max),...streams,sink],{signal}).then(()=>resolve({
          status,body:Buffer.concat(chunks).toString('utf8'),type:res.headers['content-type']??'',
          retryAfter:res.headers['retry-after']
        }),e=>reject(e instanceof WireError?e:new WireError('invalid')));
      });
      const connect=setTimeout(()=>req.destroy(new WireError('timeout')),700);
      req.once('socket',socket=>socket.once('secureConnect',()=>clearTimeout(connect)));
      req.once('close',()=>clearTimeout(connect));
      req.once('error',reject);
      req.setTimeout(1500,()=>req.destroy(new WireError('timeout')));
      if(plan.method==='POST'&&plan.body){
        const form=new URLSearchParams(plan.body);
        if(form.has('redirect_uri'))form.set('redirect_uri','https://api.lumaes.test:8443/auth/mercadolibre/callback');
        req.end(form.toString());
      }else req.end();
    });
  }finally{active--}
}

export function contentVersion(dir:string){
 requireTesting();
 const name=readBounded(join(dir,'active'),16,true).toString('utf8').trim();
 if(!/^content-v[12]$/.test(name))throw Error('secret');
 return name;
}