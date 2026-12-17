// Inject only technical references into the isolated F13.2 queue. Never hosted by the mediator.
const api=require('node:module').createRequire('/workspace/apps/api/package.json');
const {readConfig,databaseUrl}=api('@lumaes/config'),{openDatabase}=api('@lumaes/database');
const {frontendOnly}=api('./dist/admin-sales'),{Queue}=api('bullmq');
const assert=require('node:assert/strict');
async function probe(){
 frontendOnly();
 assert.equal(process.env.SALES_AUDIT,'lumaaudit139');
 const db=openDatabase(databaseUrl());
 let queue;
 try{
  const [row]=await db.$queryRaw`SELECT n.id,n.scope,r.reservation AS owner FROM "SalesReceipt" r JOIN "SalesNotice" n
   ON r.notice=n.id JOIN "OperationalGrant" g ON r.grant_id=g.id WHERE r.phase='SALES_CONSUME' AND r.result='CONFIRMED'
   AND n.resource='760005' AND n.status='DONE' ORDER BY r.recorded LIMIT 1`;
  assert(row&&row.owner);
  queue=new Queue('sales-'+row.scope.slice(-64),{prefix:readConfig().prefix,
    connection:{...readConfig().redis,maxRetriesPerRequest:1,commandTimeout:2000}});
  const ref={id:row.id,owner:row.owner},jobId=ref.id+'-'+ref.owner;
  const old=await queue.getJob(jobId);
  // If the original job remains in Redis it must not run again.
  const repeated=await queue.add('order',ref,{jobId,removeOnComplete:200});
  assert.equal(repeated.id,jobId);
  if(old)assert.equal(await repeated.getState(),'completed');
  const bad={...ref,owner:require('node:crypto').randomUUID(),seller:'other'};
  await queue.add('order',bad,{jobId:ref.id+'-'+bad.owner,removeOnFail:100});
  console.log('Replay',old?'deduplicated':'requeued stale reference','and extra identity submitted');
 }finally{await queue?.close();await db.$disconnect()}
}
probe().catch(()=>{console.error('Queue validation failed');process.exitCode=1});

