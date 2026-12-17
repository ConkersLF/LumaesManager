// Private F13.2 mediator. No HTTP listener, administrative session or public routes.
const {createRequire}=require('node:module'),api=createRequire('/workspace/apps/api/package.json');
const crypto=require('node:crypto'),fs=require('node:fs'),net=require('node:net');
const {openDatabase}=api('@lumaes/database'),{databaseUrl,readConfig}=api('@lumaes/config');
const {binding,frontendOnly}=api('./dist/admin-sales');
const {Market}=api('./dist/market/connection'),{Sales,scopeOf}=api('./dist/market/sales');
const {Controlled,Failure}=api('./dist/market/client'),{Interlock}=api('./dist/market/network');
const {effective,clock,context,salesCaps}=api('./dist/operational');
const {Worker}=api('bullmq');
const uuid=()=>crypto.randomUUID(),valid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const fixed=(x,k)=>x&&typeof x==='object'&&Object.keys(x).sort().join(',')===k;
const deny=code=>{throw new Error(code)};
const check=(ok,reason='DENIED')=>{if(!ok)deny(reason)};
const names=['DENIED','STOP','STALE','EXPIRED','REVOKED','CONNECTION','CAPABILITY','WINDOW','COLLISION','CREDENTIAL','LEASE','INVALID'];

