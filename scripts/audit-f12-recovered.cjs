// Execute on an isolated recovery stack only. No content is printed.
const assert=require('node:assert/strict'),fs=require('node:fs');
const origin='http://web:3000';
async function main(){
 assert(process.env.APP_ENV==='testing'&&process.env.ML_MODE==='disabled'&&process.env.FRONTEND_TEST==='private');
 assert(process.env.F12_AUDIT==='restore');
 let cookie='';
 async function post(path,body){
  const r=await fetch(origin+'/api/'+path,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body,redirect:'error'});
  assert.equal(r.status,200);return r;
 }
 cookie=(await post('auth/login',fs.readFileSync('/account','utf8'))).headers.get('set-cookie').split(';')[0];
 try{
  const read=async data=>{
   const r=await (await post('admin/catalog',JSON.stringify(data))).json();
   assert(r.commercial===false&&r.automationAllowed===false);return r;
  };
  const sale='86019',notice=(await read({op:'workMessages',sale})).rows[0].notice;
  const message=await read({op:'replyContent',sale,notice});
  assert(message.outcome==='OK'&&message.text.length>0);
  const board=await read({op:'personalizationBoard',size:50,sort:'asc'});
  assert.equal(board.total,60);
  for(const [id,piece,source] of [['86017',12,'group'],['86018',2,'unit'],['86006',1,'common']]){
   const line=board.rows.find(r=>r.sale===id).lines[0].line;
   const result=await read({op:'pieceRead',sale:id,line,piece});
   assert(result.outcome==='OK'&&Object.values(result.effective.origin).includes(source));
  }
  const releases=await read({op:'workReleases',sale:'86016'});
  assert(releases.total===2&&releases.rows[0].current&&!releases.rows[1].current);
  const old=releases.rows[1];
  const historical=await read({op:'releaseUnits',sale:'86016',line:old.lines[0].line,release:old.id});
  assert(historical.readOnly&&historical.rows.every(u=>u.verified&&u.effective==='SUSPENDED'));
  const state=await read({op:'workStatus',sale:'86015'});
  assert(state.attempts===21&&state.released===20);
  const done=await read({op:'workStatus',sale:'86012'});
  assert(done.completed&&!done.canWork&&done.states.QUALITY_APPROVED===20);
  console.log('Decryption, composition, history and work OK');
 }finally{await post('auth/logout','{}')}
}
main().catch(e=>{console.error('Recovery check failed',e.name,e.stack.match(/recovered.cjs:\d+/)?.[0]);process.exitCode=1});
