const fs=require('fs'),assert=require('assert/strict');
const origin='http://web:3000',mode=process.argv[2];
async function main(){
 assert(process.env.APP_ENV==='testing'&&process.env.ML_MODE==='disabled');
 let cookie='';
 async function post(body,path='admin/operational'){
  const res=await fetch(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error'});
  if(res.status!==200)throw Error((body.op||path)+' '+res.status);
  if(path==='auth/login')cookie=res.headers.get('set-cookie').split(';')[0];
  return res.json().catch(()=>null);
 }
 await post(JSON.parse(fs.readFileSync('/account','utf8')),'auth/login');
 try{
  const s=await post({op:'status',page:1});
  let expected=s.revision;
  if(mode==='revoke-held'){
   // Test-only barrier in this controller. No marker in the service volume.
   fs.writeFileSync('/tmp/ready','1',{flag:'wx'});
   const end=Date.now()+45000;
   while(!fs.existsSync('/tmp/commit-cut')){
    if(Date.now()>end)throw Error('timeout');
    await new Promise(resolve=>setTimeout(resolve,10));
   }
  }
  if(mode==='revoke'||mode==='revoke-held'){
   if(s.rows[0]?.revoked===null)await post({op:'revoke',expected,reason:'OWNER_STOP'});
   console.log('revoked');return;
  }
  assert(['grant','short'].includes(mode));
  assert(s.rows[0]?.revoked!==null);
  expected=(await post({op:'register',expected})).revision;
  const capabilities=['RECEIPT','SALES_DISPATCH','SALES_CONSUME','SALES_READ','SALES_SYNC','SALES_RECONCILE','SALES_RECOVER'];
  const result=await post({op:'salesGrant',capabilities,expected,reason:'PRIVATE_REVIEW',minutes:mode==='short'?1:60});
  assert(result.revision===expected+1);
  fs.writeFileSync('/ipc/grant',JSON.stringify({version:result.revision,scope:s.scope}));
  console.log('explicit private grant',result.revision);
 }finally{await post({},'auth/logout')}
}
main().catch(e=>{console.log('admin failure',/^[a-zA-Z/]+ \d+$/.test(e.message)?e.message:e.name);process.exitCode=1});
