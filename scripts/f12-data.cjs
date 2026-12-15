const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async({api,db,market,actor,submit,replies,b,ok})=>{
 assert(process.env.F126==='private'&&process.env.APP_ENV==='testing'&&process.env.ML_MODE==='disabled');
 const context=await market.salesContext(actor),scope=api('./dist/market/sales').scopeOf(context);
 const ring=api('./dist/market/custody').loadRing();
 assert(ring?.keys.has(ring.active));
 const run=async input=>{
  try{return await api('./dist/market/catalog').catalog(db,context,actor.digest,input,ring)}
  catch(e){console.log('Fixture',input.op,input.action,input.sale,e.status);throw e}
 };
 await run({op:'install'});
 for(const i of [4,5]){
  const p=await db.catalogProduct.findFirstOrThrow({where:{scope,item:'MLM10'+i,variation:String(i)}});
  await run({op:'revise',product:p.id,slot:1,kind:'engraving',active:true,design:'text',additional:true,expected:i===5?0:1,reason:'Fixture',request:randomUUID()});
 }
 for(let n=1;n<=60;n++){
  const i=n===4?9:n===5?6:n===2||n===3||n===18?2:n>20?[1,2,3,4,5,8][n%6]:1;
  const sale=String(86000+n),pack='8'+sale,time=new Date(Date.now()-60000).toISOString(),quantity=n===20?500:20;
  const amount=String(quantity*5)+'.00';
  await submit({id:sale,seller:{id:b.seller},status:n===13?'cancelled':'paid',date_created:time,last_updated:time,pack_id:pack,
   order_items:[{item:{id:'MLM10'+i,variation_id:String(i),...(i===1?{seller_sku:'BAMBU-1'}:{})},quantity,unit_price:'5.00'}],
   currency_id:'MXN',total_amount:amount,paid_amount:amount,
   payments:[{id:String(700+n),status:'approved',transaction_amount:amount,currency_id:'MXN',date_approved:time}]});
  if([1,4,5,13,20].includes(n)||n>20)continue;
  const evaluation=randomUUID(),line=(await run({op:'evaluate',orders:[sale],request:evaluation})).lines[0].id;
  const preview=async()=>run({op:'assessmentPreview',sale});
  const row=(await preview()).rows[0];
  if(!row.requirementVersion)await run({op:'pieceRequirements',sale,rule:row.rule,expected:0,alternatives:[[i===2?'name':'phrase']],exclusions:[]});
  const common={phrase:'Serie de ensayo'};
  const units=Array.from({length:n===18?20:15},(_,k)=>({piece:k+1,fields:{name:'Árbol '+k}}));
  const plan=i===2?{units,...(n===3?{common}:{})}:n===17?{groups:[{from:1,to:10,fields:common},{from:11,to:20,fields:{phrase:'Grupo dos'}}]}:{common};
  const save={op:'pieceSave',sale,line,evaluation,expected:0,reason:'Ensayo',plan};
  assert.equal((await run(save)).outcome,'OK');
  if(n===19){
   const epoch=randomUUID(),file='/tmp/'+epoch;
   fs.writeFileSync(file,epoch,{flag:'wx'});
   const gate=new (api('./dist/market/network').Interlock)({binding:b,connectionId:context.connectionId,generation:context.generation,
    mode:'simulation',approved:true,epoch,permissions:['orders','messages'],allow:['orders','messages','dispatch','consume','receive']},file);
   const buyer='9007199254740993111',conversation='fixture-chat-'+pack,external=randomUUID().replaceAll('-','');
   const reader=await api('./dist/market/replies').ReplyFlow.open(db,market,actor,gate,ring,()=>({pack,conversation,buyer,members:[sale],complete:true}));
   const date=new Date().toISOString();
   const notice=await reader.receive({id:randomUUID(),topic:'messages',resource:external,actions:['created'],sent:date,user_id:b.seller,application_id:b.application},'created');
   const ticket=(await reader.reserve()).find(t=>t.id===notice);
   replies.push(ok({paging:{offset:0,limit:10,total:1},pack_id:pack,conversation_status:{status:'active',path:'/packs/'+pack+'/sellers/'+b.seller+'/conversations/agent'},
    messages:[{id:external,conversation_id:conversation,from:{user_id:buyer},to:{user_id:b.seller},message_date:{created:date},text:'Diseño de prueba',
     attachments:[{id:'sample',name:'archivo.png',type:'image/png',size:128}]}]}));
   assert(await reader.consume(ticket));
  }
  const record=async()=>run({op:'assessmentSave',sale,expected:(await preview()).fingerprint});
  await record();
  const apply=async(action,extra={})=>{
   const {version,fingerprint}=await run({op:'workStatus',sale});
   const batch=['PREPARE','START','ENGRAVE','VERIFY','INCIDENT','REPLACE'].includes(action);
   await run({op:'workApply',sale,action,request:randomUUID(),expected:version,fingerprint,reason:'CHECKED',
    ...(batch?{line,ranges:[[1,20]],count:20}:{}),...(action==='APPROVE'?{human:true}:{}),...extra});
  };
  if(n<7||n>16)continue;
  for(const action of ['APPROVE','RELEASE','PREPARE','START','ENGRAVE','VERIFY','FINISH'].slice(0,({7:1,8:2,9:4,10:4,11:5,12:7,14:3,15:5,16:6})[n]))await apply(action);
  if(n===10||n===15){
   await apply('INCIDENT',{reason:'DEFECT',ranges:[[1,1]],count:1});
   if(n===15)await apply('REPLACE',{ranges:[[1,1]],count:1});
  }
  if(n===11)await apply('SUSPEND',{reason:'DESIGN'});
  if(n===16){
   await run({...save,expected:1,plan:{common:{phrase:'Cambio sintético'}}});
   await record();await apply('APPROVE',{restart:true});await apply('RELEASE');
  }
 }
};
