import {createCipheriv,createDecipheriv,createHmac,randomBytes} from 'node:crypto';
import {provision,contentVersion} from './network';

export type Ring={active:string;keys:Map<string,Buffer>;integrity:Buffer;alias:Buffer;legacy?:Buffer};
export function loadRing(dir='/run/engraving'):Ring|undefined{
 try{
  const active=contentVersion(dir);
  const read=(name:string)=>provision(dir,'engraving',name);
  const keys=new Map<string,Buffer>();
  for(const name of ['content-v1','content-v2']){
   try{keys.set(name,read(name))}catch{ /* retired or inaccessible */ }
  }
  let legacy:Buffer|undefined;
  try{legacy=read('legacy')}catch{ /* optional */ }
  const integrity=read('integrity'),alias=read('alias');
  const all=[integrity,alias,...keys.values(),...(legacy?[legacy]:[])];
  if(new Set(all.map(x=>x.toString('hex'))).size!==all.length)return;
  return {active,keys,integrity,alias,legacy};
 }catch{return}
}
export const mac=(key:Buffer,value:string)=>createHmac('sha256',key).update(value).digest('hex');
export function encrypt(r:Ring|Buffer,aad:string,plain:string){
 const prefix=Buffer.isBuffer(r)?'':r.active+'.';
 const key=Buffer.isBuffer(r)?r:r.keys.get(r.active);
 if(!key)throw Error('unavailable');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(prefix+aad));
 return prefix+Buffer.concat([iv,cipher.update(plain,'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64');
}
export function decrypt(r:Ring|undefined,aad:string,sealed:string){
 const prefix=sealed.slice(0,sealed.indexOf('.')+1);
 const key=prefix?r?.keys.get(prefix.slice(0,-1)):r?.legacy;
 if(!key)return;
 const raw=sealed.slice(prefix.length),data=Buffer.from(raw,'base64');
 if(data.length<28||data.toString('base64')!==raw)throw Error('integrity');
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
 cipher.setAAD(Buffer.from(prefix+aad));
 cipher.setAuthTag(data.subarray(-16));
 return Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()]).toString('utf8');
}
type Message={sealed:string;tenant:string;external:string;fingerprint:string;participant:string;conversation:string;
 pack:string;reported:Date;attachments:unknown};
export function readMessage(r:Ring|undefined,m:Message){
 const plain=decrypt(r,m.tenant+m.external,m.sealed);
 if(!r||plain===undefined)return;
 const data=JSON.parse(plain);
 if(mac(m.sealed.includes('.')?r.integrity:r.legacy!,plain)!==m.fingerprint||
   data.participant!==m.participant||data.conversation!==m.conversation||data.pack!==m.pack||
   data.reported!==m.reported.toISOString()||typeof data.text!=='string')throw Error('integrity');
 return data as {text:string;attachments:{id:string;type:string|null;size:string|null;name:string|null}[]};
}
