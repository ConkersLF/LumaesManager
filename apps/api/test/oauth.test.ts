import { afterAll,beforeAll,describe,expect,it,vi } from 'vitest';
import { Redis } from 'ioredis';
import { databaseUrl, readConfig, requireTesting } from '@lumaes/config';
import { openDatabase } from '@lumaes/database';
import { authenticated,origin,signIn } from '../../../tests/integration/admin-fixture';
import { challenge,oauth,settings } from '../src/oauth';

requireTesting();
it('RFC 7636 Appendix B S256',()=>{
  expect(challenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});
it.each([{APP_ENV:'development'},{APP_ENV:'production'},{ML_MODE:'real'},
  {OAUTH_TOKEN_URL:'https://api.mercadolibre.com/oauth/token'},{F05_SECRET:''},{SIM_BASE_URL:undefined}])(
  'rechaza configuración externa o incompleta %#',patch=>{
    expect(()=>settings({...process.env,...patch})).toThrow();
  });

describe.runIf(!!process.env.F05_SECRET)('F05 testing',()=>{
  const post=(cookie:string,body='start',source=origin,action='start')=>fetch(origin+'/auth/mercadolibre/'+action,{
    method:'POST',redirect:'error',headers:{cookie,origin:source},body,
  });
  let a:Awaited<ReturnType<typeof authenticated>>;
  let db:ReturnType<typeof openDatabase>, redis:Redis;
  beforeAll(async()=>{
    settings();
    db=openDatabase(databaseUrl());
    redis=new Redis(readConfig().redis);
    a=await authenticated();
  });
  afterAll(async()=>{redis?.disconnect();await db?.$disconnect()});
  async function start(cookie=a.cookie){
    const r=await post(cookie);
    expect(r.status).toBe(200);
    const text=await r.text();
    expect(/secret|verifier|token|password/.test(text)).toBe(false);
    const u=new URL(JSON.parse(text).url);
    expect(u.origin+u.pathname).toBe('http://oauthfake:8080/authorization');
    return u;
  }
  async function issue(scenario='ok',cookie=a.cookie){
    const u=await start(cookie);
    u.searchParams.set('case',scenario);
    const r=await fetch(u,{redirect:'error'});
    const ticket=(await r.text()).match(/href="(\/confirm\/[\w-]{43})"/)?.[1];
    if(!ticket) throw Error('ticket');
    const redirect=await fetch(u.origin+ticket,{redirect:'manual'});
    expect(redirect.status).toBe(303);
    const q=redirect.headers.get('location')?.split('callback?')[1];
    if (!q) throw Error('fixture');
    return q;
  }
  async function finish(query:string,cookie=a.cookie){
    const r=await post(cookie,query,origin,'callback');
    expect(r.headers.has('set-cookie')).toBe(false);
    const text=await r.text();
    expect(/code|state|fixture-|token|secret|verifier|https?:|[\w-]{43}/i.test(text)).toBe(false);
    return text ? JSON.parse(text).status : r.status;
  }
  it('inicio único S256 sin scopes',async()=>{
    const p=(await start()).searchParams,q=(await start()).searchParams;
    for(const name of ['state','code_challenge']){
      expect(/^[\w-]{43}$/.test(p.get(name)!) && p.get(name)!==q.get(name)).toBe(true);
    }
    expect(p.has('scope')).toBe(false);
    expect(p.get('code_challenge_method')).toBe('S256');
  });
  it('sin sesión',async()=>expect((await post('')).status).toBe(401));
  it('origen CSRF',async()=>expect((await post(a.cookie,'start','http://oauthfake:8080')).status).toBe(403));
  it('sin state impuesto ni retorno libre',async()=>expect((await post(a.cookie,'state=x&next=//other')).status).toBe(400));
  it.each(['ok','deny','expired','used','pkce','redirect','client','secret','partial','400','401','429','500','timeout','malformed','lost','redirect-http','nonjson'])(
    'proveedor %s',async s=>{
      const q=await issue(s);
      const expected=s==='ok'?'simulated':s==='deny'?'cancelled':
        ['expired','used','pkce','redirect','client','secret','400','401'].includes(s)?'rejected':'uncertain';
      expect(await finish(q)).toBe(expected);
      expect(await finish(q)).toBe('invalid');
    });
  it('rechaza duplicados, ausentes, ambiguos y estado ajeno',async()=>{
    const q=await issue();
    for(const invalid of [q.split('&')[1],q+'&'+q,q+'&error=access_denied',q+'&next=//other',q.replace(/state=[^&]+/,'state='+'a'.repeat(43))])
      expect(await finish(invalid)).toBe('invalid');
  });
  it('código desconocido',async()=>expect(await finish((await issue()).replace(/code=.+/,'code='+'a'.repeat(43)))).toBe('rejected'));
  it('cada código exige su propio verifier',async()=>{
    const x=await issue(),y=await issue();
    expect(await finish(x.split('&')[0]+'&'+y.split('&')[1])).toBe('rejected');
  });
  it('expiración en Redis',async()=>{
    const q=await issue(),key=settings().prefix+challenge(new URLSearchParams(q).get('state')!);
    expect(await redis.ttl(key)).toBeGreaterThan(590);
    await redis.pexpire(key,1);
    await new Promise(resolve=>setTimeout(resolve,30));
    expect(await finish(q)).toBe('invalid');
  });
  it('consumo concurrente único sin activar cuenta',async()=>{
    const before=await db.integrationAccount.count(),q=await issue();
    expect((await Promise.all([finish(q),finish(q)])).sort()).toEqual(['invalid','simulated']);
    expect(await db.integrationAccount.count()).toBe(before);
  });
  it('otro navegador, administrador o sesión del mismo usuario',async()=>{
    const q=await issue();
    expect(await finish(q,'')).toBe(401);
    expect(await finish(q,(await authenticated()).cookie)).toBe('invalid');
    expect(await finish(q,(await signIn(a.user)).cookie)).toBe('invalid');
    expect(await finish(q)).toBe('simulated');
  });
  it.each(['revoked','disabled'])('deniega inicio y retorno %s',async mode=>{
    const b=await authenticated(),q=await issue('ok',b.cookie);
    if(mode==='revoked') await db.adminSession.updateMany({where:{userId:b.user.id},data:{revokedAt:new Date()}});
    else await db.user.update({where:{id:b.user.id},data:{active:false}});
    expect([401,403]).toContain((await post(b.cookie)).status);
    expect([401,403]).toContain(await finish(q,b.cookie));
  });
  it('registro saneado y sin credenciales en el resultado',async()=>{
    const {log}=await import('@lumaes/shared');
    const info=vi.spyOn(log,'info').mockImplementation(()=>{});
    const state='a'.repeat(43),code='b'.repeat(43);
    const store={eval:async()=>'nonce',set:async()=>true};
    try{
      const result=await oauth(store as never,{digest:'test',userId:'test'},'state='+state+'&code='+code,async()=>true);
      expect(result).toEqual({status:'rejected'});
      expect(info.mock.calls.length).toBe(1);
      const json=JSON.stringify(info.mock.calls);
      expect([state,code,settings().secret,'verifier','token'].some(x=>json.includes(x))).toBe(false);
    }finally{info.mockRestore()}
  });
  it('Redis indisponible impide consumo',async()=>{
    const store={eval:vi.fn().mockRejectedValue(Error('offline'))};
    const active=vi.fn();
    await expect(oauth(store as never,{digest:'test',userId:'test'},await issue(),active)).rejects.toThrow('offline');
    expect(active).not.toHaveBeenCalled();
  });
});
