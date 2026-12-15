import {board} from './board';
import {operations} from './assessment';
import {pieces} from './pieces';
import {loadRing,type Ring} from './custody';
import {replyTenant} from './replies';
import {replyReport} from './replies';
import {administration,paging} from './admin-tools';
import {sendReport} from './send-report';
import {decisions} from './decision';
import {randomUUID} from 'node:crypto';
import {readConfig} from '@lumaes/config';
import {ownerBusiness,ownerRole} from '@lumaes/database/dist/admin';
import type {Database} from '../inbox';
import {check,type Binding} from './client';
import {scopeOf} from './sales';
import {classifyCatalog,current,summarize} from './catalog-engine';

export class CatalogError extends Error {
  constructor(readonly status:number){super('catalog')}
}
function ensure(ok:unknown,status=400):asserts ok{
  if(!ok)throw new CatalogError(status);
}
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const identifier=(v:unknown):v is string=>typeof v==='string'&&uuid.test(v);
const external=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]{0,29}$/.test(v);
const label=(v:unknown):v is string=>typeof v==='string'&&/^[\p{L}\d .,_-]{1,120}$/u.test(v)&&!!v.trim();
const names=['Lapiceros de bambú','Lapiceros de aluminio','Destapadores de madera','Memorias USB de madera',
  'Posavasos de bambú','Termos de bambú','Espejos de bolsillo','Cajas de madera para anillos','Bolsas de organza'];
