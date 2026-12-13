import {fail,id,listing,type Binding,type Topic} from './client';
type Json=Record<string,unknown>;
export const object=(v:unknown):Json=>v&&typeof v==='object'&&!Array.isArray(v)?v as Json:fail('incomplete');
const list=(v:unknown):unknown[]=>Array.isArray(v)?v:fail('incomplete');
const optional=(v:unknown)=>v==null?null:id(v);
const label=(v:unknown)=>typeof v==='string'&&/^[\w.-]{1,80}$/.test(v)?v:fail('incomplete');
const text=(v:unknown)=>v==null?null:typeof v==='string'&&v.length<=160?v:fail('invalid');
const decimal=(v:unknown)=>v==null?null:typeof v==='string'&&/^-?\d{1,40}(?:\.\d{1,20})?$/.test(v)?v:fail('invalid');
function instant(v:unknown){
  if(v==null)return null;
  if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)||
    !Number.isFinite(Date.parse(v))||new Date(v.slice(0,10)).toISOString().slice(0,10)!==v.slice(0,10))fail('invalid');
  return v;
}
const match=(actual:unknown,expected:string)=>actual===expected?expected:fail('identity');
function site(r:Json,b:Binding){if(r.site_id!=null)match(r.site_id,b.site)}
export function me(value:unknown,b:Binding){
  const r=object(value);
  return {id:match(r.id,b.seller),site:match(r.site_id,b.site)};
}
function status(value:unknown,known:string[]){
  const raw=label(value);
  return {raw,known:known.includes(raw)};
}
function paging(r:Json){
  const p=object(r.paging);
  function count(v:unknown){return typeof v==='string'&&/^\d{1,15}$/.test(v)?v:fail('incomplete')}
  return {offset:count(p.offset),limit:count(p.limit),total:count(p.total)};
}
export function order(value:unknown,b:Binding,expected?:string){
  const r=object(value);
  site(r,b);
  match(object(r.seller).id,b.seller);
  const key=id(r.id);
  if(expected)match(key,expected);
  const lines=list(r.order_items).map((v,index)=>{
    const row=object(v),item=object(row.item);
    return {index,item:listing(item.id),variation:optional(item.variation_id),sku:text(item.seller_sku),
      quantity:id(row.quantity),price:decimal(row.unit_price)};
  });
  const payments=r.payments==null?null:list(r.payments).map(v=>{
    const p=object(v);
    if(p.order_id!=null)match(p.order_id,key);
    if(p.collector!=null)match(object(p.collector).id,b.seller);
    if(p.collector_id!=null)match(p.collector_id,b.seller);
    return {id:id(p.id),order:key,status:status(p.status,['approved','pending','rejected','cancelled','refunded','in_process','charged_back']),
      amount:decimal(p.transaction_amount),paid:decimal(p.total_paid_amount),currency:p.currency_id==null?null:label(p.currency_id),
      approved:instant(p.date_approved)};
  });
  const state=status(r.status,['confirmed','payment_required','payment_in_process','paid','partially_paid','cancelled','partially_refunded','pending_cancel']);
  const currency=r.currency_id==null?null:label(r.currency_id);
  return {id:key,seller:b.seller,lines,payments,status:state,pack:optional(r.pack_id),
    shipment:r.shipping==null?null:optional(object(r.shipping).id),
    created:instant(r.date_created),updated:instant(r.last_updated),closed:instant(r.date_closed),
    cancellation:r.cancel_detail==null?null:{group:text(object(r.cancel_detail).group),code:text(object(r.cancel_detail).code)},
    total:decimal(r.total_amount),paid:decimal(r.paid_amount),currency,
    quality:!state.known||payments?.some(p=>!p.status.known)?'unknown':
      !lines.length||!payments?.length||!currency||r.total_amount==null||!r.date_created?'incomplete':'valid',
    automationAllowed:false as const};
}
export function orders(value:unknown,b:Binding){
  const r=object(value);
  return {paging:paging(r),results:list(r.results).map(x=>order(x,b))};
}
function sku(r:Json){
  const a=r.attributes==null?[]:list(r.attributes).map(object).filter(x=>x.id==='SELLER_SKU');
  if(a.length>1)fail('invalid');
  return text(a[0]?.value_name);
}
export function item(value:unknown,b:Binding,key:string){
  const r=object(value);
  match(r.seller_id,b.seller);match(r.site_id,b.site);
  return {id:match(r.id,key),sku:sku(r),status:label(r.status),variations:r.variations==null?null:
    list(r.variations).map(v=>{
      const a=object(v);
      return {id:id(a.id),sku:sku(a),attributes:a.attribute_combinations==null?null:
        list(a.attribute_combinations).map(x=>({id:label(object(x).id),value:text(object(x).value_name)}))};
    })};
}
export function shipment(value:unknown,b:Binding,key:string){
  const r=object(value);site(r,b);
  if(r.sender!=null)match(object(r.sender).id,b.seller);
  if(r.sender==null||r.sender_id!=null)match(r.sender_id,b.seller);
  const logistics=r.logistic==null?r:object(r.logistic);
  const history=r.status_history==null?{}:object(r.status_history);
  return {id:match(r.id,key),status:status(r.status,['pending','handling','ready_to_ship','shipped','delivered','not_delivered','cancelled']),
    substatus:text(r.substatus),mode:text(logistics.mode),logisticType:text(logistics.type??r.logistic_type),
    created:instant(r.date_created),updated:instant(r.last_updated),shipped:instant(history.date_shipped),delivered:instant(history.date_delivered)};
}
export function relations(value:unknown){
  return list(value).map(v=>{const r=object(v);return {order:id(r.order_id),pack:optional(r.pack_id),item:listing(r.item_id)}});
}
export function conversation(value:unknown,b:Binding,pack:string){
  const r=object(value),c=object(r.conversation_status);
  site(r,b);
  if(r.pack_id!=null)match(r.pack_id,pack);
  const path=typeof c.path==='string'?c.path.match(/^\/packs\/(\d+)\/sellers?\/(\d+)(?:\/conversations\/([a-z_]+))?$/):null;
  if(!path||path[1]!==pack||path[2]!==b.seller)fail('identity');
  return {pack,paging:paging(r),status:label(c.status),substatus:text(c.substatus),lane:path[3]??null,
    restrictionsKnown:false,canSend:false,messages:list(r.messages).map(v=>{
      const m=object(v),from=object(m.from).user_id,to=object(m.to).user_id;
      if(from!==b.seller&&to!==b.seller)fail('identity');
      return {id:label(m.id),outbound:from===b.seller,status:m.status==null?null:label(m.status),
        created:m.message_date==null?null:instant(object(m.message_date).created)};
    })};
}
export function missed(value:unknown,b:Binding,topic:Topic){
  const r=object(value);
  const patterns={orders_v2:/^\/orders\/([1-9]\d{0,29})$/,payments:/^\/collections\/([1-9]\d{0,29})$/,
    shipments:/^\/shipments\/([1-9]\d{0,29})$/,messages:/^([0-9a-f]{32})$/i,items:/^\/items\/(MLM[1-9]\d{0,23})$/};
  const notices=list(r.messages).map(v=>{
    const x=object(v);site(x,b);
    match(x.application_id,b.application);match(x.user_id,b.seller);match(x.topic,topic);
    const resource=typeof x.resource==='string'?patterns[topic].exec(x.resource)?.[1]:null;
    if(!resource)fail('invalid');
    if(x.id!=null&&x._id!=null&&x.id!==x._id)fail('invalid');
    const event=x.id??x._id;
    return {topic,resource,event:event==null?null:label(event),sent:instant(x.sent),received:instant(x.received)};
  });
  return {notices,paging:r.paging==null?null:paging(r),possibleGap:r.paging==null||notices.some(x=>!x.event||!x.sent)};
}
