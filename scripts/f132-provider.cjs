// Deterministic private sales feed. Only binds inside the mediator's network namespace.
const fs=require('node:fs'),https=require('node:https');
if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled')throw Error('testing');
const seller='9010200000000000001',time='2026-12-01T10:00:00.000Z';
function order(id,mode){
 const pending=id==='730002',change=['730003','730008'].includes(id),cancel=change&&mode==='cancel',old=change&&mode==='old';
 return {id,seller:{id:seller},status:cancel?'cancelled':pending?'payment_required':'paid',date_created:time,
 last_updated:cancel?'2026-12-03T10:00:00.000Z':old?'2026-12-02T10:00:00.000Z':time,
 order_items:[{item:{id:'MLM11',variation_id:'1',seller_sku:'SKU-0'},quantity:cancel?2:1,unit_price:'18.90'}],
 currency_id:'MXN',total_amount:cancel?'37.80':'18.90',paid_amount:pending?'0.00':'18.90',
 payments:[{id:'701',status:pending?'pending':cancel?'cancelled':'approved',transaction_amount:'18.90'}]};
}
https.createServer({key:fs.readFileSync('/tls/key'),cert:fs.readFileSync('/tls/cert')},(req,res)=>{
 const url=new URL(req.url,'https://provider.contract.test');
 const reply=(status,data)=>res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(data));
 if(req.method!=='GET'||!req.headers.authorization)return reply(403,{});
 const mode=fs.readFileSync('/tls/mode','utf8').trim();
 if(mode==='down')return reply(503,{});
 if(url.pathname==='/orders/search'){
  const offset=Number(url.searchParams.get('offset')),limit=Number(url.searchParams.get('limit'));
  const rows=mode==='empty'?[]:Array.from({length:12},(_,i)=>order(String(740001+i),mode));
  return reply(200,{paging:{offset,limit,total:rows.length},results:mode==='partial'?[]:rows.slice(offset,offset+limit)});
 }
 const m=/^\/(orders|shipments)\/(7\d{5})$/.exec(url.pathname);
 if(!m)return reply(404,{});
 const data=m[1]==='orders'?order(m[2],mode):{id:m[2],sender_id:seller,status:'shipped',date_created:time,last_updated:time};
 if(mode==='hold')return setTimeout(()=>reply(200,data),1050);
 reply(200,data);
}).listen(9443,'127.0.0.1',()=>console.log('private provider ready'));

