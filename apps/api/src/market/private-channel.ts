import {request} from 'node:https';
import {createHash} from 'node:crypto';
import {transportPolicy} from './network';
import {guard} from './client';

export const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export type Envelope={id:string;conversation:string;recipient:string;purpose:'engraving';digest:string;created:string};
export type Outcome={state:'CONFIRMED'|'ACCEPTED'|'REJECTED'|'UNCERTAIN';receipt?:string};
const unknown:Outcome={state:'UNCERTAIN'};
export class PrivateChannel {
  constructor(private readonly port:number,private readonly ca:Buffer,private readonly timeout=1500){
    guard();
    if(!Number.isInteger(port)||port<1024||port>65535||!ca.length||!Number.isInteger(timeout)||timeout<100||timeout>3000)
      throw Error('private transport');
  }
  send(envelope:Envelope,text:string,signal:AbortSignal){
    if(!text||[...text].length>350||fingerprint(text)!==envelope.digest)throw Error('invalid content');
    return this.exchange(envelope,signal,text);
  }
  lookup(envelope:Envelope,signal:AbortSignal){return this.exchange(envelope,signal)}
  private exchange(e:Envelope,signal:AbortSignal,text?:string):Promise<Outcome>{
    guard();
    if(!/^[a-f0-9-]{36}$/.test(e.id)||![e.recipient,e.conversation].every(s=>/^fixture-[a-z0-9-]{1,72}$/.test(s))||
      !/^[a-f0-9]{64}$/.test(e.digest)||e.purpose!=='engraving'||signal.aborted)throw Error('invalid delivery');
    const target=transportPolicy('contract','testing','disabled');
    return new Promise(resolve=>{
      const req=request({...target,port:this.port,ca:this.ca,method:text?'POST':'GET',
        path:text?'/private/engraving':'/private/receipts/'+e.id,
        headers:{'content-type':'application/json','accept-encoding':'identity'},
        signal:AbortSignal.any([signal,AbortSignal.timeout(this.timeout)]),maxHeaderSize:4096},res=>{
        let body='';
        res.on('error',()=>resolve(unknown));
        res.on('data',(chunk:Buffer)=>{
          body+=chunk.toString();
          if(body.length>4096||res.headers['content-encoding'])res.destroy(Error('invalid'));
        });
        res.on('end',()=>{
          try{
            const r=JSON.parse(body);
            if(res.headers['content-type']!=='application/json'||!res.complete||
              !Object.entries(e).every(([k,v])=>r[k]===v))return resolve(unknown);
            if(text&&res.statusCode===422&&r.status==='rejected'&&r.accepted===false)
              return resolve({state:'REJECTED'});
            if(![200,201,202].includes(res.statusCode??0)||!/^fake-[a-f0-9-]{36}$/.test(r.receipt)||
              !['accepted','confirmed'].includes(r.status))return resolve(unknown);
            resolve({state:r.status==='confirmed'?'CONFIRMED':'ACCEPTED',receipt:r.receipt});
          }catch{resolve(unknown)}
        });
      });
      req.on('error',()=>resolve(unknown));
      req.end(text?JSON.stringify({...e,text}):undefined);
    });
  }
}
