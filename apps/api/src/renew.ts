import {databaseUrl,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {log} from '@lumaes/shared';
import {rotate,sweep} from './vault';
import {settings} from './oauth';

requireTesting();
settings();
const db=openDatabase(databaseUrl());
let stopping=false;
process.on('SIGTERM',()=>{stopping=true});
async function run(){
  try{
    if(process.argv[2]==='rotate')return await rotate(db);
    do{
      try{await sweep(db)}
      catch{log.warn({event:'vault_unavailable'},'Fixture')}
      if(!stopping)await new Promise(resolve=>setTimeout(resolve,5000));
    }while(!stopping);
  }finally{await db.$disconnect()}
}
void run().catch(()=>{log.warn({event:'vault_failed'},'Fixture');process.exitCode=1});
