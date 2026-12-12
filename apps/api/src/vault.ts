import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from 'node:crypto';
import type {openDatabase} from '@lumaes/database';
import {ownerBusiness,ownerRole} from '@lumaes/database/dist/admin';
import {readConfig} from '@lumaes/config';
import {log} from '@lumaes/shared';
import {settings,parseFixture,type Grant,type Custody} from './oauth';

type Db=ReturnType<typeof openDatabase>;
type Row=NonNullable<Awaited<ReturnType<Db['fixtureConnection']['findFirst']>>>;
type Audit=Pick<Db,'fixtureAudit'>;
const target={businessId:ownerBusiness,provider:'oauthfake',application:'fixture-f05',seller:101,environment:'testing',kind:'fixture'};
const clear={attempt:null,startedAt:null};
const erase={access:null,refresh:null,kid:null};
const keyPattern=/^[A-F0-9]{64}$/;
function ring(){
  settings();
  const active=process.env.VAULT_ACTIVE, pkce=process.env.VAULT_PKCE;
  const keys=new Map<string,Buffer>();
  if(!active || !pkce || !keyPattern.test(pkce)) throw Error('crypto');
  const seen=new Set([pkce]);
  for(const pair of (process.env.VAULT_KEYS??'').split(',')){
    const [id,value,...extra]=pair.split(':');
    if(extra.length || !/^qa[0-9]{1,5}$/.test(id)||!keyPattern.test(value)||keys.has(id)||seen.has(value))throw Error('crypto');
    seen.add(value);
    keys.set(id,Buffer.from(value,'hex'));
  }
  if(!keys.has(active))throw Error('crypto');
  return {active,keys};
}
type Context=Pick<Row,'id'|'businessId'|'actorId'|'seller'|'application'|'environment'|'kind'|'provider'|'version'|'generation'|'scope'|'expiresAt'>;
function aad(c:Context,purpose:string,kid:string){
  return Buffer.from(JSON.stringify(['v1',kid,purpose,c.id,c.businessId,c.actorId,c.seller,c.application,
    c.environment,c.kind,c.provider,c.version,c.generation,c.scope,c.expiresAt.getTime()]));
}
function seal(c:Context,a:string,r:string){
  const {active:kid,keys}=ring();
  function encode(value:string,purpose:string){
    const iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',keys.get(kid)!,iv);
    cipher.setAAD(aad(c,purpose,kid));
    const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
    return 'v1.'+[iv,data,cipher.getAuthTag()].map(b=>b.toString('base64url')).join('.');
  }
  return {kid,access:encode(a,'access'),refresh:encode(r,'refresh')};
}
function unlock(row:Row){
  try{
    const kid=row.kid!,key=ring().keys.get(kid)!;
    function decode(purpose:'access'|'refresh'){
      const parts=row[purpose]!.split('.');
      if(parts.length!==4||parts.shift()!=='v1')throw Error();
      const [iv,data,tag]=parts.map(s=>{
        const b=Buffer.from(s,'base64url');
        if(b.toString('base64url')!==s)throw Error();
        return b;
      });
      if(iv.length!==12||tag.length!==16)throw Error();
      const cipher=createDecipheriv('aes-256-gcm',key,iv);
      cipher.setAAD(aad(row,purpose,kid));
      cipher.setAuthTag(tag);
      return Buffer.concat([cipher.update(data),cipher.final()]).toString();
    }
    return {a:decode('access'),r:decode('refresh')};
  }catch{throw Error('crypto')}
}
async function audit(db:Audit,event:string,row?:Pick<Row,'id'|'actorId'|'version'|'attempt'>){
  await db.fixtureAudit.create({data:{id:randomUUID(),event,connectionId:row?.id,actorId:row?.actorId,
    version:row?.version,attempt:row?.attempt}});
}
function dates(g:Grant){
  const margin=Number(process.env.VAULT_MARGIN_SECONDS??120);
  if(!Number.isInteger(margin)||margin<1||margin>600)throw Error('policy');
  if(g.user_id!==101||g.token_type!=='bearer'||g.scope!=='read'||g.application!==target.application||
    g.environment!=='testing'||!/^fixture-a-[\w-]{43}$/.test(g.access_token)||!/^fixture-r-[\w-]{43}$/.test(g.refresh_token)||
    !Number.isSafeInteger(g.expires_in)||g.expires_in<1||g.expires_in>86400||
    g.expiresAt!==g.obtainedAt+g.expires_in*1000||g.expiresAt<=Date.now())throw Error('identity');
  return {expiresAt:new Date(g.expiresAt),reviewAt:new Date(g.expiresAt-Math.min(margin*1000,g.expires_in*100))};
}
export async function custody(db:Db,actorId:string,digest:string):Promise<Custody & {generation:string}>{
  ring();
  const previous=await db.fixtureConnection.findFirst({where:target,select:{generation:true}});
  return {generation:previous?.generation??'initial',async accept(g){
    try{
      const times=dates(g);
      await db.$transaction(async tx=>{
        const now=new Date();
        const session=await tx.adminSession.findFirst({where:{digest,userId:actorId,scope:readConfig().prefix,
          revokedAt:null,idleUntil:{gt:now},expiresAt:{gt:now},user:{businessId:ownerBusiness,active:true,
            roles:{some:{role:{code:ownerRole}}}}}});
        if(!session)throw Error();
        const old=await tx.fixtureConnection.findFirst({where:target});
        if(old?.generation!==previous?.generation)throw Error();
        const c={...target,...times,actorId,id:old?.id??randomUUID(),version:(old?.version??0)+1,
          generation:randomUUID(),scope:g.scope};
        const data={...c,...seal(c,g.access_token,g.refresh_token),...clear,status:'CONNECTED',
          authorizedAt:new Date(g.obtainedAt),tokenType:g.token_type,error:null,renewedAt:null,endedAt:null};
        if(old){
          const changed=await tx.fixtureConnection.updateMany({where:{id:old.id,generation:old.generation,version:old.version},data});
          if(!changed.count)throw Error();
        }else await tx.fixtureConnection.create({data});
        await audit(tx,'custody_ok',data);
      },{isolationLevel:'Serializable'});
    }catch{
      log.warn({event:'custody_failed'},'Fixture');
      await audit(db,'custody_failed').catch(()=>undefined);
      throw Error('custody');
    }
  }};
}

