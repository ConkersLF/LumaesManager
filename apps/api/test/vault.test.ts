import {randomBytes,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {databaseUrl,requireTesting} from '@lumaes/config';
import {openDatabase} from '@lumaes/database';
import {authenticated,origin} from '../../../tests/integration/admin-fixture';
import {refresh,recover,rotate,sweep} from '../src/vault';

requireTesting();
const base=origin+'/auth/mercadolibre/';
const provider='http://oauthfake:8080';
const stats=async()=>Number(await (await fetch(provider+'/stats',{redirect:'error'})).text());
const master=process.env.VAULT_KEYS;
describe.runIf(!!process.env.VAULT_ACTIVE)('F06',()=>{
  let db:ReturnType<typeof openDatabase>,second:typeof db,session:Awaited<ReturnType<typeof authenticated>>;
  beforeAll(async()=>{
    db=openDatabase(databaseUrl());second=openDatabase(databaseUrl());
    session=await authenticated();
  });
  afterAll(async()=>{await db?.$disconnect();await second?.$disconnect()});
  const row=()=>db.fixtureConnection.findFirstOrThrow();
  const request=(action:string,body?:string,cookie=session.cookie)=>fetch(base+action,{
    method:body?'POST':'GET',body,headers:{origin,cookie,'x-lumaes-action':'disconnect'},redirect:'error'});
  async function link(mode='ok'){
    const auth=await request('start','start');
    expect(auth.status).toBe(200);
    const u=new URL((await auth.json() as {url:string}).url);
    if(u.origin!==provider)throw Error();
    u.searchParams.set('case','renew-'+mode);
    const ticket=(await (await fetch(u,{redirect:'error'})).text()).match(/href="(\/confirm\/[\w-]{43})"/)?.[1];
    if(!ticket)throw Error('ticket');
    const r=await fetch(provider+ticket,{redirect:'manual'});
    const query=r.headers.get('location')!.split('?')[1];
    const done=await request('callback',query);
    expect(done.status).toBe(200);
    return row();
  }
  async function due(){
    const c=await row();
    return db.fixtureConnection.update({where:{id:c.id},data:{reviewAt:new Date(0)}});
  }
  const revoke=async()=>{expect((await request('connection','disconnect')).status).toBe(200)};
  it('guarda par cifrado, margen y contrato mínimo',async()=>{
    const c=await link();
    expect([c.refresh,c.access].every(v=>v?.startsWith('v1.'))).toBe(true);
    expect(c.expiresAt.getTime()-c.authorizedAt.getTime()).toBe(3600000);
    expect(c.expiresAt.getTime()-c.reviewAt.getTime()).toBe(120000);
    const text=await (await request('connection')).text();
    expect(JSON.parse(text)).toMatchObject({status:'CONNECTED',commercial:false});
    expect(/fixture-[ar]-|v1\.|secret|verifier|kid|state|token/i.test(text+JSON.stringify(await db.fixtureAudit.findMany()))).toBe(false);
    expect(/fixture-[ar]-/.test(JSON.stringify(c))).toBe(false);
    const n=await stats();await sweep(db);expect(await stats()).toBe(n);
  });
  it('exige sesión y CSRF',async()=>{
    expect((await request('connection',undefined,'')).status).toBe(401);
    expect((await fetch(base+'connection',{method:'POST',headers:{cookie:session.cookie,origin:'http://other'}})).status).toBe(403);
  });
  it('deniega otro negocio',async()=>{
    const b=await authenticated();
    const other=await db.business.create({data:{id:randomUUID()}});
    await db.user.update({where:{id:b.user.id},data:{businessId:other.id}});
    expect([401,403]).toContain((await request('connection',undefined,b.cookie)).status);
  });
  it.each(['data','tag','context','swap','wrong','missing'])('bloquea %s antes de HTTP',async mode=>{
    await link();
    const c=await due(),n=await stats();
    const parts=c.refresh!.split('.');
    const i=mode==='tag'?3:2;
    parts[i]=(parts[i][0]==='a'?'b':'a')+parts[i].slice(1);
    if(mode==='wrong')process.env.VAULT_KEYS='qa1:'+randomBytes(32).toString('hex').toUpperCase();
    else if(mode==='missing')delete process.env.VAULT_KEYS;
    else await db.fixtureConnection.update({where:{id:c.id},data:mode==='context'?{generation:randomUUID()}:
      {refresh:mode==='swap'?c.access:parts.join('.')}});
    try{await refresh(db,c.id,c.version)}finally{process.env.VAULT_KEYS=master}
    expect((await row()).error).toBe('crypto');
    expect(await stats()).toBe(n);
  });
  it('prohíbe cambio de ambiente y vendedor',async()=>{
    const c=await link();
    for(const data of [{environment:'production'},{seller:202},{kind:'commercial'}]){
      await expect(db.fixtureConnection.update({where:{id:c.id},data})).rejects.toThrow();
    }
  });
  it('rotación interrumpida, repetible y reversible',async()=>{
    const old=await link();
    const other='qa2:'+randomBytes(32).toString('hex').toUpperCase();
    process.env.VAULT_ACTIVE='qa2';process.env.VAULT_KEYS=other;
    try{
      await expect(rotate(db)).rejects.toThrow('rotation');
      process.env.VAULT_KEYS=master+','+other;
      await rotate(db);await rotate(second);
      const c=await row();
      expect(c.kid==='qa2'&&old.access!==c.access&&old.refresh!==c.refresh).toBe(true);
      process.env.VAULT_ACTIVE='qa1';await rotate(db);
    }finally{process.env.VAULT_ACTIVE='qa1';process.env.VAULT_KEYS=master}
    const c=await due();expect(await refresh(db,c.id,c.version)).toBe(true);
  });
  it.each([['expired','invalid_grant'],['revoked','confirmed_revocation'],['seller','identity_or_rotation'],
    ['scope','permissions'],['secret','invalid_client'],['400','bad_request'],['401','invalid_client'],
    ['403','permissions'],['429','rate_limit'],['500','provider_unavailable'],['malformed','malformed'],
    ['partial','malformed'],['timeout','timeout'],['lost','transport'],['late','timeout']])('%s sin repetición',async(mode,error)=>{
    await link(mode);
    const c=await due(),n=await stats();
    await refresh(db,c.id,c.version);
    const after=await row();
    expect(after.error).toBe(error);
    if(mode==='expired')expect(after.status).toBe('REAUTHORIZATION_REQUIRED');
    if(mode==='revoked')expect(after.refresh).toBeNull();
    if(['timeout','late','lost'].includes(mode))expect(after.status).toBe('REFRESH_UNCERTAIN');
    await sweep(second);await refresh(second,c.id,c.version);
    expect(await stats()-n).toBe(1);
  });
  it('rechaza reutilización explícita del grant consumido en el proveedor',async()=>{
    const verifier=randomBytes(32).toString('base64url');
    const {challenge}=await import('../src/oauth');
    const params=new URLSearchParams({state:randomBytes(32).toString('base64url'),client_id:'fixture-f05',
      redirect_uri:base+'callback',response_type:'code',code_challenge_method:'S256',code_challenge:challenge(verifier)});
    const html=await (await fetch(provider+'/authorization?'+params,{redirect:'error'})).text();
    const ticket=html.match(/href="(\/confirm\/[\w-]{43})"/)?.[1];
    if(!ticket)throw Error();
    const response=await fetch(provider+ticket,{redirect:'manual'});
    const code=new URL(response.headers.get('location')!).searchParams.get('code')!;
    const post=(data:Record<string,string>)=>fetch(provider+'/oauth/token',{method:'POST',redirect:'error',
      body:new URLSearchParams({client_id:'fixture-f05',client_secret:process.env.F05_SECRET!,...data})});
    const initial=await post({grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:base+'callback'});
    const {refresh_token}=await initial.json() as {refresh_token:string};
    const payload={grant_type:'refresh_token',refresh_token};
    expect((await post(payload)).status).toBe(200);
    expect((await post(payload)).status).toBe(400);
  });
  it('fallo de persistencia después de consumo',async()=>{
    await link();
    const c=await due(),n=await stats();
    try{
      await refresh(db,c.id,c.version,async phase=>{
        if(phase==='received')vi.spyOn(db,'$transaction').mockRejectedValueOnce(Error('db'));
      });
    }finally{vi.restoreAllMocks()}
    expect((await row()).error).toBe('persistence');
    await sweep(second);expect(await stats()-n).toBe(1);
  });
  it('100 ciclos con dos clientes y reentrega',async()=>{
    await link();
    const n=await stats();
    for(let i=0;i<100;i++){
      const c=await due();
      const won=await Promise.all([db,second].map(x=>refresh(x,c.id,c.version)));
      expect(won.filter(Boolean).length).toBe(1);
      const next=await row();
      expect(next.version).toBe(c.version+1);
      expect(next.access!==c.access&&next.refresh!==c.refresh&&next.status==='CONNECTED').toBe(true);
      expect(await refresh(db,c.id,c.version)).toBe(false);
    }
    const count=await stats()-n;
    console.log('cycles=100 received='+count);
    expect(count).toBe(100);
  },90000);
  it.each(['claimed','received'])('terminación de proceso %s',async phase=>{
    await link();
    const c=await due(),n=await stats();
    const script=`
      const db=require('./packages/database/dist').openDatabase(require('./packages/config/dist').databaseUrl());
      require('./apps/api/dist/vault').refresh(db,process.argv[1],Number(process.argv[2]),async p=>{
        if(p===process.argv[3])process.exit(77);
      }).then(()=>process.exit(1))`;
    const child=spawn(process.execPath,['-e',script,c.id,String(c.version),phase],{stdio:'ignore'});
    expect((await once(child,'exit'))[0]).toBe(77);
    expect((await row()).status).toBe('REFRESHING');
    await db.fixtureConnection.update({where:{id:c.id},data:{startedAt:new Date(0)}});
    await sweep(second);await sweep(db);
    expect((await row()).status).toBe('REFRESH_UNCERTAIN');
    expect(await stats()-n).toBe(phase==='claimed'?0:1);
  },15000);
  it.each(['recover','authorize','disconnect'])('respuesta obsoleta tras %s',async action=>{
    await link();
    const c=await due(),n=await stats();
    const ok=await refresh(db,c.id,c.version,async phase=>{
      if(phase!=='received')return;
      if(action==='recover'){
        await second.fixtureConnection.update({where:{id:c.id},data:{startedAt:new Date(0)}});
        await recover(second);
      }else if(action==='authorize')await link();
      else await revoke();
    });
    expect(ok).toBe(false);
    const next=await row();
    expect(next.status).toBe(action==='recover'?'REFRESH_UNCERTAIN':action==='authorize'?'CONNECTED':'DISCONNECTED');
    if(action==='disconnect')expect(next.access===null&&next.refresh===null).toBe(true);
    await sweep(second);
    expect(await stats()-n).toBe(1);
  });
});
