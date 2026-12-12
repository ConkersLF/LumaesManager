import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { Redis } from 'ioredis';
import { requireTesting, readConfig } from '@lumaes/config';
import { log } from '@lumaes/shared';

const client = 'fixture-f05';
const redirect = 'http://web:3000/auth/mercadolibre/callback';
const provider = 'http://oauthfake:8080';
const ttl = 600;
const random = () => randomBytes(32).toString('base64url');
export const challenge = (value:string) => createHash('sha256').update(value).digest('base64url');
export function settings(env:NodeJS.ProcessEnv = process.env) {
  requireTesting(env);
  const config = readConfig(env);
  const secret = env.F05_SECRET;
  if (!config.simulation || !env.SIM_KEY || !secret || !/^fixture-[a-f0-9]{32}$/.test(secret) ||
      Object.keys(env).some(k=>/^(OAUTH_|F05_)/i.test(k) && k !== 'F05_SECRET')) throw Error('disabled');
  return {secret,prefix:config.prefix+':oauth:fixture:'};
}

type Identity = {digest:string;userId:string};
export interface Grant {
  access_token:string; refresh_token:string; token_type:'bearer'; expires_in:number;
  scope:string; user_id:number; obtainedAt:number; expiresAt:number; application:string; environment:'testing';
}
export interface Custody { accept(value:Grant): Promise<void> }
const discard:Custody = {async accept(value) {
  settings();
  if (value.application !== client || value.environment !== 'testing') throw Error();
}};

async function exchange(code:string, verifier:string, active:()=>Promise<boolean>, sink:Custody) {
  const {secret} = settings();
  const body = new URLSearchParams({grant_type:'authorization_code',client_id:client,
    client_secret:secret,code,redirect_uri:redirect,code_verifier:verifier});
  const response = await fetch(provider+'/oauth/token',{method:'POST',body,headers:{accept:'application/json'},
    redirect:'error',signal:AbortSignal.timeout(1500)});
  if ([400,401].includes(response.status)) return 'rejected';
  const grant=await parseFixture(response);
  if (!await active()) return 'rejected';
  await sink.accept(grant);
  return 'simulated';
}
export async function parseFixture(response:Response):Promise<Grant> {
  if (response.status !== 200 || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '') ||
      !response.body) throw Error();
  let raw='';
  const reader=response.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  for (;;) {
    const part=await reader.read();
    if (part.done) break;
    raw+=decoder.decode(part.value,{stream:true});
    if (raw.length>4096) { await reader.cancel(); throw Error(); }
  }
  const t=JSON.parse(raw+decoder.decode());
  if (t?.scope && t.scope!=='read') throw Error('permissions');
  if (!t || Object.keys(t).sort().join(',') !== 'access_token,expires_in,refresh_token,scope,token_type,user_id' ||
      typeof t.access_token !== 'string' || !/^fixture-a-[\w-]{43}$/.test(t.access_token) ||
      typeof t.refresh_token !== 'string' || !/^fixture-r-[\w-]{43}$/.test(t.refresh_token) ||
      t.token_type !== 'bearer' || !Number.isSafeInteger(t.expires_in) || t.expires_in<1 || t.expires_in>86400 ||
      !Number.isSafeInteger(t.user_id) || t.user_id<1 || t.scope!=='read') throw Error();
  const obtainedAt=Date.now();
  return {...t,obtainedAt,expiresAt:obtainedAt+t.expires_in*1000,application:client,environment:'testing'};
}

// The nonce alone cannot reconstruct the verifier without the server key and state.
const derive = (secret:string,state:string,nonce:string) =>
  createHmac('sha256',secret).update('pkce:'+state+':'+nonce).digest('base64url');
const consume = `
  local value=redis.call('GET',KEYS[1])
  if not value then return false end
  local r=cjson.decode(value)
  if r.binding~=ARGV[1] or r.status~='pending' or r.expires<=tonumber(ARGV[2]) then return false end
  redis.call('SET',KEYS[1],'{"status":"processing"}','KEEPTTL')
  return r.nonce`;

export async function oauth(redis:Redis, identity:Identity, input:unknown, active:()=>Promise<boolean>, sink:Custody & {generation?:string}=discard) {
  const {secret,prefix}=settings();
  const binding=challenge(JSON.stringify([identity.digest,identity.userId,sink.generation,prefix,client,provider,redirect]));
  if (input===null) {
    const state=random(), nonce=random(), created=Date.now();
    const record={binding,nonce,created,expires:created+ttl*1000,status:'pending'};
    if (!await redis.set(prefix+challenge(state),JSON.stringify(record),'EX',ttl,'NX')) throw Error();
    const params=new URLSearchParams({response_type:'code',client_id:client,redirect_uri:redirect,state,
      code_challenge:challenge(derive(process.env.VAULT_PKCE ?? secret,state,nonce)),code_challenge_method:'S256'});
    return {url:provider+'/authorization?'+params};
  }
  if (typeof input!=='string' || !/^state=[\w-]{43}&(?:code=[\w-]{43}|error=access_denied)$|^(?:code=[\w-]{43}|error=access_denied)&state=[\w-]{43}$/.test(input))
    return {status:'invalid'};
  const params=new URLSearchParams(input);
  const state=params.get('state')!;
  const key=prefix+challenge(state);
  const nonce=await redis.eval(consume,1,key,binding,String(Date.now()));
  if (typeof nonce!=='string') return {status:'invalid'};
  const code=params.get('code');
  let status='cancelled';
  if (code) {
    try {
      status=await active() ? await exchange(code,derive(process.env.VAULT_PKCE ?? secret,state,nonce),active,sink) : 'rejected';
    } catch { status='uncertain'; }
  }
  log.info({event:'oauth_fixture',status},'OAuth testing');
  await redis.set(key,JSON.stringify({status}),'KEEPTTL','XX');
  return {status};
}
