// Networkless service. Only the signing volume and the local IPC directory are mounted.
const fs=require('node:fs'),net=require('node:net'),crypto=require('node:crypto');
const pause=ms=>new Promise(r=>setTimeout(r,ms)),id=()=>crypto.randomUUID();
if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled'||process.env.DATABASE_URL||process.env.REDIS_PASSWORD)throw Error('environment');
const key=crypto.createPrivateKey(fs.readFileSync('/identity/key'));
const policy=JSON.parse(fs.readFileSync('/ipc/grant','utf8'));
const instances=[id(),id()];
function request(phase,job,instance=instances[0],request=id()){
 const body=JSON.stringify({principal:'sales-reader',phase,instance,request,job:job??request,until:Date.now()+22000,...policy});
 return {body,signature:crypto.sign(null,Buffer.from(body),key).toString('base64url')};
}
function send(packet){
 return new Promise((resolve,reject)=>{
  const socket=net.connect('/ipc/mediator.sock',()=>socket.write(JSON.stringify(packet)+'\n'));
  let buf='';
  socket.setTimeout(9000,()=>socket.destroy(new Error('timeout')));
  socket.on('error',reject);socket.on('data',b=>{buf+=b;if(buf.length>512)socket.destroy()});
  socket.on('end',()=>{try{resolve(JSON.parse(buf))}catch{reject(Error('closed'))}});
 });
}
async function act(phase,job,lane=0){
 const p=request(phase,job,instances[lane]);
 const result=await send(p);
 if(!['EMPTY','PERSISTED','CONFIRMED','RESERVED','REVIEW','PAGE','RECOVERED','LEASE'].includes(result.code))throw Error(result.code);
 return result;
}
let running=true;
process.on('SIGTERM',()=>{running=false});
async function cycle(){
 await act('SALES_RECOVER');
 await act('SALES_DISPATCH');
 await Promise.all([act('SALES_CONSUME',null,0),act('SALES_CONSUME',null,1)]);
}
function notice(n,event=id()){return {resource:String(n),event,topic:'orders_v2'}}
async function loop(){
 const started=Date.now();let seq=0,lastSync=0,lastReconcile=0,failures=0;
 while(running&&Date.now()-started<1800000){
  try{
   const slot=Math.floor((Date.now()-started)/15000);
   if(seq<=slot){
    const n=notice(750001+seq,'10000000-0000-4000-8000-'+String(seq).padStart(12,'0'));
    await act('RECEIPT',n);await act('RECEIPT',n);seq++;
   }
   if(Date.now()-lastSync>=300000){const r=await act('SALES_SYNC');if(!r.more)lastSync=Date.now()}
   if(Date.now()-lastReconcile>=600000){const r=await act('SALES_RECONCILE');if(!r.more)lastReconcile=Date.now()}
   await cycle();failures=0;
   if(seq%10===0&&seq!==0&&slot%10===9&&Date.now()-started-slot*15000<1500)console.log('interval',seq);
   await pause(1200);
  }catch(e){
   if(['DENIED','EXPIRED','REVOKED','STALE','STOP','CREDENTIAL','CAPABILITY','CONNECTION'].includes(e.message)||++failures>=6)throw e;
   await pause(Math.min(30000,1000*2**failures));
  }
 }
 console.log('elapsed',Date.now()-started,'generated',seq);
}
module.exports={act,send,request,cycle,notice,instances,pause};
if(require.main===module)loop().catch(e=>{console.log('stopped',/^[A-Z_]{2,20}$/.test(e.message)?e.message:'dependency');process.exitCode=1});
