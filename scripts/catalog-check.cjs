// Private post-seed integration test. Only run on a disposable audit database.
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const origin='http://web:3000';
async function main(){
  const login=await fetch(origin+'/api/auth/login',{method:'POST',redirect:'error',
    headers:{origin,'content-type':'application/json'},body:fs.readFileSync('/account','utf8')});
  assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  async function call(data,status=200,extra={}){
    const r=await fetch(origin+'/api/admin/catalog',{method:'POST',redirect:'error',
      headers:{origin,cookie,'content-type':'application/json',...extra},body:JSON.stringify(data)});
    assert.equal(r.status,status);
    assert.match(r.headers.get('cache-control'),/no-store/);
    const value=await r.json();
    if(status===200){
      assert.equal(value.automationAllowed,false);
      assert.equal(value.commercial,false);
      assert(!/"(access|refresh|digest|password|buyer|address|seller|generation|connectionId|businessId)":/.test(JSON.stringify(value)));
    }
    return value;
  }
  await call({op:'install'},403,{origin:'http://other.test'});
  await call({op:'install'},403,{'x-seller':'1'});
  await call({op:'install',businessId:'1'},400);
  await call({op:'install'});
  const items=await call({op:'list'});
  assert.equal(items.products.length,19);
  assert.equal(items.conflicts.length,1);
  const page=await call({op:'sendPage',size:1});
  assert.equal(page.consumer,'unknown');
  assert.equal(page.interlock,'unknown');
  assert(page.total>=4);
  assert.equal(page.rows.length,1);
  const {orders,id}=page.rows[0];
  const detail=await call({op:'orderPersonalization',sale:orders[0]});
  assert(detail.requests.some(r=>r.sends.some(s=>s.row.id===id)));
  assert.equal((await call({op:'orderPersonalization',sale:'9007199254740993126'})).total,0);
  const list=await call({op:'templateList'});
  assert.equal(list.total,5);
  await call({op:'templateDetail',id:list.current});
  const subset=await call({op:'catalogPage',configuration:'active',classification:'engraving',size:2});
  await call({op:'templatePreview',id:list.current,lines:[{product:subset.products[0].id,quantity:'20'}]});
  await call({op:'sendPage',generation:randomUUID()},400);
  await call({op:'sendPage',page:-1},400);
  await call({op:'sendPage'},403,{'sec-fetch-site':'cross-site'});
  await call({op:'templateCreate',body:'x'.repeat(4100)},413);
  await call({op:'sendPage'},401,{cookie:''});
  await call({op:'resume'},400);
  console.log('PASS F115 BFF');

  const preview={op:'preview',item:'MLM105',variation:'5',quantity:'20'};
  const product=items.products.find(p=>p.item===preview.item&&p.variation===preview.variation);
  const previous=items.history.find(h=>h.product===product.id&&h.current);
  const edit={op:'revise',request:randomUUID(),product:product.id,expected:previous?.version??0,
    kind:'engraving',design:'logo',active:true,reason:'Prueba controlada',additional:true};
  const change=await call(edit);
  assert.deepEqual(await call(edit),change);
  await call({...edit,request:randomUUID()},409);
  assert.equal((await call(preview)).line.classification,'engraving');
  await call({...edit,request:randomUUID(),expected:change.version,active:false});
  assert.equal((await call(preview)).line.reason,'inactive');
  const request=randomUUID();
  const evaluation=await call({op:'evaluate',orders:['9007199254740993123'],request});
  assert(evaluation.lines.length>0);
  assert.deepEqual(await call({op:'history',request}),evaluation);
  await call({op:'evaluate',orders:['1'],request:randomUUID()},404);
  const summary=await call({op:'sendSummary'});
  assert.equal(summary.consumer,'unknown');
  assert.equal(summary.interlock,'unknown');
  await call({op:'sendHistory',id:randomUUID()},404);
  await call({op:'sendSummary',seller:'1'},400);
  await call({op:'sendSummary'},403,{origin:'http://other.test'});
  await call({op:'send',request},400);
  console.log('PASS F113 BFF');
  const out=await fetch(origin+'/api/auth/logout',{method:'POST',headers:{origin,cookie},redirect:'error'});
  assert.equal(out.status,200);
  await call({op:'list'},401);
  console.log('PASS catalog BFF install list preview revise deactivate replay evaluate history CSRF scope logout');
}
main().catch(e=>{console.error('FAIL catalog BFF',e.code,e.stack?.match(/catalog-check.cjs:\d+/)?.[0],typeof e.actual==='number'?e.actual:'');process.exitCode=1});
