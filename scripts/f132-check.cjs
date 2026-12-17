const {act,send,request,notice,cycle,instances,pause}=require('/agent.cjs');
const assert=require('assert/strict'),mode=process.argv[2];
async function main(){
  if(mode==='replay'){
  await act('RECEIPT',notice(760001));await act('SALES_DISPATCH');
  const command=request('SALES_CONSUME');
  const response=await send(command);
  assert.equal(response.code,'CONFIRMED');
  const x=JSON.parse(command.body);
  const retry=request(x.phase,x.job,x.instance,x.request);
  assert((await send(retry)).replay);
  assert.equal((await send(request(x.phase,x.job,instances[1],x.request))).code,'COLLISION');
  return console.log('receipt recovered');
 }
 if(mode==='revoked100'){
  for(let i=0;i<100;i++){
   const r=await send(request(i%2?'SALES_DISPATCH':'SALES_CONSUME'));
   assert.equal(r.code,'REVOKED');
   await pause(32);
  }
  return console.log('100 denied');
 }
 if(mode==='smoke'){
  const packet=request('RECEIPT',notice(730001));
  assert.equal((await send(packet)).code,'PERSISTED');
  assert((await send(packet)).replay);
  assert.equal((await send(request('RECEIPT',notice(730002),instances[0],JSON.parse(packet.body).request))).code,'COLLISION');
  await cycle();
 }else if(mode==='stress'){
  for(let i=0;i<100;i++){
   const j=notice(710001+i);
   await act('RECEIPT',j);await act('RECEIPT',j);
   await act('SALES_DISPATCH');
   const p=request('SALES_CONSUME',null,instances[i%2]);
   const r=await Promise.all([send(p),act('SALES_CONSUME',null,1-i%2)]);
   const confirmed=r.filter(a=>a.code==='CONFIRMED');
   assert.equal(confirmed.length,1);
   if(r[0].code==='CONFIRMED')assert((await send(p)).replay);
   if(i%10===9)console.log('cycles',i+1);
   await pause(180);
  }
 }else if(mode==='reconcile'||mode==='sync'){
  const phase=mode==='sync'?'SALES_SYNC':'SALES_RECONCILE';
  for(let i=0;i<4;i++){const r=await act(phase);if(!r.more)break}
 }else if(mode==='drain'){for(let i=0;i<18;i++){await cycle();await pause(140)}}
 else if(mode==='denied'){const r=await send(request('SALES_DISPATCH'));assert(['REVOKED','STOP','EXPIRED','STALE','CONNECTION'].includes(r.code));console.log(r.code)}
 else if(mode==='ship'){await act('RECEIPT',{...notice(730006),topic:'shipments'});await cycle()}
 else if(mode==='negative'){
  for(const phase of ['SEND','OWNER','COMMERCIAL','SALES_COUNT'])assert.equal((await send(request(phase))).code,'INVALID');
  const p=request('SALES_DISPATCH');p.signature='A'.repeat(86);assert.equal((await send(p)).code,'CREDENTIAL');
 }else if(mode==='consume')console.log((await send(request('SALES_CONSUME'))).code);
 else if(mode==='dispatch')console.log((await act('SALES_DISPATCH')).code);
 else if(mode==='recover')console.log((await act('SALES_RECOVER')).code);
 else if(mode==='partial')assert.equal((await send(request('SALES_SYNC'))).code,'PROVIDER');
 else if(mode==='first')assert((await act('SALES_SYNC')).more);
 else if(/^7\d{5}$/.test(mode)){await act('RECEIPT',notice(Number(mode)))}
 else throw Error('mode');
 console.log(mode,'ok');
}
main().catch(e=>{console.log('FAIL',mode,e.name,e.actual?.code||String(e.actual||'').slice(0,25),/^[A-Z_]+$/.test(e.message)?e.message:'',e.stack.match(/check.cjs:\d+/)?.[0]);process.exitCode=1});
