if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled')throw Error('testing only');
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
    if(r.status!==status)console.log(data.op,status,r.status);assert.equal(r.status,status);
    assert.match(r.headers.get('cache-control'),/no-store/);
    const value=await r.json();
    if(status===200){
      assert.equal(value.automationAllowed,false);
      assert.equal(value.commercial,false);
      assert(!/"(access|refresh|digest|password|buyer|address|seller|generation|connectionId|businessId)":/.test(JSON.stringify(value)));
    }
    return value;
  }
  const page=await call({op:'replyPage'});
  assert.equal(page.total,0);
  assert.equal(page.complete,false);
  await call({op:'replyPage',seller:'99'},400);
  await call({op:'replyPage',notice:randomUUID()},404);
  await call({op:'replyPage'},403,{origin:'http://other.test'});
  const sale='9007199254740993123';
  await call({op:'pieceList',sale});
  await call({op:'replyContent',sale,notice:randomUUID()},404);
  await call({op:'pieceRead',sale,line:randomUUID()},404);
  await call({op:'pieceList',sale,seller:'1'},400);
  await call({op:'pieceSave',sale},403,{origin:'http://other.test'});
  await call({op:'pieceList',sale},401,{cookie:''});
  const p=await call({op:'assessmentPreview',sale});
  assert.equal(p.approved,false);
  assert.equal(p.production,false);
  assert.equal((await call({op:'assessmentHistory',sale})).total,0);
  await call({op:'assessmentSave',sale,expected:'bad'},409);
  await call({op:'assessmentSave',sale,expected:p.fingerprint});
  assert.equal((await call({op:'assessmentHistory',sale})).total,1);
  await call({op:'assessmentCurrent',sale,seller:'1'},400);
  await call({op:'assessmentUnits',sale,line:randomUUID()},404);
  await call({op:'assessmentSave',sale},403,{origin:'http://other.test'});
  await call({op:'assessmentCurrent',sale},401,{cookie:''});
  const w=await call({op:'workStatus',sale});
  assert.equal(w.canWork,false);
  const input={op:'workApply',sale,action:'CORRECT',reason:'DATE',fields:['date'],expected:w.version,fingerprint:w.fingerprint,request:randomUUID()};
  await call(input,403,{origin:'http://other.test'});
  await call({op:'workStatus',sale,seller:'1'},400);
  assert.equal((await call(input)).replay,false);
  assert.equal((await call(input)).replay,true);
  assert.equal((await call({op:'workHistory',sale})).total,1);
  await call({op:'workUnits',sale,line:randomUUID()},404);
  await call({...input,request:randomUUID()},409);
  await call({op:'pieceHistory',sale,line:randomUUID()},404);
  await call({op:'workMessages',sale});
  await call({op:'replyFiles',sale,notice:randomUUID()},404);
  await call({op:'piecePreview',sale,line:randomUUID()},404);
  await call({op:'pieceSave',sale,line:randomUUID()},404);
  await call({op:'workStatus',sale,size:51},400);
  await call({op:'workStatus',sale:1},400);
  await call({op:'workStatus',sale,padding:'a'.repeat(4096)},413);
  const out=await fetch(origin+'/api/auth/logout',{method:'POST',headers:{origin,cookie},redirect:'error'});
  assert.equal(out.status,200);
  await call({op:'replyPage'},401);await call({op:'pieceList',sale},401);
  await call({op:'assessmentCurrent',sale},401);
  await call({op:'workStatus',sale},401);
  console.log('BFF 200 400 404 403 401 OK');
}
main().catch(e=>{console.error('failure',e.name,e.code);process.exitCode=1});
