import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import type {FastifyInstance} from 'fastify';
import {authorized,binding,frontendOnly} from './admin-sales';
import type {Database} from './inbox';
import {catalog,CatalogError} from './market/catalog';

export function registerCatalog(server:FastifyInstance,db:Database){
  server.post('/admin/catalog',{bodyLimit:4096},async(req,res)=>{
    try{
      res.header('Cache-Control','private, no-store');
      frontendOnly();
      if(req.url!=='/admin/catalog')return res.code(400).send();
      const read=(path:string)=>readFileSync('/frontend/'+path,'utf8').trim();
      if(read('gate')!=='SNAPSHOT')return res.code(403).send();
      const row=await db.marketConnection.findFirst({where:binding,
        select:{id:true,generation:true,status:true,permissions:true,scopes:true,expiresAt:true}});
      if(!row||!authorized(row,read('binding')))return res.code(403).send();
      const cookie=req.headers.cookie?.match(/(?:^|;\s*)lumaes_session=([\w-]{43})(?:;|$)/)?.[1];
      if(!cookie)return res.code(401).send();
      const digest=createHash('sha256').update(cookie).digest('hex');
      return res.send(await catalog(db,{...binding,connectionId:row.id,generation:row.generation},digest,req.body));
    }catch(e){return res.code(e instanceof CatalogError?e.status:503).send()}
  });
}