const metric=(event,values={})=>console.log(JSON.stringify({at:Date.now(),event,...values}));
const exactTicket=x=>fixed(x,'id,owner')&&valid(x.id)&&valid(x.owner);
function decode(packet){
 check(fixed(packet,'body,signature')&&typeof packet.body==='string'&&Buffer.byteLength(packet.body)<=1024&&
 typeof packet.signature==='string'&&/^[\w-]{86}$/.test(packet.signature),'INVALID');
 const x=JSON.parse(packet.body);
 check(fixed(x,'instance,job,phase,principal,request,scope,until,version')&&JSON.stringify(x)===packet.body&&
 x.principal==='sales-reader'&&salesCaps.includes(x.phase)&&x.phase!=='SALES_READ'&&valid(x.instance)&&valid(x.request)&&
 typeof x.scope==='string'&&x.scope.length<=100&&Number.isInteger(x.version)&&x.version>0&&Number.isSafeInteger(x.until),'INVALID');
 if(x.phase==='RECEIPT')check(fixed(x.job,'event,resource,topic')&&valid(x.job.event)&&
 ['orders_v2','shipments'].includes(x.job.topic)&&typeof x.job.resource==='string'&&/^[1-9]\d{0,29}$/.test(x.job.resource),'INVALID');
 else check(x.job===x.request,'INVALID');
 return x;
}
const pending=new Map();
let db,market,queue,workers=[],scope;
const stats={accepted:0,duplicates:0,dispatch:0,consumed:0,confirmed:0,recovered:0,errors:0};
async function run(packet,lane){
 const x=decode(packet),fingerprint=digest(JSON.stringify({...x,until:0})),start=performance.now();
 const extra=['SALES_CONSUME','SALES_SYNC','SALES_RECONCILE'].includes(x.phase)?['SALES_READ']:[];
 const needs=[x.phase,...extra];
 let grant,ticket,readAt,readDone;
 async function authority(tx){
  frontendOnly();
  const [g]=await tx.$queryRaw`SELECT g.*,p.verifier,p.revision,s.capabilities FROM "OperationalPrincipal" p
    JOIN "OperationalGrant" g ON p.id=g.principal JOIN "SalesPermission" s ON s.grant_id=g.id
    WHERE p.id='sales-reader' AND g.version=${x.version} AND g.capability='SALES_PIPELINE' FOR SHARE OF p,g`;
  check(g&&g.scope===x.scope&&g.scope===scope,'STALE');
  check(crypto.verify(null,Buffer.from(packet.body),crypto.createPublicKey({format:'der',type:'spki',key:Buffer.from(g.verifier,'base64url')}),Buffer.from(packet.signature,'base64url')),'CREDENTIAL');
  const ctx=await context(tx),now=await clock(tx),state=effective(g,ctx,now);
  check(state==='ACTIVE',state);
  check(g.version===g.revision&&(!grant||g.id===grant.id),'STALE');
  check(x.until>+now&&x.until<=+now+30000,'WINDOW');
  check(needs.every(k=>g.capabilities.includes(k)),'CAPABILITY');
  grant=g;
 }
 const validate=()=>db.$transaction(authority);
 const old=await db.$transaction(async tx=>{
  await authority(tx);
  const [prior]=await tx.$queryRaw`SELECT fingerprint,result FROM "SalesReceipt" WHERE request=${x.request}::uuid`;
  if(prior)check(prior.fingerprint===fingerprint,'COLLISION');
  return prior;
 });
 if(old)return {code:old.result,replay:true};
 // Admit a signed command at most once per validity window, including empty polls.
 const now=Date.now();
 for(const [k,t] of pending)if(t<=now)pending.delete(k);
 check(!pending.has(x.request),'COLLISION');
 pending.set(x.request,x.until);
 async function save(tx,result,notice=null,reservation=null){
  await tx.$executeRaw`INSERT INTO "SalesReceipt"(request,fingerprint,grant_id,version,instance,phase,notice,reservation,result)
    VALUES(${x.request}::uuid,${fingerprint},${grant.id}::uuid,${x.version},${x.instance}::uuid,${x.phase},${notice}::uuid,${reservation}::uuid,${result})`;
  await authority(tx);
 }
 const boundary=async(tx,phase,t)=>{
  await authority(tx);
  if(phase==='receive')await save(tx,'PERSISTED',t.id);
  if(phase==='reserve'){
   const rows=await tx.$executeRaw`INSERT INTO "OperationalReservation"(job,grant_id,instance,until_at)
    SELECT owner,${grant.id}::uuid,owner,due FROM "SalesNotice" WHERE id=${t.id}::uuid AND owner=${t.owner}::uuid AND due>clock_timestamp()`;
   check(rows===1,'LEASE');
   await save(tx,'RESERVED',t.id,t.owner);
  }
  if(phase==='page')await save(tx,'PAGE');
  if(phase==='commit'){
   check(t.owner===ticket.owner&&t.id===ticket.id,'LEASE');
   check(await tx.$executeRaw`UPDATE "OperationalReservation" SET completed=clock_timestamp()
    WHERE job=${t.owner}::uuid AND instance=${x.instance}::uuid AND grant_id=${grant.id}::uuid
    AND completed IS NULL AND until_at>clock_timestamp()`===1,'LEASE');
   await save(tx,t.review?'REVIEW':'CONFIRMED',t.id,t.owner);
  }
 };
 const sales=await Sales.contract(db,market,[{item:'MLM11',variation:'1',ref:'synthetic',kind:'standard'}],async p=>{
  if(p==='read')readDone=performance.now();
 },boundary);
 check(sales.scope===scope,'STALE');
 if(x.phase==='RECEIPT'){
  const j=x.job;
  const notice=await sales.receive({id:j.event,application_id:binding.application,user_id:binding.seller,topic:j.topic,
    resource:(j.topic==='orders_v2'?'/orders/':'/shipments/')+j.resource},j.topic);
  const n=await db.salesNotice.findUniqueOrThrow({where:{id:notice}});
  stats.accepted++;if(n.duplicates)stats.duplicates++;
  metric('receipt',{ms:performance.now()-start,duplicate:n.duplicates>0});
  return {code:'PERSISTED'};
 }
 if(x.phase==='SALES_DISPATCH'){
  const [t]=await sales.reserve(1);
  if(!t)return {code:'EMPTY'};
  await validate();
  await queue.add('order',t,{jobId:t.id+'-'+t.owner,removeOnComplete:200,removeOnFail:100});
  stats.dispatch++;metric('dispatch',{ms:performance.now()-start});
  return {code:'RESERVED'};
 }
 if(x.phase==='SALES_RECOVER'){
  const rows=await db.$transaction(async tx=>{
   await authority(tx);
   const changed=await tx.$queryRaw`WITH ready AS (SELECT id FROM "SalesNotice" WHERE scope=${scope} AND topic IN ('orders_v2','shipments')
   AND status='LEASED' AND due<=clock_timestamp() ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED)
   UPDATE "SalesNotice" n SET status=CASE WHEN attempts>=6 THEN 'FAILED' ELSE 'PENDING' END,
    finished=CASE WHEN attempts>=6 THEN now() ELSE NULL END,owner=NULL,error='lease_expired',
    due=now()+make_interval(secs=>least(60,power(2,least(attempts,6)))) FROM ready WHERE n.id=ready.id RETURNING n.id`;
   if(changed.length)await save(tx,'RECOVERED',changed[0].id);
   return changed;
  });
  stats.recovered+=rows.length;return {code:rows.length?'RECOVERED':'EMPTY'};
 }
 if(x.phase==='SALES_SYNC'||x.phase==='SALES_RECONCILE'){
  const mode=x.phase==='SALES_SYNC'?'incremental':'reconcile';
  const c=await db.salesCursor.findFirst({where:{scope,mode,topic:'orders_v2'}});
  const resume=c&&!c.complete&&c.error!=='incomplete';
  const end=resume?c.end:new Date(),from=resume?c.start:mode==='incremental'&&c?.complete?c.end:new Date(+end-3600000);
  const result=await sales.page(mode,from,end);
  metric('cursor',{mode,gap:result.gap,complete:result.complete,offset:result.offset});
  return {code:'PAGE',more:!result.complete};
 }
 check(x.phase==='SALES_CONSUME');
 const worker=workers[lane],token=uuid();
 const job=await worker.getNextJob(token,{block:false});
 if(!job)return {code:'EMPTY'};
 stats.consumed++;
 try{
  ticket=job.data;
  check(job.name==='order'&&exactTicket(ticket)&&job.id===ticket.id+'-'+ticket.owner,'INVALID');
  const n=await db.$transaction(async tx=>{
   await authority(tx);
   const [n]=await tx.$queryRaw`SELECT id,due,received FROM "SalesNotice" WHERE id=${ticket.id}::uuid AND scope=${scope}
    AND status='LEASED' AND owner=${ticket.owner}::uuid AND due>clock_timestamp() AND topic IN ('orders_v2','shipments') FOR UPDATE`;
   if(!n)return;
   const claim=await tx.$executeRaw`UPDATE "OperationalReservation" SET instance=${x.instance}::uuid
    WHERE job=${ticket.owner}::uuid AND instance=job AND instance<>${x.instance}::uuid
    AND grant_id=${grant.id}::uuid AND until_at>clock_timestamp() AND completed IS NULL`;
   return claim?n:null;
  });
  if(!n){await job.moveToCompleted('STALE',token,false);return {code:'LEASE'}}
  readAt=performance.now();
  check(await sales.consume(ticket),'LEASE');
  const ended=performance.now();
  stats.confirmed++;
  metric('confirmed',{queue:job.processedOn-job.timestamp,read:readDone-readAt,projection:ended-readDone,total:Date.now()-Number(n.received)});
  await job.moveToCompleted('COMMITTED',token,false);
  return {code:'CONFIRMED'};
 }catch(e){
  await job.moveToFailed(new Error('controlled'),token,false).catch(()=>{});
  if(e instanceof Failure&&exactTicket(ticket)){
   await db.$transaction(async tx=>{
    await authority(tx);
    const permanent=['invalid','identity','missing','incomplete','permissions'].includes(e.category);
    await tx.salesNotice.updateMany({where:{scope,id:ticket.id,owner:ticket.owner,status:'LEASED'},
     data:{error:e.category,...(permanent?{status:'REVIEW',owner:null,finished:new Date()}:{})}});
    await tx.$executeRaw`INSERT INTO "OperationalAudit"(event,version,instance,job) VALUES('PROVIDER_ERROR',${x.version},${x.instance}::uuid,${ticket.owner}::uuid)`;
   });
  }
  throw e;
 }
}

