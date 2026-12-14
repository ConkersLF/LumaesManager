import {createHash,randomBytes} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {TLSSocket} from 'node:tls';
import type {Redis} from 'ioredis';
import {readConfig} from '@lumaes/config';
import {ownerRole} from '@lumaes/database/dist/admin';
import type {Database} from '../inbox';
import {guard,fail,decode,type Topic} from './client';
import type {Market} from './connection';
import type {Sales} from './sales';

const hash=(x:string)=>createHash('sha256').update(x).digest('hex');
const nonce=()=>randomBytes(32).toString('base64url');
const manager='https://manager.lumaes.test:8443',api='https://api.lumaes.test:8443';
const callback='/auth/mercadolibre/callback';
const valid=(s:string|null|undefined):s is string=>!!s&&/^[\w-]{43}$/.test(s);
function cookie(req:IncomingMessage,key:string){
  const entries=req.headers.cookie?.split(';').map(x=>x.trim()).filter(x=>x.startsWith(key+'='));
  const value=entries?.[0]?.slice(key.length+1);
  if(entries?.length!==1||!valid(value))fail('unauthorized');
  return value;
}
const lua=`
local r=redis.call('GET',KEYS[1])
if not r or cjson.decode(r).binding~=ARGV[1] then return false end
redis.call('DEL',KEYS[1])
return r`;
const topics=new Set(['orders_v2','shipments','messages','payments','items']);
type Service='renew'|'dispatch'|'consume'|'sync'|'reconcile'|'missed';
type Mode='initial'|'incremental'|'reconcile'|'missed';
const intervals={renew:30000,dispatch:1000,consume:1000,sync:180000,reconcile:3600000,missed:900000};
export class Operations {
  private readonly timers=new Map<Service,NodeJS.Timeout>();
  private readonly tasks=new Map<Service,Promise<void>>();
  private worker?:ReturnType<Sales['worker']>;
  private queue?:ReturnType<Sales['queue']>;
  private abort=new AbortController();
  readonly health=new Map<Service,{ok:boolean;at:number;next:number}>();
  readonly alerts=new Map<string,{severity:'warning'|'critical';at:number;count:number}>();
  constructor(private db:Database,readonly market:Market,readonly sales:Sales,private redis:Redis,
    private readonly windowHours=24){
    guard();
    if(!market.gate||!Number.isInteger(windowHours)||windowHours<1||windowHours>168)fail('blocked');
  }
  alert(code:string,severity:'warning'|'critical'='warning'){
    const previous=this.alerts.get(code);
    if(previous&&Date.now()-previous.at<60000){previous.count++;return}
    this.alerts.set(code,{severity,at:Date.now(),count:1});
  }
  async schedule(kind:'sync'|'reconcile'|'missed',time=new Date(),signal:AbortSignal=this.abort.signal){
    guard();
    const scope=this.sales.scope;
    return this.db.$transaction(async tx=>{
      const [lock]=await tx.$queryRaw<{ok:boolean}[]>`SELECT pg_try_advisory_xact_lock(hashtextextended(${scope},10)) AS ok`;
      if(!lock.ok)return false;
      const topic='orders_v2';
      const cursor=(mode:Mode)=>tx.salesCursor.findUnique({where:{scope_mode_topic:{scope,mode,topic}}});
      const initial=await cursor('initial');
      const mode:Mode=kind==='sync'?initial?.complete?'incremental':'initial':kind;
      const old=await cursor(mode);
      const last=old??(mode==='incremental'?initial:null);
      if(last?.complete&&+time-+last.end<intervals[kind])return false;
      const resume=old&&!old.complete;
      const end=resume?old.end:time;
      const lookback=mode==='reconcile'?7*86400000:mode==='missed'?172800000:this.windowHours*3600000;
      const start=resume?old.start:new Date(mode==='incremental'&&last?Math.max(+last.end,+end-lookback):
        mode==='missed'&&last?+last.end-300000:+end-lookback);
      if(last&&+start>+last.end)this.alert('gap');
      const result=await this.sales.page(mode,start,end,signal,topic,+time);
      if(result.gap)this.alert('gap');
      return true;
    },{timeout:15000});
  }
  async tick(name:Service){
    guard();
    if(!this.market.gate||this.market.gate.stopped){
      this.alert('stop','critical');
      if(this.worker&&!this.worker.isPaused())await this.worker.pause(true);
      fail('blocked');
    }
    if(name==='renew'){
      await this.market.review();
      try{await this.market.salesContext()}catch{this.alert('authorization','critical')}
    }
    else if(name==='dispatch'){
      if(!this.queue){
        this.queue=this.sales.queue();
        this.queue.on('error',()=>this.alert('redis','critical'));
        await this.queue.waitUntilReady();
      }
      if(await this.queue.getWaitingCount()<200)await this.sales.dispatch(this.queue);
      else this.alert('backlog');
    }else if(name==='consume'){
      if(!this.worker){
        this.worker=this.sales.worker();
        this.worker.on('error',()=>this.alert('redis','critical'));
        this.worker.on('failed',()=>this.alert('worker'));
        await this.worker.waitUntilReady();
      }
    }else await this.schedule(name);
  }
  start(name:Service){
    if(this.timers.has(name)||this.tasks.has(name)||!this.market.gate||this.market.gate.stopped)fail('blocked');
    const run=()=>{
      if(this.tasks.has(name))return;
      const task=this.tick(name).then(()=>true,()=>{this.alert(name,'critical');return false}).then(ok=>{
        const at=Date.now();this.health.set(name,{at,ok,next:at+intervals[name]});
        this.tasks.delete(name);
      });
      this.tasks.set(name,task);
    };
    this.timers.set(name,setInterval(run,intervals[name]));run();
  }
  async stop(name:Service){
    clearInterval(this.timers.get(name));this.timers.delete(name);
    await this.tasks.get(name);
    if(name==='consume'){await this.worker?.close();this.worker=undefined}
    if(name==='dispatch'){await this.queue?.close();this.queue=undefined}
    this.health.delete(name);
  }
  async shutdown(){
    this.abort.abort();
    for(const name of Object.keys(intervals) as Service[])await this.stop(name);
  }
  async report(actor:{userId:string;digest:string}){
    const gate=this.market.gate!;
    const connection=await this.market.credentialStatus(actor);
    if(!connection||connection.status!=='CONNECTED'){
      this.alert(connection?.status??'disconnected','critical');
      return {connection,stopped:gate.stopped,mode:gate.mode,capabilities:[],receiver:'disabled',
        services:Object.fromEntries(this.health),alerts:Object.fromEntries(this.alerts),commercial:false,environment:'testing',automationAllowed:false};
    }
    const summary=await this.sales.diagnostics(actor);
    if(+connection.expiresAt<Date.now()+120000)this.alert('expiry');
    if(summary.cursors.some(c=>c.gap||c.error))this.alert('gap');
    if(summary.groups.some(g=>g.status==='FAILED'))this.alert('failed');
    if((summary.oldestMs??0)>60000)this.alert('backlog');
    if(gate.stopped)this.alert('stop','critical');
    for(const metric of this.market.metrics){
      if(metric.status===429)this.alert('quota');
      if(metric.ms>1000)this.alert('latency');
    }
    try{await this.redis.ping()}catch{this.alert('redis','critical')}
    return {...summary,connection,stopped:gate.stopped,mode:gate.mode,capabilities:gate.enabled,
      receiver:gate.allows('receive')?'private':'disabled',services:Object.fromEntries(this.health),
      alerts:Object.fromEntries(this.alerts),commercial:false,environment:'testing'};
  }
}

