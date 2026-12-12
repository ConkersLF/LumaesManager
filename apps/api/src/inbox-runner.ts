import {openDatabase} from '@lumaes/database';
import {databaseUrl} from '@lumaes/config';
import {log} from '@lumaes/shared';
import {setTimeout as delay} from 'node:timers/promises';
import {createConsumer,createQueue,reserve,publish} from './inbox-queue';

const db=openDatabase(databaseUrl());
const queue=createQueue();
queue.on('error',()=>log.warn({event:'inbox_queue_offline'},'Fixture'));
const worker=createConsumer(db);
let stop=false;
process.once('SIGTERM',()=>{stop=true});
process.once('SIGINT',()=>{stop=true});
async function run(){
  while(!stop){
    try{
      const tickets=await reserve(db);
      await Promise.allSettled(tickets.map(t=>publish(db,queue,t))).then(results=>{
        if(results.some(r=>r.status==='rejected'))throw Error();
      });
      if(tickets.length===20)continue;
    }catch{log.warn({event:'inbox_recovery'},'Fixture')}
    await delay(500);
  }
  await worker.close();
  await queue.close();
  await db.$disconnect();
}
void run().catch(()=>{log.warn({event:'inbox_stopped'},'Fixture');process.exitCode=1});
