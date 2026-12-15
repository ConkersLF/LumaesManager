import type {Capability} from './network';
import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import type {Redis} from 'ioredis';
import {readConfig} from '@lumaes/config';
import {ownerRole} from '@lumaes/database/dist/admin';
import type {Database} from '../inbox';
import {challenge} from '../oauth';
import {check,fail,Failure,guard,redirect,request,select,type Binding,Controlled,type Permission,type Query,type Page,type Topic} from './client';
import {object,me,order,orders,item,shipment,relations,conversation,missed} from './schemas';

type Row=NonNullable<Awaited<ReturnType<Database['marketConnection']['findFirst']>>>;
type Actor={userId:string;digest:string};
export type Policy={clientSecret:string;pkce:Buffer;keys:Map<string,Buffer>;kid:string;permissions:Permission[];requiredScopes:string[]};
type Context=Binding&{id:string;actorId:string;version:number;generation:string;expiresAt:Date;permissions:string[];scopes:string[]};
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const nonce=()=>randomBytes(32).toString('base64url');
const clear={attempt:null,startedAt:null};
const events=(r:Pick<Row,'id'|'actorId'|'version'|'attempt'>,event:string)=>({
  id:randomUUID(),connectionId:r.id,actorId:r.actorId,version:r.version,attempt:r.attempt,event,
});
function keys(p:Policy){
  const key=p.keys.get(p.kid);
  if(!key||key.length!==32||p.pkce.length!==32||!p.clientSecret||!/^[-\w]{1,40}$/.test(p.kid)||
    !p.requiredScopes.length||!p.permissions.includes('identity'))fail('crypto');
  for(const k of p.keys.values())if(k.length!==32||k.equals(p.pkce)||[k,p.pkce].some(v=>
    v.toString('hex')===p.clientSecret||v.toString('base64url')===p.clientSecret))fail('crypto');
  return key;
}
function aad(r:Context|Row,kid:string,name:string){
  return Buffer.from(JSON.stringify(['market-v1',kid,name,r.id,r.actorId,r.businessId,r.application,r.provider,
    r.environment,r.kind,r.site,r.seller,r.version,r.generation,r.expiresAt.getTime(),r.permissions,r.scopes]));
}
function seal(r:Context|Row,p:Policy,access:string,refresh:string){
  function encode(name:string,value:string){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',keys(p),iv);
    cipher.setAAD(aad(r,p.kid,name));
    const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
    return 'm1.'+[iv,encrypted,cipher.getAuthTag()].map(v=>v.toString('base64url')).join('.');
  }
  return {kid:p.kid,access:encode('access',access),refresh:encode('refresh',refresh)};
}
function open(r:Row,p:Policy,name:'access'|'refresh'){
  try{
    keys(p);
    const [format,...parts]=r[name]!.split('.');
    const [iv,data,tag]=parts.map(v=>{
      const b=Buffer.from(v,'base64url');
      if(b.toString('base64url')!==v)fail('crypto');
      return b;
    });
    if(format!=='m1'||parts.length!==3||iv.length!==12||tag.length!==16)fail('crypto');
    const d=createDecipheriv('aes-256-gcm',p.keys.get(r.kid!)!,iv);
    d.setAuthTag(tag);d.setAAD(aad(r,r.kid!,name));
    return Buffer.concat([d.update(data),d.final()]).toString();
  }catch{return fail('crypto')}
}
function grant(value:unknown,b:Binding,p:Policy){
  const r=object(value);
  if(r.user_id!==b.seller)fail('identity');
  if(typeof r.scope!=='string'||!/^[-\w.:]+(?: +[-\w.:]+)*$/.test(r.scope))fail('permissions');
  const scopes=[...new Set(r.scope.split(/ +/))].sort();
  if(!p.requiredScopes.every(s=>scopes.includes(s)))fail('permissions');
  if(typeof r.token_type!=='string'||r.token_type.toLowerCase()!=='bearer'||
    typeof r.expires_in!=='string'||!/^\d{1,8}$/.test(r.expires_in)||Number(r.expires_in)<1||
    typeof r.access_token!=='string'||typeof r.refresh_token!=='string'||r.access_token===r.refresh_token||
    ![r.access_token,r.refresh_token].every(t=>/^[\w.~+/-]{1,4096}={0,2}$/.test(t)))fail('incomplete');
  const now=new Date(),life=Number(r.expires_in)*1000;
  return {scopes,access:r.access_token,refresh:r.refresh_token,now,expiresAt:new Date(+now+life),
    reviewAt:new Date(+now+life-Math.min(120000,life/10))};
}
const consume=`
 local v=redis.call('GET',KEYS[1])
 if not v then return false end
 local r=cjson.decode(v)
 if r.binding~=ARGV[1] then return false end
 redis.call('DEL',KEYS[1])
 return r.nonce`;

