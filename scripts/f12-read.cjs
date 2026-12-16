const fs=require('node:fs'),assert=require('node:assert/strict');
const origin='http://web:3000';
async function main(){
 assert(process.env.APP_ENV==='testing'&&process.env.ML_MODE==='disabled'&&process.env.FRONTEND_TEST==='private');
 let cookie='';
 async function post(path,body){
  const res=await fetch(origin+'/api/'+path,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body,redirect:'error'});
  assert.equal(res.status,200);return res;
 }
 cookie=(await post('auth/login',fs.readFileSync('/account','utf8'))).headers.get('set-cookie').split(';')[0];
 try{
  const read=async data=>{
   const r=await (await post('admin/catalog',JSON.stringify(data))).json();
   assert(r.commercial===false&&r.automationAllowed===false);return r;
  };
  const a=await read({op:'personalizationBoard',filters:{sale:'86017'}});
  assert.equal((await read({op:'personalizationBoard'})).total,60);
  assert.equal((await read({op:'pieceRead',sale:'86017',line:a.rows[0].lines[0].line})).outcome,'OK');
  const sale='86019',notice=(await read({op:'workMessages',sale})).rows[0].notice;
  assert.equal((await read({op:'replyContent',sale,notice})).outcome,'OK');
  console.log('60 ventas F12 | Instrucciones y mensaje accesibles');
 }finally{await post('auth/logout','{}')}
}
main().catch(e=>{console.error('F12: revisar sesión, vigencia del perfil y custodia.',e.name,Number.isInteger(e.actual)?e.actual:'');process.exitCode=1});

