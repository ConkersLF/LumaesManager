import { createServer } from 'node:http';
import { createHash,randomBytes } from 'node:crypto';
const secret=process.env.F05_SECRET;
if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled'||!/^fixture-[a-f0-9]{32}$/.test(secret)) throw Error('disabled');
const redirect='http://web:3000/auth/mercadolibre/callback';
const id='fixture-f05';
const random=()=>randomBytes(32).toString('base64url');
const codes=new Map(), pending=new Map();
const cases=new Set(['ok','deny','expired','used','pkce','redirect','client','secret','partial','400','401','429','500','timeout','malformed','lost','redirect-http','nonjson']);
const grants=new Map();
const digest=value=>createHash('sha256').update(value).digest('hex');
let received=0;
const modes=['ok','expired','revoked','seller','scope','secret','400','401','403','429','500','timeout','lost','malformed','partial','late'];
for(const mode of modes)cases.add('renew-'+mode);
function issue(mode='ok'){
  const refresh_token='fixture-r-'+random();
  grants.set(digest(refresh_token),{mode,expires:Date.now()+86400000});
  return {access_token:'fixture-a-'+random(),refresh_token,token_type:'bearer',user_id:101,scope:'read',expires_in:3600};
}
function renew(p,res){
  received++;
  const key=digest(p.get('refresh_token')??''),record=grants.get(key);
  const error=(status,name)=>{const body=JSON.stringify({error:name});res.writeHead(status,{'content-type':'application/json','content-length':Buffer.byteLength(body)});res.end(body)};
  if(p.get('client_id')!==id||p.get('client_secret')!==secret)return error(401,'invalid_client');
  if(!record||record.expires<=Date.now())return error(400,'invalid_grant');
  const mode=record.mode;
  if(mode==='timeout')return setTimeout(()=>error(500,'timeout'),2500);
  grants.delete(key);
  if(mode==='expired')return error(400,'invalid_grant');
  if(mode==='revoked')return error(403,'fixture_revoked');
  if(mode==='secret')return error(401,'invalid_client');
  if(/^\d+$/.test(mode))return error(Number(mode),'fixture_error');
  if(mode==='lost')return res.destroy();
  const result=issue();
  if(mode==='seller')result.user_id++;
  if(mode==='scope')result.scope='changed';
  if(mode==='partial')delete result.refresh_token;
  const send=()=>{res.writeHead(200,{'content-type':'application/json'});res.end(mode==='malformed'?'{':JSON.stringify(result))};
  if(mode==='late')return setTimeout(send,2300);
  send();
}
const server=createServer(async(req,res)=>{
  res.setHeader('cache-control','no-store');
  res.setHeader('referrer-policy','no-referrer');
  const fail=(status=400)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({error:status===401?'invalid_client':'invalid_grant'}))};
  try{
    if(req.method==='GET'&&req.url==='/stats')return res.end(String(received));
    const url=new URL(req.url,'http://oauthfake:8080');
    if(req.method==='GET' && pending.has(req.url)){
      const location=pending.get(req.url);
      pending.delete(req.url);
      res.writeHead(303,{location});
      return res.end();
    }
    if(req.method==='GET' && url.pathname==='/authorization'){
      const p=url.searchParams, scenario=p.get('case')??'ok', state=p.get('state'), challenge=p.get('code_challenge');
      if(!cases.has(scenario)||p.get('response_type')!=='code'||p.get('client_id')!==id||p.get('redirect_uri')!==redirect||
          p.get('code_challenge_method')!=='S256'||![state,challenge].every(s=>/^[\w-]{43}$/.test(s))||
          [...p.keys()].some(k=>p.getAll(k).length!==1)||codes.size>=1000||pending.size>=1000) return fail();
      const code=random();
      if(!['deny','used'].includes(scenario)){
        codes.set(code,{challenge,scenario,expires:Date.now()+(scenario==='expired'?-1:60000)});
        setTimeout(()=>codes.delete(code),60000).unref();
      }
      const next=redirect+'?state='+state+'&'+(scenario==='deny'?'error=access_denied':'code='+code);
      const ticket='/confirm/'+random();
      pending.set(ticket,next);
      setTimeout(()=>pending.delete(ticket),60000).unref();
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; frame-ancestors 'none'"});
      return res.end('<p>Proveedor ficticio. Integración real deshabilitada. Sin cuenta vinculada.</p><a href="'+ticket+'">Continuar prueba</a>');
    }
    if(req.method!=='POST'||req.url!=='/oauth/token'||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return fail();
    let text='';
    for await(const chunk of req){text+=chunk;if(text.length>2048)return fail()}
    const p=new URLSearchParams(text),code=p.get('code'),item=codes.get(code);
    if(p.get('grant_type')==='refresh_token')return renew(p,res);
    if(!item)return fail();
    codes.delete(code);
    const {scenario:s,expires,challenge}=item;
    if(p.get('client_id')!==id||p.get('client_secret')!==secret||['client','secret'].includes(s))return fail(401);
    if(p.get('grant_type')!=='authorization_code'||expires<=Date.now()||p.get('redirect_uri')!==redirect||
       ['redirect','pkce'].includes(s)||createHash('sha256').update(p.get('code_verifier')??'').digest('base64url')!==challenge)return fail();
    if(/^\d+$/.test(s))return fail(Number(s));
    if(s==='lost')return res.destroy();
    if(s==='timeout')return setTimeout(()=>fail(),2600);
    if(s==='redirect-http'){res.writeHead(307,{location:'/unexpected'});return res.end()}
    if(s==='ok'||s.startsWith('renew-')){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify(issue(s.slice(6)||'ok')))}
    res.writeHead(200,{'content-type':s==='nonjson'?'text/plain':'application/json'});
    res.end(s==='malformed'?'{':JSON.stringify({access_token:'fixture-a-'+random(),token_type:'bearer',
      refresh_token:s==='partial'?undefined:'fixture-r-'+random(),user_id:101,scope:'read',expires_in:3600}));
  }catch{if(!res.headersSent)fail();else res.destroy()}
}).listen(8080,'0.0.0.0');

for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{
  server.close(()=>process.exit(0));
  server.closeIdleConnections();
});
