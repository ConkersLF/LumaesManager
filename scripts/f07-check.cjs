// Run inside an isolated API container. Aggregates only, no payload logging.
const {randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {requireTesting,databaseUrl}=require('../packages/config/dist');
const {profile,endpoint}=require('../apps/api/dist/inbox');
const {openDatabase}=require('../packages/database/dist');
requireTesting();
profile();
if(!process.env.F07_SECRET||process.env.F07_DISPOSABLE!=='yes')throw Error('disabled');
const db=openDatabase(databaseUrl());
async function send(id){
  const timestamp=new Date().toISOString();
  const body=JSON.stringify({_id:id,application_id:7007,user_id:101,topic:'orders_v2',resource:'/orders/9007',
    attempts:1,received:timestamp,sent:timestamp});
  const start=performance.now();
  let status=0;
  try{
    const res=await fetch('http://api:3001'+endpoint,{method:'POST',body,redirect:'error',
      signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json',authorization:'Bearer '+process.env.F07_SECRET}});
    await res.arrayBuffer();status=res.status;
  }catch{ /* counted transport error */ }
  return {status,ms:performance.now()-start};
}
async function check(){
  const mode=process.argv[2];
  if(mode==='offline'){
    const r=await send(randomUUID());
    console.log('Postgres offline HTTP',r.status);
    if(r.status!==503)throw Error();
    return;
  }
  const load=mode==='load';
  if(!load&&mode!=='redis')throw Error();
  const n=load?500:1,concurrency=load?10:1;
  const prefix='qa-'+randomUUID()+'-';
  const results=[];
  let index=0;
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(index<n){
      const i=index++;
      results[i]=await send(prefix+i);
    }
  }));
  const where={event:{startsWith:'source:'+prefix}};
  const persisted=await db.fixtureInbox.count({where});
  const sorted=results.map(x=>x.ms).sort((a,b)=>a-b);
  const percentile=p=>Number(sorted[Math.ceil(n*p)-1].toFixed(3));
  const errors=results.filter(x=>x.status!==200).length;
  const over=results.flatMap((x,i)=>x.ms>500?[{index:i,ms:x.ms,status:x.status}]:[]);
  console.log(JSON.stringify({n,concurrency,min:sorted[0],median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,
    p95:percentile(.95),p99:percentile(.99),max:percentile(1),errors,persisted,over}));
  if(errors||persisted!==n)throw Error();
}
check().catch(()=>{process.exitCode=1}).finally(()=>db.$disconnect());
