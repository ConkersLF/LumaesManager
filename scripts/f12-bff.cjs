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
      assert(!/"(access|refresh|digest|password|buyer|address|seller|generation|connectionId|businessId)":/.test(JSON.stringify(value,(k,v)=>k==='digest'&&v===null?undefined:v)));
    }
    return value;
  }
  if(['empty','exceptions'].includes(process.argv[2])){
   const board=await call({op:'personalizationBoard'});
   assert.equal(board.total,process.argv[2]==='empty'?0:54);
   assert.equal((await fetch(origin+'/api/auth/logout',{method:'POST',headers:{origin,cookie}})).status,200);
   console.log('profile',process.argv[2],board.total);return;
  }
  if(process.argv[2]==='pieces'){
   const op='personalizationBoard';
   const a=await call({op,size:50}),b=await call({op,page:2,size:50});
   const rows=[...a.rows,...b.rows];
   console.log('Board',a.total,a.rows.length,b.rows.length,JSON.stringify(a.indicators));
   console.log('Categories',rows.filter(r=>Number(r.sale)<=86020).map(r=>r.sale.slice(-2)+'='+r.category).sort().join(' '));
   assert.equal(a.total,60);assert.equal(new Set(rows.map(r=>r.sale)).size,60);
   assert.deepEqual(a.indicators,b.indicators);
   assert(!/"(sealed|plan|text|witness|fingerprint)":/.test(JSON.stringify(rows)));
   const row=n=>rows.find(r=>r.sale===String(86000+n));
   for(const [n,state] of Object.entries({1:'WAITING',2:'PARTIAL',3:'INCOMPLETE',4:'STANDARD',5:'REVIEW',6:'READY',7:'APPROVED',8:'RELEASED',9:'ENGRAVING',10:'INCIDENT',11:'SUSPENDED',12:'COMPLETED',13:'CANCELLED',14:'PREPARING',15:'QUALITY',16:'RELEASED'})){
    if(row(+n).category!==state)console.log('Category mismatch',n,row(+n).reasons);
    assert.equal(row(+n).category,state);
   }
   assert.equal(row(2).assigned,15);assert.equal(row(3).coverage,100);assert.equal(row(3).sufficiency,75);
   assert.equal(row(4).eligible,0);assert.equal(row(11).physical.ENGRAVED,20);assert.equal(row(15).eligible,20);
   assert.equal(row(10).inProduction,true);assert.equal(row(19).pendingMessage,true);
   const combined=await call({op,filters:{incident:true,production:'INCIDENT',item:'MLM101',sku:'BAMBU-1',status:'paid'}});
   assert.equal(combined.total,1);assert.equal(combined.indicators.incidents,1);
   assert.equal((await call({op,filters:{to:'2000-01-01T00:00:00.000Z'}})).total,0);
   await call({op,filters:{buyer:'1'}},400);await call({op,size:51},400);
   await call({op},403,{origin:'http://other.test'});await call({op},401,{cookie:''});
   const sale=row(16).sale,history=await call({op:'workReleases',sale});
   assert.equal(history.total,2);
   const old=history.rows[1],detail={op:'releaseUnits',sale,release:old.id,line:old.lines[0].line,from:2,to:7,size:3};
   const result=await call(detail);
   assert(result.readOnly&&!result.selected.current&&result.rows.every(x=>x.verified&&x.effective==='SUSPENDED'));
   await call({...detail,sale:row(12).sale},404);
   assert.equal((await call({op:'pieceRead',sale,line:detail.line,piece:3})).outcome,'OK');
   const message=row(19).sale,notice=(await call({op:'workMessages',sale:message})).rows[0].notice;
   assert.equal((await call({op:'replyContent',sale:message,notice})).outcome,'OK');
   const files=(await call({op:'replyFiles',sale:message,notice})).files;
   assert(files.length&&!files[0].verified);
   const target=row(20).sale,evaluation=randomUUID();
   const line=(await call({op:'evaluate',request:evaluation,orders:[target]})).lines[0].id;
   for(const count of [20,50,100,500]){
    const input={op:'piecePreview',sale:target,evaluation,line,expected:0,reason:'Ensayo',plan:{},column:'name',
     list:Array.from({length:count},(_,i)=>'Árbol '+i).join('\n')};
    const size=Buffer.byteLength(JSON.stringify(input));
    const preview=await call(input,size>4096?413:200);
    if(size>4096){console.log('UTF8',count,size,413);continue}
    assert.equal(preview.assigned,count);
    const save={...input,op:'pieceSave',confirm:preview.confirm};
    console.log('UTF8',count,size,Buffer.byteLength(JSON.stringify(save)));
    await call({...save,list:input.list.replace('Á','É')},409);
   }
   assert.equal((await call({op:'pieceList',sale:target})).rows.length,0);
   assert.equal((await fetch(origin+'/api/auth/logout',{method:'POST',headers:{origin,cookie}})).status,200);
   await call({op},401);
   console.log('F126 BFF OK');return;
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
