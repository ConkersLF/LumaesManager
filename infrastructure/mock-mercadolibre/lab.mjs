import {requireOperation} from '/workspace/packages/config/dist/index.js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {instructions} from '/workspace/packages/integrations/mercadolibre/automation.mjs';
import {adapter, endpoint} from '/workspace/packages/integrations/mercadolibre/simulated.mts';

requireOperation(process.argv[2]==='reset'?'reset':'lab');
const base=endpoint(process.env);
const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url)));
const inventory=JSON.parse(await readFile(new URL('./products.json',import.meta.url)));
const date=new Date(process.env.SIM_CLOCK??'2026-11-28T12:00:00Z').toISOString();
const diagnosticText='Confirma los nombres de prueba para el grabado.';
const json=(jsonBody,status=200)=>({status,jsonBody,headers:{'Content-Type':'application/json'}});
async function admin(path,body){
  const res=await fetch(base+'/__admin/'+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:{'content-type':'application/json'},redirect:'error'});
  if(!res.ok)throw Error('WireMock '+path+' '+res.status+' '+(await res.text()).slice(0,400));
  const value=await res.text(); return value?JSON.parse(value):{};
}
async function emit(run,event='sale',number=1,resource='order',diagnostic=false){
  const payload={run,diagnostic,event:'sim-'+run+'-'+number,resource:'sim-'+resource,topic:event};
  const res=await fetch('http://api:3001/lab/events',{method:'POST',redirect:'error',headers:{'content-type':'application/json','x-lab-key':process.env.SIM_KEY},body:JSON.stringify(payload)});
  return {status:res.status,simulatedAt:new Date(Date.parse(date)+number*1000).toISOString(),...await res.json()};
}
async function exercise(s,run){
  const prefix='/sim/'+run;
  const correlation=run;
  const channel=adapter(run);
  const timeline=[];
  async function stub(method,path,response,options={}){
    const {request={},...states}=options;
    await admin('mappings',{metadata:{run,scenario:s.id},request:{method,url:prefix+path,...request},response,...states});
  }
  async function transition(path,first,last,group,method='GET'){
    const scenarioName=run+'-'+group;
    await stub(method,path,first,{scenarioName,requiredScenarioState:'Started',newScenarioState:'after'});
    await stub(method,path,last,{scenarioName,requiredScenarioState:'after'});
  }
  const state=s.sale==='pending'||s.sale==='pending-paid'?'pending':s.sale==='cancelled'?'cancelled':'paid';
  const lines=(s.lines??[[1,2]]).map(([p,units,variation='natural',listingId=inventory.products[p-1].id])=>({listingId,sku:inventory.products[p-1].sku,units,variation}));
  const automatic = !s.fault && !s.auth && !s.shipping && !['missing','incomplete','pending-paid','paid-cancelled','pack','simultaneous'].includes(s.sale) && (!s.event || ['duplicate','parallel','replay','reordered','delayed'].includes(s.event));
  const plan = await instructions(lines);
  const text = automatic ? plan.text ?? '' : diagnosticText;
  const order={id:'sim-order',status:state,lines,group:s.sale==='pack'?'sim-pack':null};
  const allowed=(state==='paid'||s.sale==='pending-paid') && s.sale!=='paid-cancelled' && !['blocked','window','reason','permission','closed'].includes(s.chat);
  const replies=(s.chat==='silence'||s.chat==='empty'?[]:(s.messages??['Alba y Bruno.'])).map((content,i)=>({id:'sim-reply-'+i,from:'buyer',text:content,date}));
  if(['image','attachment'].includes(s.chat))replies.push({from:'buyer',file:{id:'sim-file',mime:s.chat==='image'?'image/png':'text/plain'},date});
  const prior=s.chat==='prior'?replies:[];
  const history=(messages)=>json({conversation:'sim-thread',order:order.id,messages});
  const attachments = automatic ? plan.attachments : undefined;
  const receipt={text,...(attachments ? {attachments:attachments.map(({id,filename,mimeType})=>({id,filename,mimeType}))} : {}),from:'seller',order:order.id,conversation:'sim-thread',date,attempt:1,correlation,result:'accepted'};
  await stub('GET','/catalog',json(inventory.products));
  let sale=json(order);
  if(s.sale==='missing')sale=json({error:'missing'},404);
  if(s.sale==='incomplete'||s.fault==='incomplete')sale=json({id:order.id});
  if(/^\d+$/.test(s.fault??'')){
    sale=json({error:'fixture'},Number(s.fault));
    if(s.fault==='429')sale.headers['Retry-After']='1';
  }
  if(s.fault==='invalid-json')sale={status:200,body:'{'};
  if(s.fault==='timeout'||s.fault==='latency')sale.fixedDelayMilliseconds=s.fault==='timeout'?1500:65;
  if(s.fault==='disconnect')sale={fault:'CONNECTION_RESET_BY_PEER'};
  if(['pending-paid','paid-cancelled'].includes(s.sale)){
    await transition('/sale',sale,json({...order,status:s.sale==='pending-paid'?'paid':'cancelled'}),'sale');
  }else if(s.fault==='temporary')await transition('/sale',json({},503),sale,'recovery');
  else await stub('GET','/sale',sale);
  await stub('GET','/eligibility',json({allowed,reason:allowed?'fixture-allowed':(s.chat??state)}));
  const scenarioName=run+'-conversation';
  await stub('GET','/history',history(prior),{scenarioName,requiredScenarioState:'Started'});
  await stub('POST','/messages',s.rejectGuide?json({error:'attachment'},415):!allowed?json({error:'restricted'},403):s.send==='not-accepted'?{fault:'CONNECTION_RESET_BY_PEER'}:s.send==='accepted-lost'?{...json({accepted:true}),fixedDelayMilliseconds:1600}:json({accepted:true}),{
    scenarioName,requiredScenarioState:'Started',...(allowed&&!s.rejectGuide&&s.send!=='not-accepted'?{newScenarioState:'accepted'}:{}),
    request:{bodyPatterns:[{equalToJson:JSON.stringify(attachments ? {text,attachments} : {text})}]}
  });
  await stub('GET','/history',history([...prior,receipt,...(prior.length?[]:replies)]),{scenarioName,requiredScenarioState:'accepted'});
  if(s.sale==='simultaneous'||s.sale==='pack'){
    const count=s.sale==='pack'?2:3;
    for(let i=1;i<=count;i++)await stub('GET','/orders/'+i,json({...order,id:'sim-order-'+i}));
    if(s.sale==='pack')await stub('GET','/pack',json({id:'sim-pack',orders:['sim-order-1','sim-order-2']}));
  }
  if(s.chat==='attachment'||s.chat==='image'){
    await stub('GET','/files/sim-file',s.chat==='attachment'?{status:200,body:'DISEÑO FICTICIO',headers:{'Content-Type':'text/plain'}}:{status:200,base64Body:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=',headers:{'Content-Type':'image/png'}});
  }
  const raw=async(path,method='GET')=>fetch(base+prefix+path,{method,redirect:'error',headers:{'x-correlation-id':run}});
  if(s.sale==='simultaneous'||s.sale==='pack'){
    const count=s.sale==='pack'?2:3;
    const orders=await Promise.all(Array.from({length:count},async(_,i)=>(await raw('/orders/'+(i+1))).json()));
    assert.equal(new Set(orders.map(o=>o.id)).size,count);
    if(s.sale==='pack')assert.deepEqual((await (await raw('/pack')).json()).orders,orders.map(o=>o.id));
    timeline.push({orders});
  }
  if(s.chat==='attachment'||s.chat==='image')assert.ok((await (await raw('/files/sim-file')).arrayBuffer()).byteLength>0);
    if(s.auth==='revoked'){
    await transition('/auth/session',json({active:true}),json({active:false},401),'revocation');
    assert.equal((await raw('/auth/session')).status,200);
    assert.equal((await raw('/auth/session')).status,401);
  }
  if(s.auth){
    const status=({'invalid-refresh':401,'invalid-credentials':401,expired:401,revoked:401,forbidden:403,'refresh-error':500})[s.auth]??200;
    const refresh=s.auth.includes('refresh')||s.auth==='expired';
    const path=refresh?'/auth/refresh':'/auth/access';
    if(s.auth==='expired'){await stub('GET','/auth/access',json({},401));assert.equal((await raw('/auth/access')).status,401)}
    const code=s.auth==='expired'?200:status;
    await stub('POST',path,json(code===200?{access:'fixture-only',refresh:'fixture-refresh'}:{error:s.auth},code),{request:{headers:{'X-Fixture-Token':{equalTo:'fixture-'+s.auth}}}});
    const res=await fetch(base+prefix+path,{method:'POST',headers:{'X-Fixture-Token':'fixture-'+s.auth},redirect:'error'});
    assert.equal(res.status,code);
    if(code===200){
      const tokens=await res.json();
      assert.equal(tokens.refresh,'fixture-refresh');
      await stub('GET','/identity',json({seller:'sim-seller'}),{request:{headers:{Authorization:{equalTo:'Bearer '+tokens.access}}}});
      const identity=await fetch(base+prefix+'/identity',{headers:{Authorization:'Bearer '+tokens.access},redirect:'error'});
      assert.equal((await identity.json()).seller,'sim-seller');
    }
    timeline.push({auth:s.auth,status:res.status});
  }
  if(s.shipping){
    const deadline=new Date(Date.parse(date)+(s.shipping==='overdue'?-1:1)*3600000).toISOString();
    const ship={order:order.id,status:s.shipping,deadline};
    if(s.shipping==='changed')await transition('/shipment',json(ship),json({...ship,deadline:date}),'shipping');
    else await stub('GET','/shipment',json(ship,s.shipping==='unavailable'?503:200));
    const res=await raw('/shipment'); assert.equal(res.status,s.shipping==='unavailable'?503:200);
    timeline.push({shipment:await res.json()});
    if(s.shipping==='changed')assert.equal((await (await raw('/shipment')).json()).deadline,date);
  }
  const topic=['message','listing','shipment'].includes(s.event)?s.event:'sale';
  if(s.event==='lost')timeline.push({omitted:true});
  else if(s.event==='incomplete')assert.equal((await emit(run,'invalid')).status,400);
  else{
    const indices=s.event==='reordered'?[2,1]:['duplicate','replay'].includes(s.event)?[1,1]:s.event==='parallel'||s.sale==='simultaneous'?[1,2,3]:[1];
    if(s.event==='delayed')await sleep(80);
    const send=i=>emit(run,topic,i,s.event==='missing'?'absent':s.sale==='simultaneous'?'order-'+i:'order',!automatic);
    const arrivals=[];
    if(s.event==='parallel'||s.sale==='simultaneous')arrivals.push(...await Promise.all(indices.map(send)));
    else for(const i of indices)arrivals.push(await send(i));
    for(const r of arrivals)assert.equal(r.status,201);
    if(s.event==='reordered')assert.deepEqual(arrivals.map(r=>r.event.split('-').at(-1)),['2','1']);
    if(indices[0]===indices[1])assert.equal(arrivals[0].receipt,arrivals[1].receipt);
    if(s.event==='missing')assert.equal((await raw('/orders/absent')).status,404);
    timeline.push({arrivals});
    if (automatic) {
      for (const arrival of arrivals) {
        let result;
        for (let i=0;i<120;i++) {
          const res=await fetch('http://api:3001/lab/events/'+arrival.job+'/result',{redirect:'error',headers:{'x-lab-key':process.env.SIM_KEY}});
          if(!res.ok) throw Error('No se pudo consultar la automatización');
          result=await res.json();
          if(result.state==='completed' || result.state==='failed') break;
          await sleep(60);
        }
        assert.equal(result.state,'completed');
        const expected = state !== 'paid' ? 'unpaid' : !plan.text ? plan.status : !allowed ? 'restricted' : prior.length ? 'prior' : s.rejectGuide ? 'rejected' : s.send ? 'uncertain' : 'accepted';
        // Parallel notifications can observe an in-flight reservation before its acknowledgement.
        if (arrivals.length === 1 || result.outcome.status !== 'uncertain') assert.equal(result.outcome.status,expected);
        timeline.push({automation:result.outcome.status});
      }
    }
  }
  const failure=s.sale==='missing'?404:s.sale==='incomplete'||['incomplete','invalid-json'].includes(s.fault)?422:['timeout','disconnect'].includes(s.fault)?0:Number(s.fault)||0;
  if(s.fault==='temporary')await assert.rejects(channel.sale(),{status:503});
  if(s.sale==='missing'||s.sale==='incomplete'||(s.fault&&!['temporary','latency'].includes(s.fault))){
    await assert.rejects(channel.sale(),{status:failure});return {run,scenario:s.id,timeline,expectedError:failure};
  }
  const actual=await channel.sale();assert.deepEqual(actual,order);timeline.push({order:actual,products:actual.lines.map(l=>inventory.products.find(p=>p.sku===l.sku)),personalization:plan.personalization});
  if(['pending-paid','paid-cancelled'].includes(s.sale))timeline.push({changed:await channel.sale()});
  const policy=await channel.eligibility();assert.equal(policy.allowed,allowed);timeline.push({policy});
  if (automatic) {
    const final = await channel.history();
    const expectedPosts = state==='paid' && allowed && plan.text && !prior.length ? 1 : 0;
    if (expectedPosts && !s.send && !s.rejectGuide) assert.ok(timeline.some(step=>step.automation==='accepted'));
    const journal = await admin('requests/count',{method:'POST',url:prefix+'/messages'});
    assert.equal(journal.count,expectedPosts);
    if(s.rejectGuide || !expectedPosts) assert.equal(final.messages.filter(m=>m.from==='seller').length,0);
    if(expectedPosts && !s.rejectGuide && s.send!=='not-accepted') assert.equal(final.messages[0].text,text);
    if(s.id==='auto-mixto') {
      assert.match(text,/los 2 nombres/);
      assert.equal(final.messages[0].attachments.length,1);
      assert.doesNotMatch(text,/posavasos/i);
    }
    if(s.id==='guias-mixtas') assert.deepEqual(final.messages[0].attachments.map(a=>a.id),['sim-listing-1-v1','sim-listing-3-v1']);
    if(s.send) timeline.push({uncertain:true});
    timeline.push(final);
    return {run,scenario:s.id,timeline};
  }
  assert.deepEqual((await channel.history()).messages,prior);
  if(!allowed||s.send)await assert.rejects(channel.send(text),{status:allowed?0:403});
  else if(!prior.length)assert.equal((await channel.send(text)).accepted,true);
  if (allowed && s.send) timeline.push({uncertain:true});
  const final=await channel.history();
  assert.equal(final.messages.filter(m=>m.from==='seller').length,allowed&&!prior.length&&s.send!=='not-accepted'?1:0);
  if(allowed&&!prior.length&&s.send!=='not-accepted')assert.deepEqual(final.messages.slice(1),replies);
  timeline.push(final);return {run,scenario:s.id,timeline};
}
const [action='list',arg]=process.argv.slice(2);
if(action==='list')console.log(catalog.map(s=>s.id+' · '+s.name).join('\n'));
else if(action==='requests')console.log(JSON.stringify((await admin('requests')).requests.map(x=>({url:x.request.url,status:x.response?.status??x.responseDefinition?.status,method:x.request.method,matched:x.wasMatched,run:x.stubMapping?.metadata?.run,ms:x.timing?.totalTime??x.timing?.processTime,delayMs:x.timing?.addedDelay})),null,2));
else if(action==='history')console.log(JSON.stringify(await adapter(arg).history(),null,2));
else if(action==='emit'){if(!/^[a-zA-Z0-9-]{1,75}$/.test(arg??''))throw Error('Run inválido');console.log(await emit(arg))}
else if(action==='reset'){await admin('reset',{});console.log('WireMock reiniciado; recibos de PostgreSQL conservados')}
else if(action==='run'||action==='test'){
  for(const unsafe of [{SIM_BASE_URL:'https://api.mercadolibre.com'},{APP_ENV:'production'},{ML_MODE:'real'}])assert.throws(()=>adapter('guard',{...process.env,...unsafe}));
    const ids=(arg??'').split('+');
  const parts=ids.map(id=>catalog.find(s=>s.id===id));
  if(action==='run' && (parts.some(p=>!p)||new Set(parts.map(p=>p?.category)).size!==parts.length))throw Error('Seleccione un escenario existente por categoría');
  const selected=action==='test'?catalog:[{...Object.assign({},...parts),id:ids.join('-')}];
  
  for(const s of selected){const result=await exercise(s,s.id.slice(0,32)+'-'+randomUUID());console.log(action==='test'?'PASS '+s.id:JSON.stringify(result,null,2))}
}else throw Error('Acción desconocida');
