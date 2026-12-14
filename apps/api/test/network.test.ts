import {afterAll,expect,it} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {symlinkSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'node:https';
import {createServer as tcp,type AddressInfo} from 'node:net';
import {gzipSync} from 'node:zlib';
import {requireTesting} from '@lumaes/config';
import {provision,transportPolicy,deniedEgress,Interlock,secrets,privateTLS} from '../src/market/network';
import {Controlled,request,type Binding} from '../src/market/client';
requireTesting();
const dir=mkdtempSync(join(tmpdir(),'contract-'));
const path=(name:string)=>join(dir,name);
function ssl(args:string[]){
  execFileSync('openssl',args,{cwd:dir,stdio:'ignore'});
}
ssl(['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.crt','-days','1','-subj','/CN=Contract Lab']);
const ca=readFileSync(path('ca.crt'));
function issue(name:string,domains:string){
  ssl(['req','-new','-newkey','rsa:2048','-nodes','-keyout',name+'.key','-out',name+'.csr','-subj','/CN='+name]);
  writeFileSync(path('extensions'),'subjectAltName='+domains);
  ssl(['x509','-req','-days','1','-in',name+'.csr','-CA','ca.crt','-CAkey','ca.key','-CAcreateserial',
    '-out',name+'.crt','-extfile','extensions']);
  return {key:readFileSync(path(name+'.key')),cert:readFileSync(path(name+'.crt'))};
}

const cert=issue('provider.contract.test','DNS:provider.contract.test');
const wrong=issue('other.contract.test','DNS:other.contract.test');
const binding:Binding={businessId:randomUUID(),kind:'contract',environment:'testing',provider:'mercadolibre',
  application:'99887766',seller:'87654321',site:'MLM'};
const grant={mode:'monitoring' as const,binding,connectionId:randomUUID(),generation:randomUUID(),epoch:randomUUID(),
  approved:true,permissions:['identity','messages'] as ['identity','messages'],allow:['identity','messages'] as ['identity','messages']};
const key=path('epoch');
writeFileSync(key,grant.epoch);
let scenario='ok',safe=false;
const server=createServer(cert,(req,res)=>{
  safe=req.headers.authorization?.startsWith('Bearer ')===true&&!req.url?.includes('access_token')&&
    (req.url==='/users/me'||req.url?.includes('mark_as_read=false')===true);
  res.setHeader('content-type','application/json');
  if(scenario==='delay')return;
  if(scenario==='redirect')res.writeHead(302,{location:'https://elsewhere.invalid'});
  if(scenario==='quota')res.writeHead(429,{'retry-after':'60'});
  if(scenario==='large')return res.end('x'.repeat(4096));
  if(scenario==='gzip'){res.setHeader('content-encoding','gzip');return res.end(gzipSync('x'.repeat(100000)))}
  res.end(scenario==='malformed'?'[':'{}');
});
const bad=createServer(wrong);
const stall=tcp(socket=>{socket.on('error',()=>{});socket.resume()});
for(const s of [server,bad,stall])await new Promise<void>(resolve=>s.listen(0,'127.0.0.1',resolve));
afterAll(()=>{for(const s of [server,bad,stall])s.close()});
function transport(s=server,trust=ca){
  return new Controlled([],{ca:trust,port:(s.address() as AddressInfo).port,gate:new Interlock(grant,key)});
}
const run=(t=transport(),signal?:AbortSignal)=>request(binding,{op:'identity'},randomUUID(),t,{signal,maxBytes:512});
it('TLS privado y cabecera Bearer',async()=>{
  expect(await run()).toEqual({});expect(safe).toBe(true);
});
it('lectura de conversación sin marcado',async()=>{
  await request(binding,{op:'conversation',pack:'1',page:{limit:1,offset:0}},randomUUID(),transport());
  expect(safe).toBe(true);
});
it('CA ajena',async()=>{await expect(run(transport(server,wrong.cert))).rejects.toThrow('unavailable')});
it('nombre TLS incorrecto',async()=>{await expect(run(transport(bad))).rejects.toThrow('unavailable')});
it('presupuesto de conexión',async()=>{await expect(run(transport(stall as never))).rejects.toThrow('timeout')});
it('cancelación',async()=>{await expect(run(transport(),AbortSignal.abort())).rejects.toThrow('cancelled')});
it.each([['large','oversize'],['gzip','oversize'],['redirect','redirect'],['delay','timeout'],['malformed','invalid'],['quota','quota']])('%s',async(kind,reason)=>{
  scenario=kind;
  try{await expect(run()).rejects.toThrow(reason)}finally{scenario='ok'}
});
it.each(['https://invalid.test/users/me','http://api.mercadolibre.com/users/me','https://api.mercadolibre.com/other',
  'https://api.mercadolibre.com/messages/packs/1/sellers/2','https://api.mercadolibre.com/users/me?access_token=x'])('bloquea destino %s',async url=>{
  await expect(privateTLS({url,method:'GET',headers:{}},ca,8443,new AbortController().signal,512)).rejects.toThrow('blocked');
});
it.each(['send','write','orders','renew','receive','oauth','dispatch','consume','sync','reconcile','feeds'] as const)('sin concesión %s',cap=>{
  expect(new Interlock(grant,key).allows(cap)).toBe(false);
});
it.each([{seller:'8'},{application:'9'},{businessId:randomUUID()},{environment:'production'},{kind:'commercial'}])('aislamiento %j',patch=>{
  expect(new Interlock(grant,key).allows('identity',{...binding,...patch} as Binding)).toBe(false);
});
it('versión ajena',()=>expect(new Interlock(grant,key).allows('identity',binding,{id:grant.connectionId,generation:randomUUID()})).toBe(false));
it('corte persistente y reapertura solo con autorización nueva',async()=>{
  const t=transport();
  writeFileSync(key,'STOP');
  try{
    await expect(run(t)).rejects.toThrow('blocked');
    await expect(run()).rejects.toThrow('blocked');
  }finally{writeFileSync(key,grant.epoch)}
  expect(t.policy!.stopped).toBe(true);
});
it('material por propósito y permisos',()=>{
  for(const k of ['client','pkce','vault'])writeFileSync(path(k),randomBytes(32),{mode:0o600});
  expect(secrets(dir).keys.size).toBe(1);
  writeFileSync(path('pkce'),readFileSync(path('vault')));
  expect(()=>secrets(dir)).toThrow();
});


it('rechaza activaciones y registra rechazos antes del socket',()=>{
  const before=deniedEgress.count;
  for(const args of [['commercial','testing','disabled'],['contract','production','disabled'],['contract','testing','live']]){
    expect(()=>transportPolicy(args[0],args[1],args[2])).toThrow();
  }
  expect(deniedEgress.count-before).toBe(3);
  expect(transportPolicy('contract','testing','disabled').hostname).toBe('127.0.0.1');
});
it('montaje restringido por rol, tipo, permisos y contenido',()=>{
  const folder=mkdtempSync(join(tmpdir(),'roles-'));
  const put=(key:string,data:Buffer,mode=0o600)=>writeFileSync(join(folder,key),data,{mode});
  expect(()=>provision(folder,'api','database')).toThrow();
  put('database',randomBytes(32));
  expect(provision(folder,'worker','database')).toHaveLength(32);
  expect(()=>provision(folder,'market','database')).toThrow();
  put('redis',Buffer.alloc(32));
  put('admin',randomBytes(32),0o644);
  put('tls-key',randomBytes(32));
  symlinkSync(join(folder,'database'),join(folder,'client'));
  expect(()=>provision(folder,'api','redis')).toThrow();
  expect(()=>provision(folder,'api','admin')).toThrow();
  expect(()=>provision(folder,'proxy','tls-key')).toThrow();
  expect(()=>provision(folder,'renew','client')).toThrow();
});