export class Market {
  readonly #b:Binding;
  readonly #p:Policy;
  readonly #t:Controlled;
  constructor(private readonly db:Database,binding:Binding,policy:Policy,transport:Controlled){
    check(binding);
    this.#b=Object.freeze({...binding});
    keys(policy);
    this.#p={...policy,permissions:[...policy.permissions],requiredScopes:[...policy.requiredScopes]};
    this.#t=select(transport);
  }
  permit(cap:Capability,row?:{id:string;generation:string}){
    this.#t.authorize(cap,this.#b,row);
  }
  get gate(){return this.#t.policy}
  get metrics(){return this.#t.metrics.slice()}
  private async session(actor:Actor,db:Pick<Database,'adminSession'>=this.db){
    check(this.#b);
    const now=new Date();
    const match=await db.adminSession.findFirst({where:{digest:actor.digest,userId:actor.userId,scope:readConfig().prefix,
      revokedAt:null,expiresAt:{gt:now},idleUntil:{gt:now},user:{active:true,businessId:this.#b.businessId,
        roles:{some:{role:{code:ownerRole}}}}},select:{userId:true}});
    if(!match)fail('unauthorized');
  }
  async credentialStatus(actor:Actor){
    if(!actor||!actor.userId||!actor.digest)fail('unauthorized');
    await this.session(actor);
    return this.db.marketConnection.findFirst({where:this.#b,
      select:{status:true,expiresAt:true,reviewAt:true,renewedAt:true}});
  }
  async salesContext(actor?:Actor){
    if(actor)await this.session(actor);
    const r=await this.current();
    if(!r||r.status!=='CONNECTED'||!r.permissions.includes('orders')||!this.#p.permissions.includes('orders'))fail('blocked');
    return {...this.#b,connectionId:r.id,generation:r.generation};
  }
  private async current(){
    check(this.#b);
    return this.db.marketConnection.findFirst({where:this.#b});
  }
  private async context(actor:Actor){
    await this.session(actor);
    this.permit('oauth');
    const row=await this.current();
    this.permit('oauth',row??{id:'initial',generation:'initial'});
    const generation=row?.generation??'initial';
    return {generation,binding:digest(JSON.stringify([this.#b,actor.userId,actor.digest,generation,redirect]))};
  }
  private verifier(state:string,n:string){
    return createHmac('sha256',this.#p.pkce).update('market:'+state+':'+n).digest('base64url');
  }
  async begin(actor:Actor,redis:Redis){
    const {binding}=await this.context(actor);
    const state=nonce(),n=nonce();
    if(!await redis.set('testing:market:'+digest(state),JSON.stringify({binding,nonce:n}),'EX',600,'NX'))fail('stale');
    // No navigable commercial URL during F08.
    return new URLSearchParams({client_id:this.#b.application,response_type:'code',redirect_uri:redirect,state,
      code_challenge:challenge(this.verifier(state,n)),code_challenge_method:'S256'});
  }
  private async verify(access:string){
    return me(await request(this.#b,{op:'identity'},access,this.#t),this.#b);
  }
  async complete(actor:Actor,redis:Redis,params:URLSearchParams){
    const state=params.get('state'),code=params.get('code');
    if(!state||!/^[-\w]{43}$/.test(state)||![ 'code,state','error,state'].includes([...params.keys()].sort().join()))fail('invalid');
    const {generation,binding}=await this.context(actor);
    const n=await redis.eval(consume,1,'testing:market:'+digest(state),binding);
    if(typeof n!=='string')fail('stale');
    if(!code)fail('unauthorized');
    const b=this.#b,p=this.#p;
    this.permit('oauth');
    this.permit('identity');
    const g=grant(await request(b,{op:'exchange',code,verifier:this.verifier(state,n)},p.clientSecret,this.#t),b,p);
    await this.verify(g.access);
    return this.db.$transaction(async tx=>{
      this.permit('oauth');
      await this.session(actor,tx);
      const old=await tx.marketConnection.findFirst({where:b});
      if((old?.generation??'initial')!==generation)fail('stale');
      const context={...b,id:old?.id??randomUUID(),actorId:actor.userId,version:(old?.version??0)+1,
        generation:randomUUID(),expiresAt:g.expiresAt,scopes:g.scopes,permissions:p.permissions};
      const data={...context,...clear,...seal(context,p,g.access,g.refresh),status:'CONNECTED',
        authorizedAt:g.now,reviewAt:g.reviewAt,endedAt:null,renewedAt:null,error:null};
      if(old){
        const {actorId,version,generation,expiresAt,scopes,permissions,access,refresh,kid}=data;
        const updated=await tx.marketConnection.updateMany({where:{id:old.id,version:old.version,generation:old.generation},
          data:{actorId,version,generation,expiresAt,scopes,permissions,access,refresh,kid,...clear,status:'CONNECTED',
            authorizedAt:g.now,reviewAt:g.reviewAt,endedAt:null,renewedAt:null,error:null}});
        if(!updated.count)fail('stale');
      }else await tx.marketConnection.create({data});
      await tx.marketAudit.create({data:events(data,'authorized')});
      return context.id;
    },{isolationLevel:'Serializable'});
  }
  async unlink(actor:Actor){
    await this.db.$transaction(async tx=>{
      await this.session(actor,tx);
      const r=await tx.marketConnection.findFirst({where:this.#b});
      if(!r)return;
      const row=await tx.marketConnection.update({where:{id:r.id},data:{...clear,version:{increment:1},generation:randomUUID(),
        status:'DISCONNECTED',access:null,refresh:null,kid:null,endedAt:new Date(),error:null}});
      await tx.marketAudit.create({data:events({...row,actorId:actor.userId},'unlinked')});
    },{isolationLevel:'Serializable'});
  }
  private async finish(row:Row,reason:FaultReason){
    const status=reason==='grant'||reason==='permissions'||reason==='unauthorized'?'REAUTHORIZE':'UNCERTAIN';
    await this.db.$transaction(async tx=>{
      const result=await tx.marketConnection.updateMany({where:{...this.#b,id:row.id,version:row.version,
        status:'REFRESHING',attempt:row.attempt},data:{...clear,status,error:reason}});
      if(result.count)await tx.marketAudit.create({data:events(row,status)});
    });
  }
  async review(){
    this.permit('renew');
    const r=await this.current();
    if(!r)return false;
    this.permit('renew',r);
    if(r.status==='REFRESHING'&&r.startedAt&&+r.startedAt<Date.now()-30000)await this.finish(r,'uncertain');
    if(r.status!=='CONNECTED'||+r.reviewAt>Date.now())return false;
    if(!r.permissions.includes('identity')||!this.#p.requiredScopes.every(s=>r.scopes.includes(s)))fail('permissions');
    const attempt=randomUUID();
    const claimed=await this.db.$transaction(async tx=>{
      const result=await tx.marketConnection.updateMany({where:{...this.#b,id:r.id,version:r.version,status:'CONNECTED',
        reviewAt:{lte:new Date()}},data:{attempt,startedAt:new Date(),status:'REFRESHING'}});
      if(!result.count)return false;
      await tx.marketAudit.create({data:events({...r,attempt},'refresh_started')});
      return true;
    });
    if(!claimed)return false;
    try{
      check(this.#b);
      this.permit('renew',r);
      const previous=open(r,this.#p,'refresh');
      const oldAccess=open(r,this.#p,'access');
      const fence={...this.#b,id:r.id,version:r.version,status:'REFRESHING',attempt};
      if(!await this.db.marketConnection.count({where:fence}))return false;
      const g=grant(await request(this.#b,{op:'renew',refresh:previous},this.#p.clientSecret,this.#t),this.#b,this.#p);
      if(g.refresh===previous||g.access===oldAccess||r.scopes.some(s=>!g.scopes.includes(s)))fail('permissions');
      await this.verify(g.access);
      const next={...r,version:r.version+1,scopes:g.scopes,expiresAt:g.expiresAt,attempt};
      const pair=seal(next,this.#p,g.access,g.refresh);
      return await this.db.$transaction(async tx=>{
        this.permit('renew',r);
        const result=await tx.marketConnection.updateMany({where:fence,data:{...pair,...clear,status:'CONNECTED',
          version:next.version,scopes:g.scopes,expiresAt:g.expiresAt,reviewAt:g.reviewAt,renewedAt:g.now,error:null}});
        if(result.count)await tx.marketAudit.create({data:events(next,'renewed')});
        return !!result.count;
      });
    }catch(e){
      await this.finish({...r,attempt},e instanceof Failure?e.category:'uncertain');
      return false;
    }
  }
  async rekey(){
    const row=await this.current();
    if(!row||row.status!=='CONNECTED'||row.kid===this.#p.kid)return false;
    this.permit('renew',row);
    const pair=seal(row,this.#p,open(row,this.#p,'access'),open(row,this.#p,'refresh'));
    return this.db.$transaction(async tx=>{
      const n=await tx.marketConnection.updateMany({where:{...this.#b,id:row.id,version:row.version,
        kid:row.kid,status:'CONNECTED'},data:pair});
      if(n.count)await tx.marketAudit.create({data:events(row,'rekeyed')});
      return !!n.count;
    });
  }
  private async read(permission:Permission,q:Query,signal?:AbortSignal){
    this.permit(permission);
    const r=await this.current();
    if(!r)fail('missing');
    this.permit(permission,r);
    if(r.status==='REVOKED')fail('revoked');
    if(r.status!=='CONNECTED')fail('blocked');
    if(!this.#p.permissions.includes(permission)||!r.permissions.includes(permission)||
      !this.#p.requiredScopes.every(s=>r.scopes.includes(s)))fail('permissions');
    const fence={...this.#b,id:r.id,version:r.version,status:'CONNECTED'};
    try{
      if(+r.expiresAt<=Date.now())fail('expired');
      const response=await request(this.#b,q,open(r,this.#p,'access'),this.#t,{signal});
      if(!await this.db.marketConnection.count({where:fence}))fail('stale');
      return response;
    }catch(e){
      if(e instanceof Failure&&['unauthorized','expired'].includes(e.category)){
        const repeated=e.category==='unauthorized'&&r.renewedAt&&Date.now()-r.renewedAt.getTime()<60000;
        await this.db.marketConnection.updateMany({where:fence,data:{reviewAt:new Date(),error:e.category,
          ...(repeated?{status:'REAUTHORIZE'}:{})}});
      }
      throw e;
    }
  }
  async identity(){return me(await this.read('identity',{op:'identity'}),this.#b)}
  async order(id:string,signal?:AbortSignal){return order(await this.read('orders',{op:'order',id},signal),this.#b,id)}
  async payments(id:string){return (await this.order(id)).payments}
  async search(page:Page,signal?:AbortSignal){return orders(await this.read('orders',{op:'search',page},signal),this.#b)}
  async item(id:string){return item(await this.read('items',{op:'item',id}),this.#b,id)}
  async shipment(id:string){return shipment(await this.read('shipments',{op:'shipment',id}),this.#b,id)}
  async shipmentOrders(id:string){
    await this.shipment(id);
    const refs=relations(await this.read('shipments',{op:'shipmentOrders',id}));
    if(refs.length>50)fail('oversize');
    for(const ref of refs){
      const sale=await this.order(ref.order);
      if(sale.shipment!==id||sale.pack!==ref.pack||!sale.lines.some(l=>l.item===ref.item))fail('identity');
    }
    return refs;
  }
  async fixtureReplyPage(pack:string,page:Page){
    guard();
    if(!(this.#t instanceof Controlled)||(this.#t.policy&&this.#t.policy.mode!=='simulation'))fail('blocked');
    const data=await this.read('messages',{op:'conversation',pack,page});
    return {page:conversation(data,this.#b,pack),raw:object(data).messages as unknown[]};
  }
  async conversation(pack:string,page:Page){
    return conversation(await this.read('messages',{op:'conversation',pack,page}),this.#b,pack);
  }
  async missed(topic:Topic,page:Page,signal?:AbortSignal){
    return missed(await this.read('feeds',{op:'missed',topic,page},signal),this.#b,topic);
  }
}
type FaultReason=Failure['category'];
// Explicit allow-list supplied by the composition root. Never discover tenants from a notification.
export async function reviewDue(connections:readonly Market[]){
  guard();
  const result={checked:0,renewed:0,failed:0};
  for(const connection of connections){
    result.checked++;
    try{if(await connection.review())result.renewed++}
    catch{result.failed++}
  }
  return result;
}
