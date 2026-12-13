// Exact runtime decoder shared by the administrative API and Next.js.
type ReadValue<T> = (input: unknown) => T;
function invalid(): never { throw Error('invalid contract') }
function shape<T extends Record<string,ReadValue<unknown>>>(fields:T){
  return (value:unknown)=>{
    if(!value || typeof value!=='object'||Array.isArray(value))return invalid();
    const input=value as Record<string,unknown>;
    if(Object.keys(input).some(k=>!Object.hasOwn(fields,k)))return invalid();
    return Object.fromEntries(Object.entries(fields).map(([k,read])=>[k,read(input[k])])) as {[K in keyof T]:ReturnType<T[K]>};
  };
}
const list=<T>(read:ReadValue<T>)=>(v:unknown):T[]=>Array.isArray(v)?v.map(read):invalid();
const nullable=<T>(read:ReadValue<T>)=>(v:unknown)=>v===null?null:read(v);
const exact=<T extends string|boolean>(...values:T[])=>(v:unknown):T=>values.includes(v as T)?v as T:invalid();
const str=(re:RegExp)=>(v:unknown)=>typeof v==='string'&&re.test(v)?v:invalid();
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:invalid();
const flag=exact(true,false), word=str(/^[\w.-]{1,80}$/), id=str(/^\d{1,30}$/);
const amount=str(/^-?\d+(?:\.\d+)?$/), date=str(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
const opt=nullable(word), money=nullable(amount), instant=nullable(date);
const base={commercial:exact(false),environment:exact('testing'),source:exact('contract'),automationAllowed:exact(false)};
const payment=shape({id,order:id,status:shape({raw:word,known:flag}),amount:money,paid:money,currency:opt,approved:instant});
const cancellation=shape({code:opt,group:opt});
const row={external:id,status:word,pack:nullable(id),shipment:nullable(id),currency:opt,total:money,paid:money,
  payments:list(payment),cancellation:nullable(cancellation),quality:word,reconcile:flag,reasons:list(word),
  synced:date,observed:date,updated:instant,automationAllowed:exact(false),lineCount:count,units:money};
const line=shape({item:word,variation:nullable(id),sku:opt,quantity:amount,price:money,currency:opt,
  classification:exact('standard','engraving','unknown','ambiguous'),quality:word});
const logistics=shape({external:id,status:word,substatus:opt,mode:opt,logisticType:opt,updated:instant,observed:date,reconcile:flag});
export const readSales=shape({...base,limit:count,offset:count,total:count,rows:list(shape(row))});
export const readDetail=shape({...base,order:shape({...row,lines:list(line),logistics:nullable(logistics)})});
export const readDashboard=shape({...base,orders:count,paid:count,pendingPayment:count,cancelled:count,
  incomplete:count,review:count,units:money,lastSync:instant});
export const readIntegration=shape({...base,mode:exact('snapshot'),receiver:exact('disabled'),stopped:flag,
  capabilities:list(exact('orders','shipments')),connection:nullable(shape({status:exact('CONNECTED','REFRESHING','UNCERTAIN','REAUTHORIZE','DISCONNECTED','REVOKED'),expiresAt:date,reviewAt:date,renewedAt:instant})),
  services:list(shape({name:exact('sync','reconcile','missed','dispatch','consume','renew'),state:exact('unknown','stopped')})),
  alerts:list(word),summary:nullable(shape({groups:list(shape({status:exact('PENDING','LEASED','DONE','FAILED','STALE','REVIEW'),error:opt,_count:count})),
    incomplete:count,review:count,orders:count,logisticsReview:count,duplicates:count,oldestMs:nullable(count),
    cursors:list(shape({mode:word,topic:word,updated:date,complete:flag,gap:flag,error:opt})),automationAllowed:exact(false)}))});
export type SalesList=ReturnType<typeof readSales>;
export type SaleDetail=ReturnType<typeof readDetail>;
export type IntegrationSnapshot=ReturnType<typeof readIntegration>;
export type SalesDashboard=ReturnType<typeof readDashboard>;

export function salesRoute(path:string,params:URLSearchParams){
  const detail=/^sales\/(\d{1,30})$/.exec(path)?.[1];
  const decode=detail?readDetail:path==='sales'?readSales:path==='integration'?readIntegration:path==='dashboard'?readDashboard:null;
  if(!decode)return null;
  const allowed=detail||path==='integration'?[]:['from','to',...(path==='sales'?['limit','offset','external','status','payment','review','incomplete']:[])];
  for(const [key,value] of params){
    if(!allowed.includes(key)||params.getAll(key).length!==1)invalid();
    if(['from','to'].includes(key)){
      if(new Date(date(value)).toISOString()!==value)invalid();
    }else if(key==='external')id(value);
    else if(['review','incomplete'].includes(key))exact('true','false')(value);
    else if(['limit','offset'].includes(key))str(/^(0|[1-9]\d{0,4})$/)(value);
    else word(value);
  }
  const limit=Number(params.get('limit')??20),offset=Number(params.get('offset')??0);
  const from=params.get('from'),to=params.get('to');
  if(limit<1||limit>50||offset>10000||(from&&to&&from>=to))invalid();
  return {path,detail,decode,limit,offset,from,to};
}