import process from 'node:process';
// Disposable child only. Exit at an explicit boundary; never start this from the API.
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {databaseUrl,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import fastify from 'fastify';
const require=createRequire(import.meta.url);
const {registerInbox}=require('../dist/inbox');
const {createQueue,createConsumer,publish}=require('../dist/inbox-queue');
requireTesting();
const db=openDatabase(databaseUrl());
const [phase,id,owner,scope]=process.argv.slice(2);
const exit=()=>process.exit(77);
const stop=async step=>{if(step===phase)exit()};
if(phase==='api'){
  const server=fastify({logger:false});
  registerInbox(server,db,exit);
  const url=await server.listen({host:'127.0.0.1',port:0});
  process.send(url);
}else if(phase==='reserved'||phase==='published'){
  const queue=createQueue();
  await queue.waitUntilReady();
  const client=await queue.client;
  if(client.status!=='ready')await once(client,'ready');
  await publish(db,queue,{id,owner,scope},stop);
  process.exit(2);
}else if(['before','committed'].includes(phase)){
  createConsumer(db,async(step,ticket)=>{if(ticket.id===id&&ticket.owner===owner)await stop(step)});
}else process.exit(2);
