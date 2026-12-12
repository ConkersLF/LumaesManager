import {Queue,Worker} from 'bullmq';
import {readConfig} from '@lumaes/config';
import {log} from '@lumaes/shared';
import {parseNotice,profile,identity,type Database} from './inbox';

export const queueName='synthetic-notices';
export type Ticket={id:string;owner:string;scope:string};
const jobId=(t:Ticket)=>t.id+'-'+t.owner;
export type Barrier=(step:'reserved'|'published'|'before'|'committed')=>Promise<void>;
export function createQueue(){
  return new Queue<Ticket>(queueName,{prefix:profile(),connection:{...readConfig().redis,
    maxRetriesPerRequest:1,enableOfflineQueue:false,commandTimeout:2000,connectTimeout:2000}});
}
export async function reserve(db:Database,limit=20,id?:string){
  const scope=profile();
  if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('limit');
  const rows=await db.$queryRaw<{id:string;owner:string}[]>`
    WITH candidates AS (
      SELECT id FROM "FixtureInbox" WHERE environment='testing' AND synthetic AND provider='marketplace-fixture'
        AND application=7007 AND seller=101 AND status IN ('PENDING','LEASED','QUEUED') AND due<=now()
        AND (${id??null}::uuid IS NULL OR id=${id??null}::uuid)
      ORDER BY due,id LIMIT ${limit} FOR UPDATE SKIP LOCKED
    )
    UPDATE "FixtureInbox" i SET status='LEASED',owner=gen_random_uuid(),attempts=attempts+1,
      due=now()+interval '30 seconds' FROM candidates c WHERE i.id=c.id RETURNING i.id,i.owner`;
  return rows.map(row=>({...row,scope}));
}
const live=(t:Ticket)=>({...identity,id:t.id,owner:t.owner,status:{in:['LEASED','QUEUED']}});
export async function publish(db:Database,q:ReturnType<typeof createQueue>,t:Ticket,barrier?:Barrier){
  if(t.scope!==profile())throw Error('scope');
  await barrier?.('reserved');
  try{
    await q.add('notice',t,{jobId:jobId(t),attempts:1,removeOnComplete:500,removeOnFail:500});
  }catch{
    await db.$executeRaw`UPDATE "FixtureInbox" SET status='PENDING',owner=NULL,error='queue_unavailable',
      due=now()+make_interval(secs=>LEAST(60,POWER(2,LEAST(attempts,6))))
      WHERE id=${t.id}::uuid AND owner=${t.owner}::uuid AND status='LEASED'`;
    return false;
  }
  await barrier?.('published');
  // The worker may already have committed. Never overwrite its result.
  await db.$executeRaw`UPDATE "FixtureInbox" SET status='QUEUED',due=now()+interval '2 minutes'
    WHERE id=${t.id}::uuid AND owner=${t.owner}::uuid AND status='LEASED'`;
  return true;
}
export class Permanent extends Error {}
export async function consume(db:Database,t:Ticket,barrier?:Barrier){
  if(t.scope!==profile()||![t.id,t.owner].every(s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)))throw Error('invalid_ticket');
  try{
    await barrier?.('before');
    const done=await db.$transaction(async tx=>{
      const row=await tx.fixtureInbox.findFirst({where:live(t)});
      if(!row)return false;
      try{
        parseNotice({topic:row.topic,resource:row.resource,application_id:row.application,user_id:row.seller,
          attempts:row.delivery,received:row.reported.toISOString(),sent:row.sent.toISOString(),
          ...(row.topic==='messages'?{actions:[row.action]}:{})});
      }catch{throw new Permanent()}
      const won=await tx.fixtureInbox.updateMany({where:{...live(t),due:{gt:new Date()}},data:{status:'DONE',finished:new Date(),error:null}});
      if(!won.count)return false;
      // Synthetic local effect only. No external calls or commercial models.
      await tx.fixtureEffect.create({data:{id:t.id}});
      return true;
    });
    if(done)await barrier?.('committed');
    return done;
  }catch(e){
    const permanent=e instanceof Permanent;
    await db.$executeRaw`UPDATE "FixtureInbox" SET failures=failures+1,
      status=CASE WHEN ${permanent} OR failures>=4 THEN 'FAILED' ELSE 'PENDING' END,
      finished=CASE WHEN ${permanent} OR failures>=4 THEN now() ELSE NULL END,
      error=CASE WHEN ${permanent} THEN 'permanent' ELSE 'consumer_failed' END,
      due=now()+make_interval(secs=>POWER(2,LEAST(failures,5)))
      WHERE id=${t.id}::uuid AND owner=${t.owner}::uuid AND status IN ('LEASED','QUEUED')`;
  }
  // BullMQ stores failure details. Only persist a fixed category, never the DB exception.
  throw Error('consumer_failed');
}
export function createConsumer(db:Database,barrier?:(step:Parameters<Barrier>[0],ticket:Ticket)=>Promise<void>){
  const worker=new Worker<Ticket>(queueName,async job=>{
    if(job.name!=='notice'||job.id!==jobId(job.data))throw Error('invalid_job');
    return consume(db,job.data,barrier && (step=>barrier(step,job.data)));
  },{prefix:profile(),connection:{...readConfig().redis,maxRetriesPerRequest:null},concurrency:4});
  worker.on('error',()=>log.warn({event:'inbox_worker_offline'},'Fixture'));
  return worker;
}
