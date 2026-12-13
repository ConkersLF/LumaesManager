import {readFileSync} from 'node:fs';
import type {FastifyInstance} from 'fastify';
import {databaseUrl,readConfig,requireTesting} from '@lumaes/config';
import {ownerBusiness} from '@lumaes/database/dist/admin';
import {salesRoute} from '@lumaes/contracts';
import type {Database} from './inbox';
import {salesSummary,scopeOf} from './market/sales';

const base={source:'contract',commercial:false,automationAllowed:false,environment:'testing'};
export const binding={businessId:ownerBusiness,provider:'mercadolibre',environment:'testing',kind:'contract',
  application:'88102001',site:'MLM',seller:'9010200000000000001'} as const;
export function frontendOnly(){
  requireTesting();
  const url=new URL(databaseUrl());
  if(!readConfig().simulation||process.env.ML_MODE!=='disabled'||process.env.FRONTEND_TEST!=='private'
    ||url.hostname!=='postgres-testing'||url.pathname!=='/lumaes_test')throw Error('environment');
}
export function authorized(c:{id:string;generation:string;permissions:string[];scopes:string[];expiresAt:Date;status:string},pin:string){
  return pin===c.id+'/'+c.generation&&c.status==='CONNECTED'&&c.expiresAt>new Date()
    &&c.permissions.includes('orders')&&c.permissions.includes('shipments')&&c.scopes.includes('read');
}
const select={external:true,status:true,updated:true,observed:true,synced:true,currency:true,total:true,paid:true,
  payments:true,cancellation:true,pack:true,shipment:true,quality:true,reasons:true,reconcile:true,automationAllowed:true,
  lines:{where:{active:true},orderBy:{id:'asc'},select:{item:true,variation:true,sku:true,quantity:true,
    price:true,currency:true,classification:true,quality:true}}} as const;

export function registerSnapshots(server:FastifyInstance,db:Database){
  for(const name of ['integration','sales','sales/:external','dashboard']){
    server.route({method:'GET',exposeHeadRoute:false,url:'/admin/'+name,handler:async(req,res)=>{
      try{frontendOnly()}catch{return res.code(403).send()}
      const [path,query]=req.url.slice(7).split(/\?(.*)/s);
      const params=new URLSearchParams(query);
      let parsed;
      try{parsed=salesRoute(path!,params)}catch{return res.code(400).send()}
      if(!parsed)return res.code(400).send();
      const {detail,limit,offset,from,to,decode}=parsed;
      try{
        const read=(file:string)=>readFileSync('/frontend/'+file,'utf8').trim();
        const pin=read('binding');
        const stopped=()=>{try{return read('gate')!=='SNAPSHOT'}catch{return true}};
        const stop=stopped();
        const result=await db.$transaction(async tx=>{
          const c=await tx.marketConnection.findFirst({where:binding,select:{id:true,generation:true,status:true,
            expiresAt:true,renewedAt:true,reviewAt:true,permissions:true,scopes:true}});
          if(c&&pin!==c.id+'/'+c.generation)throw Error('stale');
          const scope=c?scopeOf({...binding,connectionId:c.id,generation:c.generation}):null;
          const enabled=c&&authorized(c,pin)&&!stop;
          if(name==='integration'){
            const summary=enabled&&scope?await salesSummary(tx,scope):null;
            const alerts=[];
            if(stop)alerts.push('stop');
            if(!c||c.status!=='CONNECTED')alerts.push('authorization');
            if(c&&+c.expiresAt<Date.now()+120000)alerts.push('expiry');
            if(!enabled&&!stop)alerts.push('unavailable');
            if(summary?.cursors.some(x=>x.gap))alerts.push('gap');
            if(summary?.cursors.some(x=>x.error))alerts.push('sync_error');
            if(summary?.groups.some(x=>x.status==='FAILED'))alerts.push('failed');
            if((summary?.oldestMs??0)>60000)alerts.push('backlog');
            return {...base,mode:'snapshot',receiver:'disabled',stopped:stop,alerts,summary,
              capabilities:enabled?['orders','shipments']:[],connection:c?{status:c.status,expiresAt:c.expiresAt,
                reviewAt:c.reviewAt,renewedAt:c.renewedAt}:null,
              services:['renew','consume','dispatch','sync','reconcile','missed'].map(name=>({name,state:stop?'stopped':'unknown'}))};
          }
          if(!enabled||!scope)throw Error('disabled');
          const where={scope,observed:{...(from?{gte:new Date(from)}:{}),...(to?{lt:new Date(to)}:{})}};
          if(name==='dashboard'){
            const count=(status:string[])=>tx.salesOrder.count({where:{...where,status:{in:status}}});
            const orders=await tx.salesOrder.count({where});
            const missing=await tx.salesOrder.count({where:{...where,lines:{none:{active:true}}}});
            const aggregate=await tx.salesLine.aggregate({where:{active:true,order:where},_sum:{quantity:true}});
            return {...base,orders,units:missing?null:aggregate._sum.quantity?.toFixed()??'0',
              paid:await count(['paid']),pendingPayment:await count(['payment_required','payment_in_process']),
              cancelled:await count(['cancelled']),review:await tx.salesOrder.count({where:{...where,reconcile:true}}),
              incomplete:await tx.salesOrder.count({where:{...where,quality:{not:'valid'}}}),
              lastSync:(await tx.salesOrder.aggregate({where,_max:{synced:true}}))._max.synced};
          }
          const payment=params.get('payment');
          const filtered={...where,external:detail??params.get('external')??undefined,status:params.get('status')??undefined,
            ...(payment?{payments:{array_contains:[{status:{raw:payment}}]}}:{}),
            ...(params.has('review')?{reconcile:params.get('review')==='true'}:{}),
            ...(params.has('incomplete')?{quality:params.get('incomplete')==='true'?{not:'valid'}:'valid'}:{})};
          const data=await tx.salesOrder.findMany({where:filtered,select,orderBy:[{observed:'desc'},{id:'asc'}],take:limit,skip:offset});
          const rows=data.map(({lines,cancellation,total,paid,...fields})=>{
            const units=lines.length?lines.reduce((n,x)=>n+BigInt(x.quantity.toFixed()),0n).toString():null;
            return {...fields,total:total?.toFixed()??null,paid:paid?.toFixed()??null,lineCount:lines.length,units,
              cancellation:cancellation&&Object.keys(cancellation).length?cancellation:null};
          });
          if(!detail)return {...base,limit,offset,rows,total:await tx.salesOrder.count({where:filtered})};
          const row=rows[0];
          if(!row)return null;
          const logistics=row.shipment?await tx.salesShipment.findFirst({where:{scope,external:row.shipment},
            select:{external:true,status:true,substatus:true,mode:true,logisticType:true,updated:true,observed:true,reconcile:true}}):null;
          return {...base,order:{...row,lines:data[0]!.lines.map(({quantity,price,...l})=>({...l,quantity:quantity.toFixed(),price:price?.toFixed()??null})),logistics}};
        },{isolationLevel:'RepeatableRead'});
        if(pin!==read('binding')||stop!==stopped())throw Error('changed');
        if(result===null)return res.code(404).send();
        return res.send(decode(JSON.parse(JSON.stringify(result))));
      }catch{return res.code(503).send()}
    }});
  }
}