const skus=['BAMBU','ALUMINIO','DESTAPADOR','USB','POSAVASOS','TERMO','ESPEJO','CAJA','ORGANZA'];
const flags={automationAllowed:false,commercial:false,source:'contract'};
type Context=Binding&{connectionId:string;generation:string};
export async function catalog(db:Database,context:Context,digest:string,body:unknown,keysForContent?:Ring,measure?:(ms:number)=>void){
  check(context);
  ensure(context.businessId===ownerBusiness&&identifier(context.connectionId)&&identifier(context.generation),403);
  ensure(body&&typeof body==='object'&&!Array.isArray(body));
  const input=body as Record<string,unknown>;
  const {op,request}=input;
  ensure(typeof op==='string');
  function keys(...allowed:string[]){ensure(Object.keys(input).every(k=>k==='op'||allowed.includes(k)))}
  const scope=scopeOf(context);
  const {connectionId,...binding}=context;
  return db.$transaction(async tx=>{
    // Only one catalog operation per authorized generation. Reads after locking see committed versions.
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${scope}, 0))`;
    const now=new Date();
    const session=await tx.adminSession.findFirst({where:{digest,scope:readConfig().prefix,
      revokedAt:null,expiresAt:{gt:now},idleUntil:{gt:now},user:{active:true,businessId:context.businessId,
        roles:{some:{role:{code:ownerRole}}}}},select:{userId:true}});
    ensure(session,401);
    const actor=session.userId;
    const c=await tx.marketConnection.findFirst({where:{...binding,id:connectionId,status:'CONNECTED',
      expiresAt:{gt:now},permissions:{has:'orders'},scopes:{has:'read'}},select:{id:true}});
    ensure(c,403);
    if([...operations,'personalizationBoard','pieceList','pieceHistory','pieceRead','pieceSave','piecePreview','replyContent','replyFiles'].includes(op)){
      const valid=await tx.$queryRaw`SELECT digest FROM "AdminSession" WHERE digest=${digest}
        AND "revokedAt" IS NULL AND "expiresAt">clock_timestamp() AND "idleUntil">clock_timestamp() FOR SHARE`;
      ensure(Array.isArray(valid)&&valid.length,401);
      const granted=await tx.$queryRaw`SELECT id FROM "MarketConnection" WHERE id=${connectionId}::uuid
       AND generation=${context.generation}::uuid AND status='CONNECTED' AND "expiresAt">clock_timestamp()
       AND permissions @> ARRAY['orders','messages']::text[] AND scopes @> ARRAY['read']::text[] FOR SHARE`;
      ensure(Array.isArray(granted)&&granted.length,403);
      if(op==='personalizationBoard')return board(tx,scope,replyTenant(context),input,keysForContent??loadRing(),n=>{throw new CatalogError(n)},measure);
      return pieces(tx,scope,replyTenant(context),actor,input,keysForContent??loadRing(),code=>{throw new CatalogError(code)});
    }
    if(op==='replyPage'){
      ensure(await tx.marketConnection.findFirst({where:{id:connectionId,generation:context.generation,permissions:{has:'messages'}},select:{id:true}}),403);
      return replyReport(tx,scope,actor,input,code=>{throw new CatalogError(code)});
    }
    if(op==='sendSummary'||op==='sendHistory'){
      keys(...(op==='sendHistory'?['id']:[]));
      if(op==='sendHistory')ensure(identifier(input.id));
      const report=await sendReport(tx,scope,op==='sendHistory'?String(input.id):undefined);
      ensure(report,404);
      return report;
    }
    if(op==='orderPersonalization'||op==='sendPage'||(op==='decisionReview'&&Object.keys(input).length>1))
      return administration(tx,scope,actor,input,now,keys,code=>{throw new CatalogError(code)},[],[]);
    if(['decide','decisionPreview','decisionHistory','decisionCurrent','decisionReview'].includes(String(op))){
      return decisions(tx,context,scope,actor,input,code=>{throw new CatalogError(code)});
    }
    const products=await tx.catalogProduct.findMany({where:{scope},orderBy:[{item:'asc'},{variation:'asc'}]});
    const rules=await tx.catalogRule.findMany({where:{scope},orderBy:[{version:'desc'},{id:'asc'}]});
    const fail=(code:number):never=>{throw new CatalogError(code)};
    if(op.startsWith('template'))
      return administration(tx,scope,actor,input,now,keys,fail,products,rules);
    const live=current(rules,now);
    if(op==='install'){
      keys();
      if(products.length)return {...flags,installed:false};
      for(const [i,name] of names.entries()){
        const item='MLM'+(101+i);
        for(const variation of ['',String(i+1),...(i===0?['7']:[])]){
          const product=randomUUID();
          const sku=variation?(i===8?'BAMBU-1':skus[i]+'-'+variation):null;
          await tx.catalogProduct.create({data:{...context,scope,item,variation,sku,name,id:product,version:1,actor,created:now,updated:now}});
          if(i===4||(!variation&&i!==0)||(i===0&&variation==='7'))continue;
          for(const slot of i===5?[1,2]:[1]){
            for(const version of i===7?[1,2]:[1]){
              const engraving=!!variation&&i!==3&&i!==8&&slot===1&&(i!==7||version===2);
              await tx.catalogRule.create({data:{scope,product,id:randomUUID(),actor,version,slot,active:i!==6,
                kind:engraving?'engraving':'standard',fallback:!variation,unknownVariants:false,
                additional:engraving,design:engraving?'name':null,reason:'Fixture F11.1 v'+version,
                request:randomUUID(),created:now,effective:now}});
            }
          }
        }
      }
      return {...flags,installed:true};
    }
    if(op==='list'||op==='catalogPage'){
      if(op==='list')keys();else keys('page','size','search','classification','configuration','sort','direction');
      const entries=products.map(p=>{
        const {item,variation,sku,name,id,version,created,updated}=p;
        const resolved=classifyCatalog(scope,{item,variation:variation||null,sku,quantity:'1'},products,rules,now);
        const configured=live.filter(r=>r.product===id&&r.active);
        const state=configured.length>1?'conflict':configured.length?'active':
          live.some(r=>r.product===id)?'inactive':resolved.rule?'inherited':'unconfigured';
        return {item,variation,sku,name,id,version,created,updated,state,resolved};
      });
      const {page,size,skip}=paging(input,fail);
      const {search='',classification,configuration,sort='item',direction='asc'}=input;
      ensure(typeof search==='string'&&search.length<=80&&
        (classification===undefined||typeof classification==='string'&&['engraving','standard','unknown','ambiguous'].includes(classification))&&
        (configuration===undefined||typeof configuration==='string'&&['active','inherited','inactive','conflict','unconfigured'].includes(configuration))&&
        (sort==='item'||sort==='sku'||sort==='name')&&(direction==='asc'||direction==='desc'));
      const filtered=entries.filter(p=>(!classification||p.resolved.classification===classification)&&
        (!configuration||p.state===configuration)&&[p.item,p.sku,p.name].some(v=>v?.toLowerCase().includes(search.toLowerCase())));
      if(op==='catalogPage')filtered.sort((a,b)=>(direction==='asc'?1:-1)*((a[sort]??'').localeCompare(b[sort]??'')||a.id.localeCompare(b.id)));
      const visible=op==='list'?entries:filtered.slice(skip,skip+size);
      const history=rules.filter(r=>visible.some(p=>p.id===r.product||p.resolved.rule===r.id));
      return {...flags,...(op==='list'?{}:{page,size,total:filtered.length}),products:visible,history:history.map(({id,product,version,slot,active,kind,design,additional,
        instructions,template,fallback,unknownVariants,created,effective,reason,actor})=>({id,product,version,slot,active,
        kind,design,additional,instructions,template,fallback,unknownVariants,created,effective,reason,actor,
        current:live.some(r=>r.id===id)})),
        conflicts:visible.filter(p=>p.resolved.classification==='ambiguous').map(p=>p.id),
        pending:visible.filter(p=>p.variation&&p.resolved.classification==='unknown').map(p=>p.id)};
    }
    if(op==='revise'){
      keys('product','slot','expected','kind','active','unknownVariants','design','additional','instructions','template','reason','request');
      const {product,expected,kind,active,reason,slot=1,unknownVariants=false,design=null,additional=false,
        instructions=null,template=null}=input;
      ensure(identifier(product)&&identifier(request)&&label(reason)&&typeof expected==='number'&&Number.isSafeInteger(expected)&&expected>=0);
      ensure((slot===1||slot===2)&&typeof active==='boolean'&&typeof unknownVariants==='boolean'&&typeof additional==='boolean');
      ensure((instructions===null||label(instructions))&&(template===null||label(template)));
      ensure((kind==='standard'&&!additional&&!instructions&&!template&&design===null)||
        (kind==='engraving'&&(design==='name'||design==='logo'||design==='text'||design==='design')));
      const p=products.find(x=>x.id===product);
      ensure(p,404);
      ensure(!unknownVariants||!p.variation);
      const edit={product,slot,actor,version:expected+1,kind,active,unknownVariants,design,additional,instructions,template,reason};
      const replay=rules.find(r=>r.request===request);
      if(replay){
        ensure(Object.entries(edit).every(([k,v])=>replay[k as keyof typeof replay]===v),409);
        return {...flags,id:replay.id,version:replay.version};
      }
      const prior=rules.find(r=>r.product===product&&r.slot===slot);
      ensure((prior?.version??0)===expected&&(slot===1||prior),409);
      const id=randomUUID();
      await tx.catalogRule.create({data:{...edit,id,scope,request,fallback:!p.variation,created:now,effective:now}});
      return {...flags,id,version:edit.version};
    }
    if(op==='preview'){
      keys('item','variation','quantity','sku');
      const {item,variation=null,quantity,sku=null}=input;
      ensure(typeof item==='string'&&/^MLM[1-9]\d{0,29}$/.test(item)&&(variation===null||external(variation))&&
        (quantity===null||external(quantity))&&(sku===null||label(sku)));
      return {...flags,line:classifyCatalog(scope,{item,variation,quantity,sku},products,rules,now)};
    }
    ensure(op==='evaluate'||op==='history');
    keys('orders','request');
    ensure(identifier(request));
    const saved=await tx.catalogEvaluation.findUnique({where:{scope_request:{scope,request}}});
    if(op==='history'){ensure(saved,404);return saved.result}
    ensure(Array.isArray(input.orders)&&input.orders.length>0&&input.orders.length<=50&&input.orders.every(external));
    const orders=[...new Set<string>(input.orders)].sort();
    ensure(orders.length===input.orders.length);
    if(saved){
      ensure(saved.actor===actor&&JSON.stringify(saved.orders)===JSON.stringify(orders),409);
      return saved.result;
    }
    // F09 updates the parent before replacing lines. Lock parents in a stable
    // order so Prisma's separate relation read observes the same revision.
    const selected=await tx.$queryRaw<{id:string}[]>`
      SELECT id FROM "SalesOrder" WHERE scope=${scope}
      AND external IN (SELECT jsonb_array_elements_text(${JSON.stringify(orders)}::jsonb))
      ORDER BY id FOR SHARE`;
    ensure(selected.length===orders.length,404);
    const rows=await tx.salesOrder.findMany({where:{scope,external:{in:orders}},orderBy:{external:'asc'},
      select:{external:true,revision:true,pack:true,status:true,lines:{where:{active:true},orderBy:{id:'asc'},
        select:{id:true,item:true,variation:true,sku:true,quantity:true}}}});
    ensure(rows.length===orders.length,404);
    const lines=rows.flatMap(o=>o.lines.map(l=>{
      const data={...l,quantity:l.quantity.toFixed()};
      return {...data,order:o.external,...classifyCatalog(scope,data,products,rules,now)};
    }));
    const incomplete=rows.some(o=>!o.lines.length);
    const result={...flags,request,evaluated:now.toISOString(),orderCount:rows.length,
      orders:rows.map(({external,pack,status,revision})=>({external,pack,status,revision})),
      lines,summary:summarize(lines),review:incomplete||lines.some(l=>l.review),incomplete};
    await tx.catalogEvaluation.create({data:{id:randomUUID(),scope,actor,request,orders,created:now,result}});
    return result;
  },{isolationLevel:'ReadCommitted'});
}