export async function summary(db:Db){
  settings();
  const row=await db.fixtureConnection.findFirst({where:target,select:{
    status:true,provider:true,environment:true,seller:true,authorizedAt:true,renewedAt:true,
    expiresAt:true,reviewAt:true,scope:true,error:true,endedAt:true}});
  const status=row?.status==='CONNECTED'&&row.reviewAt<=new Date()?'REFRESH_REQUIRED':row?.status??'DISCONNECTED';
  return {...row,status,commercial:false,reauthorize:['REVOKED','REAUTHORIZATION_REQUIRED','REFRESH_UNCERTAIN'].includes(status)};
}
export async function disconnect(db:Db,actorId:string){
  settings();
  await db.$transaction(async tx=>{
    const old=await tx.fixtureConnection.findFirst({where:target});
    if(!old)return;
    const row=await tx.fixtureConnection.update({where:{id:old.id},data:{...clear,...erase,generation:randomUUID(),
      status:'DISCONNECTED',version:{increment:1},endedAt:new Date(),error:null}});
    await audit(tx,'local_disconnect',{...row,actorId});
  });
}
export async function rotate(db:Db){
  const {active}=ring();
  const rows=await db.fixtureConnection.findMany({where:{...target,kid:{not:active},attempt:null}});
  for(const row of rows){
    try{
      const {a,r}=unlock(row);
      const data=seal(row,a,r);
      await db.$transaction(async tx=>{
        const n=await tx.fixtureConnection.updateMany({where:{id:row.id,version:row.version,kid:row.kid,attempt:null},data});
        if(n.count)await audit(tx,'key_rotated',row);
      });
    }catch{await audit(db,'rotation_failed',row);throw Error('rotation')}
  }
}

