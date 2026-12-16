const fs=require('node:fs'),crypto=require('node:crypto');
const dir='/run/engraving/',keys=['active','alias','content-v1','integrity'];
const init=process.argv[2]==='init';
if(init){
 if(fs.readdirSync(dir).length||fs.existsSync('/output/custody.check'))throw Error('Existing custody');
 for(const k of keys){
  fs.writeFileSync(dir+k,k==='active'?'content-v1':crypto.randomBytes(32),{mode:0o400,flag:'wx'});
  fs.chownSync(dir+k,1000,1000);
 }
}
const hash=crypto.createHash('sha256');
for(const k of keys){
 const s=fs.lstatSync(dir+k);
 if(!s.isFile()||s.uid!==1000||s.nlink!==1||(s.mode&0o777)!==0o400||s.size!==(k==='active'?10:32))throw Error('Custody');
 hash.update(fs.readFileSync(dir+k));
}
const seal=hash.digest();
if(init){fs.writeFileSync('/output/custody.check',seal,{flag:'wx',mode:0o600});fs.chownSync('/output/custody.check',1000,1000)}
else if(!crypto.timingSafeEqual(seal,fs.readFileSync('/expected')))throw Error('Custody');