async function main(){
 frontendOnly();
 db=openDatabase(databaseUrl());
 const c=await db.marketConnection.findFirstOrThrow({where:binding,select:{id:true,generation:true}});
 scope=scopeOf({...binding,connectionId:c.id,generation:c.generation});
 const epoch=fs.readFileSync('/frontend/epoch','utf8').trim();
 const permissions=['identity','orders','shipments'];
 const gate=new Interlock({mode:'simulation',binding,connectionId:c.id,generation:c.generation,permissions,approved:true,epoch,
 allow:['orders','shipments','receive','dispatch','consume','sync','reconcile']},'/frontend/epoch');
 const tls=new Controlled([],{gate,ca:fs.readFileSync('/trust/cert'),port:9443});
 market=new Market(db,binding,{kid:'k1',keys:new Map([['k1',fs.readFileSync('/fixture/test-key')]]),
  permissions,requiredScopes:['read'],clientSecret:uuid(),pkce:crypto.randomBytes(32)},tls);
 queue=(await Sales.contract(db,market)).queue();
 queue.on('error',()=>{stats.errors++});
 workers=[0,1].map(()=>new Worker(queue.name,async()=>deny('INVALID'),{autorun:false,prefix:readConfig().prefix,
  connection:{...readConfig().redis,maxRetriesPerRequest:null}}).on('error',()=>{stats.errors++}));
 let count=0,last=0;
 const lanes=new Set(),recent=new Set();
 const server=net.createServer(socket=>{
  socket.on('error',()=>{});socket.setTimeout(8000,()=>socket.destroy());
  let data='',started=false;
  socket.on('data',async chunk=>{
   if(started||data.length+chunk.length>2048)return socket.destroy();
   data+=chunk.toString('ascii');
   if(!data.includes('\n'))return;
   started=true;
   if(Date.now()-last>=1000){count=0;last=Date.now()}
   if(++count>40||lanes.size>=2)return socket.end('{"code":"BUSY"}\n');
   const lane=lanes.has(0)?1:0;lanes.add(lane);
   try{socket.end(JSON.stringify(await run(JSON.parse(data),lane))+'\n')}
   catch(e){
    stats.errors++;
    const code=names.includes(e.message)?e.message:e instanceof Failure?'PROVIDER':'UNAVAILABLE';
    if(!recent.has(code)){
     metric(code);recent.add(code);
     if(['STOP','STALE','EXPIRED','REVOKED','CONNECTION','CAPABILITY'].includes(code)){
      await db.$executeRaw`INSERT INTO "OperationalAudit"(event,version,bucket)
        SELECT ${'SALES_'+code},revision,floor(extract(epoch FROM clock_timestamp())/60)::bigint
        FROM "OperationalPrincipal" WHERE id='sales-reader' ON CONFLICT DO NOTHING`.catch(()=>{});
     }
    }
    socket.end(JSON.stringify({code})+'\n');
   }finally{lanes.delete(lane)}
  });
 });
 server.maxConnections=12;
 if(fs.existsSync('/ipc/mediator.sock'))fs.renameSync('/ipc/mediator.sock','/ipc/stale-'+uuid());
 server.listen('/ipc/mediator.sock',()=>{fs.chmodSync('/ipc/mediator.sock',0o600);metric('up')});
 const timer=setInterval(async()=>{
  recent.clear();
  try{const rows=await db.salesNotice.groupBy({by:['status'],where:{scope},_count:true});
   metric('heartbeat',{...stats,states:Object.fromEntries(rows.map(r=>[r.status,r._count])),gaps:await db.salesCursor.count({where:{scope,gap:true}})});
  }catch{metric('dependency')}
 },30000);
 process.once('SIGTERM',async()=>{
  clearInterval(timer);server.close();
  await Promise.allSettled([queue.close(),...workers.map(w=>w.close(true)),db.$disconnect()]);
  process.exit(0);
 });
}
module.exports={decode,exactTicket};
if(require.main===module)main().catch(()=>{metric('startup_error');process.exit(1)});