const uncertain='REFRESH_UNCERTAIN';
const reauth='REAUTHORIZATION_REQUIRED';
type Hook=(phase:'claimed'|'received')=>Promise<void>;
async function finish(db:Db,row:Row,status:string,error:string){
  return db.$transaction(async tx=>{
    const n=await tx.fixtureConnection.updateMany({where:{id:row.id,version:row.version,status:'REFRESHING',attempt:row.attempt},
      data:{...clear,status,error,...(status==='REVOKED'?{...erase,endedAt:new Date(),generation:randomUUID()}: {})}});
    if(n.count){
      await audit(tx,status===uncertain?'refresh_uncertain':'refresh_rejected',row);
      await audit(tx,error,row);
      if(status===reauth||status===uncertain)await audit(tx,'reauthorization_required',row);
    }
    return n.count;
  });
}
export async function recover(db:Db){
  settings();
  const rows=await db.fixtureConnection.findMany({where:{...target,status:'REFRESHING',startedAt:{lt:new Date(Date.now()-30000)}}});
  for(const row of rows)await finish(db,row,uncertain,'abandoned');
}
export async function refresh(db:Db,id:string,version:number,hook?:Hook){
  settings();
  const attempt=randomUUID();
  const row=await db.$transaction(async tx=>{
    const now=new Date();
    const won=await tx.fixtureConnection.updateMany({where:{...target,id,version,status:'CONNECTED',reviewAt:{lte:now}},
      data:{status:'REFRESHING',attempt,startedAt:now}});
    if(!won.count)return null;
    const result=await tx.fixtureConnection.findUniqueOrThrow({where:{id}});
    await audit(tx,'refresh_started',result);
    return result;
  });
  if(!row)return false;
  await hook?.('claimed');
  let pair;
  try{pair=unlock(row)}catch{await finish(db,row,'ERROR','crypto');return false}
  const fence={id,version,attempt,status:'REFRESHING'};
  if(!await db.fixtureConnection.count({where:fence}))return false;
  let result:Response;
  try{
    const {secret}=settings();
    result=await fetch('http://oauthfake:8080/oauth/token',{method:'POST',redirect:'error',
      signal:AbortSignal.timeout(1500),headers:{accept:'application/json'},body:new URLSearchParams({
        grant_type:'refresh_token',client_id:target.application,client_secret:secret,refresh_token:pair.r})});
  }catch(e){
    await finish(db,row,uncertain,e instanceof Error&&e.name==='TimeoutError'?'timeout':'transport');
    return false;
  }
  if(result.status!==200){
    let reason='';
    try{if(Number(result.headers.get('content-length')??999)>0 && Number(result.headers.get('content-length')??999)<=1024)
      reason=(await result.json() as {error:string}).error}catch{ /* untrusted response */ }
    const [status,error]=result.status===401?['DISABLED','invalid_client']:
      result.status===403&&reason==='fixture_revoked'?['REVOKED','confirmed_revocation']:
      result.status===403?[reauth,'permissions']:result.status===400?[reauth,reason==='invalid_grant'?'invalid_grant':'bad_request']:
      [uncertain,result.status===429?'rate_limit':'provider_unavailable'];
    await finish(db,row,status,error);
    return false;
  }
  let grant:Grant;
  try{grant=await parseFixture(result)}
  catch(e){
    const reason=e instanceof Error?e.message:'';
    const perms=reason==='permissions';
    await finish(db,row,perms?reauth:uncertain,perms?'permissions':reason==='TimeoutError'?'timeout':'malformed');
    return false;
  }
  if(grant.user_id!==row.seller||pair.r===grant.refresh_token||pair.a===grant.access_token){
    await finish(db,row,reauth,'identity_or_rotation');return false;
  }
  await hook?.('received');
  try{
    const context={...row,...dates(grant),version:version+1};
    const encrypted=seal(context,grant.access_token,grant.refresh_token);
    return await db.$transaction(async tx=>{
      const n=await tx.fixtureConnection.updateMany({where:fence,data:{...clear,...encrypted,version:version+1,
        status:'CONNECTED',error:null,expiresAt:context.expiresAt,reviewAt:context.reviewAt,renewedAt:new Date(grant.obtainedAt)}});
      if(n.count)await audit(tx,'refresh_ok',context);
      return !!n.count;
    });
  }catch(e){
    await finish(db,row,uncertain,e instanceof Error&&e.message==='crypto'?'crypto':'persistence');
    return false;
  }
}
export async function sweep(db:Db){
  await recover(db);
  const due=await db.fixtureConnection.findMany({where:{...target,status:'CONNECTED',reviewAt:{lte:new Date()}},
    select:{id:true,version:true}});
  for(const row of due)await refresh(db,row.id,row.version);
}