export class Gateway {
  constructor(private db:Database,private redis:Redis,private market:Market,private ops?:Operations){
    guard();
    if(!market.gate||ops&&ops.market!==market)fail('blocked');
  }
  private async actor(req:IncomingMessage){
    const digest=hash(cookie(req,'__Host-admin')),now=new Date();
    const row=await this.db.adminSession.findFirst({where:{digest,scope:readConfig().prefix,revokedAt:null,
      expiresAt:{gt:now},idleUntil:{gt:now},user:{active:true,roles:{some:{role:{code:ownerRole}}}}},select:{userId:true}});
    if(!row)fail('unauthorized');
    return {digest,userId:row.userId};
  }
  private async take(key:string,binding:string){
    const raw=await this.redis.eval(lua,1,'f10:'+key,binding);
    if(typeof raw!=='string')fail('unauthorized');
    return JSON.parse(raw);
  }
  private async put(key:string,data:unknown){
    if(!await this.redis.set('f10:'+key,JSON.stringify(data),'EX',120,'NX'))fail('blocked');
  }
  async handle(req:IncomingMessage,res:ServerResponse){
    const send=(code:number,body?:unknown)=>{
      res.writeHead(code,{'content-type':'application/json'});res.end(body?JSON.stringify(body):undefined);
    };
    const go=(url:string)=>{res.writeHead(303,{location:url});res.end()};
    res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    try{
      guard();
      const socket=req.socket;
      if(!(socket instanceof TLSSocket)||!socket.encrypted)return send(403);
      const host='https://'+req.headers.host;
      if(![manager,api].includes(host)||!req.url?.startsWith('/')||req.url.startsWith('//'))return send(403);
      const url=new URL(req.url,host),p=url.pathname,q=url.searchParams;
      if(url.origin!==host)return send(403);
      const post=req.method==='POST';
      if(host===api&&p==='/webhooks/mercadolibre'){
        if(!post)return send(405);
        if(!this.ops||!socket.authorized||socket.getPeerCertificate().subject?.CN!=='proxy.contract.test')return send(403);
        if(req.headers['content-type']!=='application/json'||url.search)return send(400);
        let size=0;const parts:Buffer[]=[];
        for await(const chunk of req){size+=chunk.length;if(size>16384)return send(413);parts.push(chunk)}
        const body=decode(Buffer.concat(parts).toString('utf8')) as {topic:Topic};
        if(!body||!topics.has(body.topic))return send(400);
        await this.ops.sales.receive(body,body.topic);
        return send(200);
      }
      if(this.market.gate!.stopped&&!p.startsWith('/admin/'))return send(503);
      if(host===api){
        if(req.method!=='GET')return send(405);
        const state=q.get('state');
        if(p==='/prepare'&&valid(state)&&q.size===1){
          const record=await this.take('prepare:'+hash(state),hash(state));
          const browser=nonce();
          await this.put('browser:'+hash(state),{binding:hash(browser),session:record.session});
          res.setHeader('set-cookie','__Host-flow='+browser+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=120');
          return go('https://provider.marketplace.test:8443/authorize?'+record.query);
        }
        const code=q.get('code');
        if(p!==callback||!valid(state)||q.size!==2||!code||!/^[-\w.]{1,2048}$/.test(code))return send(400);
        const flow=await this.take('browser:'+hash(state),hash(cookie(req,'__Host-flow')));
        await this.put('finish:'+flow.session,{binding:flow.session,code,state});
        return go(manager+'/continue');
      }
      if(p==='/continue'&&url.search)return send(400);
      if(post&&req.headers.origin!==manager)return send(403);
      if(p==='/continue'&&req.method==='GET'&&!url.search){
        const once=nonce();
        res.writeHead(200,{'content-type':'text/html','content-security-policy':"default-src 'none'; script-src 'nonce-"+once+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});
        return res.end(`<button>Confirmar</button><script nonce="${once}">const b=document.querySelector("button");b.onclick=async()=>{b.disabled=true;const r=await fetch("/finish",{method:"POST",redirect:"error"});b.textContent=r.ok?"OK":"Error"}</script>`);
      }
      const actor=await this.actor(req);
      if(post&&p==='/begin'&&!url.search){
        const args=await this.market.begin(actor,this.redis),state=args.get('state')!;
        args.set('redirect_uri',api+callback);
        await this.put('prepare:'+hash(state),{binding:hash(state),session:actor.digest,query:args.toString()});
        return go(api+'/prepare?state='+state);
      }
      if(post&&p==='/finish'&&!url.search){
        const {code,state}=await this.take('finish:'+actor.digest,actor.digest);
        await this.market.complete(actor,this.redis,new URLSearchParams({code,state}));
        return send(200,{linked:true,commercial:false});
      }
      if(req.method!=='GET'||!this.ops)return send(405);
      if(p==='/admin/integration'&&!url.search)return send(200,await this.ops.report(actor));
      if(p!=='/admin/sales'&&!/^\/admin\/sales\/[0-9]{1,30}$/.test(p))return send(404);
      await this.ops.sales.diagnostics(actor);
      const external=p.split('/')[3];
      const offset=Number(q.get('offset')??0),limit=Number(q.get('limit')??20);
      if(!Number.isSafeInteger(offset)||offset<0||offset>10000||!Number.isInteger(limit)||limit<1||limit>50)return send(400);
      const rows=await this.db.salesOrder.findMany({where:{scope:this.ops.sales.scope,external},take:limit,skip:offset,
        orderBy:[{observed:'desc'},{id:'asc'}],select:{external:true,status:true,pack:true,shipment:true,
          currency:true,total:true,payments:true,cancellation:true,quality:true,reconcile:true,reasons:true,synced:true,
          automationAllowed:true,lines:external?{where:{active:true},select:{item:true,variation:true,sku:true,quantity:true,
            price:true,classification:true,quality:true}}:false}});
      if(external&&!rows.length)return send(404);
      return send(200,{source:'contract',commercial:false,rows});
    }catch(e){
      const reason=e instanceof Error?e.message:'';
      if(reason==='unauthorized')return send(401);
      if(['invalid','incomplete','identity'].includes(reason))return send(400);
      this.ops?.alert('unavailable','critical');return send(503);
    }
  }
}
