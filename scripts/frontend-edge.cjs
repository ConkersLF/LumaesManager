// Dedicated loopback TLS ingress. Only the Next service is addressable.
const https=require('node:https'),http=require('node:http'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {X509Certificate,createHash}=require('node:crypto');
if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled')process.exit(1);
const port=process.env.F12_PORT;
if(port&&!/^34[5-9][0-9]$/.test(port))throw Error('port');
const name=port?'__Host-f12local':'__Host-ui102';
const host='127.0.0.1:'+(port||'3447'),origin='https://'+host;
execFileSync('openssl',['req','-newkey','rsa:2048','-nodes','-x509','-days','2','-subj','/CN=127.0.0.1',
 '-addext','subjectAltName=IP:127.0.0.1','-keyout','/dev/shm/key','-out','/dev/shm/cert'],{stdio:'ignore'});
const cert=fs.readFileSync('/dev/shm/cert'),key=fs.readFileSync('/dev/shm/key');
const pub=new X509Certificate(cert).publicKey.export({type:'spki',format:'der'});
fs.writeFileSync('/dev/shm/pin',createHash('sha256').update(pub).digest('base64'));
https.createServer({key,cert,minVersion:'TLSv1.2'},(req,res)=>{
 const h=req.headers;
 if(h.host!==host||!/^\/(?![/\\])/.test(req.url)||!['GET','POST','HEAD'].includes(req.method)||
   (h.origin&&h.origin!==origin)||(req.method==='POST'&&h.origin!==origin)||
   (h['sec-fetch-site']&&!['same-origin','none'].includes(h['sec-fetch-site']))){
   res.writeHead(403);return res.end();
 }
 const headers={host:'web:3000'};
 for(const k of ['accept','content-type','sec-fetch-site','rsc','next-router-state-tree','next-router-prefetch','next-url']){
   if(h[k])headers[k]=h[k];
 }
 if(req.method==='POST'&&h['content-length']!==undefined)headers['content-length']=h['content-length'];
 if(h.origin)headers.origin='http://web:3000';
 const cookies=(h.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'=')&&/^[\w-]{43}$/.test(x.slice(name.length+1)));
 if(cookies.length===1)headers.cookie=cookies[0].replace(name+'=','lumaes_session=');
 const relay=http.request({hostname:'web',port:3000,path:req.url,method:req.method,headers,timeout:15000},up=>{
   const out={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-frame-options':'DENY'};
   for(const k of ['content-type','content-encoding','content-security-policy','vary','x-content-type-options'])if(up.headers[k])out[k]=up.headers[k];
   const location=up.headers.location;
   if(location&&/^\/(?![/\\])/.test(location))out.location=location;
   const cookie=up.headers['set-cookie']?.find(x=>x.startsWith('lumaes_session='));
   if(cookie)out['set-cookie']=cookie.replace('lumaes_session=',name+'=')+'; Secure';
   res.writeHead(up.statusCode,out);up.pipe(res);
 });
 relay.on('timeout',()=>relay.destroy());
 relay.on('error',()=>{if(!res.headersSent)res.writeHead(503);res.end()});
 req.pipe(relay);
}).listen(3447,'0.0.0.0');