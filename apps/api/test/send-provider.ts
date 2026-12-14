import {execFileSync} from 'node:child_process';
import {createServer} from 'node:https';
import {mkdtempSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {requireTesting} from '@lumaes/config';
import {fingerprint,PrivateChannel,type Envelope} from '../src/market/private-channel';

export async function provider(){
  requireTesting();
  const dir=mkdtempSync(join(tmpdir(),'private-channel-'));
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout','key','-out','cert',
    '-days','1','-subj','/CN=provider.contract.test','-addext','subjectAltName=DNS:provider.contract.test'],{cwd:dir,stdio:'ignore'});
  const cert=readFileSync(join(dir,'cert'));
  const calls:Envelope[]=[],accepted=new Map<string,Envelope&{receipt:string}>();
  const control={mode:'confirmed',onArrival:()=>{}};
  const server=createServer({cert,key:readFileSync(join(dir,'key'))},async(req,res)=>{
    const reply=(status:number,data:unknown)=>res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(data));
    if(req.method==='GET'&&req.url?.startsWith('/private/receipts/')){
      const receipt=accepted.get(req.url.split('/').pop()!);
      if(!receipt)return reply(404,{});
      return reply(200,{...receipt,status:'confirmed'});
    }
    if(req.method!=='POST'||req.url!=='/private/engraving'||req.headers.authorization)return reply(403,{});
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(413,{})}
    const {text,...e}=JSON.parse(body);
    if(fingerprint(text)!==e.digest||e.purpose!=='engraving'||!e.recipient.startsWith('fixture-'))return reply(400,{});
    calls.push(e);
    const mode=control.mode;
    if(mode==='reject')return reply(422,{...e,status:'rejected',accepted:false});
    if(mode==='interrupt')return res.destroy();
    if(mode==='redirect')return res.writeHead(302,{location:'/forbidden'}).end();
    const receipt={...e,receipt:'fake-'+randomUUID()};
    accepted.set(e.id,receipt);
    control.onArrival();
    if(mode==='lost')return res.destroy();
    if(mode==='invalid')return res.writeHead(200).end('{');
    if(mode==='failure')return reply(503,receipt);
    if(mode==='late')return setTimeout(()=>reply(201,{...receipt,status:'confirmed'}),450);
    return reply(mode==='accepted'?202:201,{...receipt,status:mode});
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const addr=server.address();
  if(!addr||typeof addr==='string')throw Error();
  return {calls,accepted,dir,control,server,port:addr.port,cert,channel:new PrivateChannel(addr.port,cert,300)};
}
