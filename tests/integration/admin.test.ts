import { randomUUID } from 'node:crypto';
import { expect, it, afterAll } from 'vitest';
import { databaseUrl, requireTesting } from '../../packages/config/src';
import { openDatabase } from '../../packages/database/src';
import { matches } from '../../packages/database/src/admin';
import { api, origin, authenticated, fixture, signIn } from './admin-fixture';

requireTesting();
const db = openDatabase(databaseUrl());
afterAll(async()=>{await db.$disconnect();});
const status = (cookie = '') => fetch(origin + '/api/auth/session',{headers:{cookie}});
const post = (path:string,cookie:string,source:string) => fetch(origin + path,{
  method:'POST', headers:{cookie,origin:source,'content-type':'application/json'},body:'{}',
});

it('crea usuario ficticio normalizable con contraseña derivada',async()=>{
  const user = await fixture();
  const stored = await db.user.findUniqueOrThrow({where:{id:user.id}});
  expect(stored.passwordHash !== user.password && await matches(user.password,stored.passwordHash)).toBe(true);
  expect((await signIn({...user,login:' '+user.login.toUpperCase()+' '})).status).toBe(200);
});

it('inicia sesión y restringe la respuesta a identidad mínima',async()=>{
  const session = await authenticated();
  expect(JSON.parse(session.body)).toEqual({authenticated:true});
  expect(session.flags).toMatch(/httponly/i);
  expect(session.flags).toMatch(/samesite=strict/i);
  expect(session.flags).not.toMatch(/domain=/i);
  const res = await status(session.cookie);
  expect(await res.json()).toEqual({authenticated:true,user:{id:session.user.id,login:session.user.login,role:'OWNER'}});
});

it('no distingue contraseña incorrecta, usuario desconocido o deshabilitado',async()=>{
  const user = await fixture();
  const disabled = await fixture(false);
  const results = [];
  for(const attempt of [{...user,password:randomUUID()},{...user,login:randomUUID()},disabled]){
    const result = await signIn(attempt);
    expect(result.status).toBe(401);
    expect(result.cookie.length).toBe(0);
    results.push(result.body);
  }
  expect(new Set(results).size).toBe(1);
},10000);

it.each(['','lumaes_session=invalid','lumaes_session='+'a'.repeat(43)])('rechaza sesión ausente o inválida %#',async cookie=>{
  expect((await status(cookie)).status).toBe(401);
});
it.each(['idleUntil','expiresAt'])('revoca al vencer %s',async field=>{
  const a=await authenticated();
  await db.adminSession.updateMany({where:{userId:a.user.id},data:{[field]:new Date(0)}});
  expect((await status(a.cookie)).status).toBe(401);
  expect(await db.adminSession.count({where:{userId:a.user.id,revokedAt:null}})).toBe(0);
});
it('rota al autenticar y deniega la cookie anterior',async()=>{
  const a=await authenticated();
  const b=await signIn(a.user,a.cookie);
  expect(a.cookie !== b.cookie).toBe(true);
  expect((await status(a.cookie)).status).toBe(401);
  expect((await status(b.cookie)).status).toBe(200);
});
it('cierre revocable e irreversible al reutilizar cookie',async()=>{
  const a=await authenticated();
  expect((await post('/api/auth/logout',a.cookie,origin)).status).toBe(200);
  expect((await status(a.cookie)).status).toBe(401);
});
it('deshabilitar y reactivar no recupera sesiones antiguas',async()=>{
  const a=await authenticated();
  for(const active of [false,true]) await db.user.update({where:{id:a.user.id},data:{active}});
  expect((await status(a.cookie)).status).toBe(401);
});
it('comprueba el rol en servidor',async()=>{
  const a=await authenticated();
  const role=await db.role.create({data:{code:randomUUID()}});
  await db.userRole.updateMany({where:{userId:a.user.id},data:{roleId:role.id}});
  expect((await status(a.cookie)).status).toBe(403);
});
it('rechaza operador de otro negocio',async()=>{
  const a=await fixture();
  const other=await db.business.create({data:{}});
  await db.user.update({where:{id:a.id},data:{businessId:other.id}});
  expect((await signIn(a)).status).toBe(401);
});
it('limita por cuenta aun con cabeceras de red falsas',async()=>{
  const login=randomUUID();
  for(let i=0;i<7;i++){
    const result=await fetch(origin+'/api/auth/login',{method:'POST',
      headers:{origin,'content-type':'application/json','x-forwarded-for':'192.0.2.'+i},
      body:JSON.stringify({login,password:randomUUID()})});
    expect(result.status).toBe(i<6?401:429);
  }
},15000);
it('protege inicio, cierre y reset contra CSRF',async()=>{
  const a=await authenticated();
  for(const path of ['/api/auth/login','/api/auth/logout','/api/lab/reset'])
    expect((await post(path,a.cookie,'https://example.invalid')).status).toBe(403);
  expect((await status(a.cookie)).status).toBe(200);
});
it.each(['/','/pedidos','/pedidos/demo-order-a','/productos','/laboratorio'])('protege %s antes del streaming',async path=>{
  const r=await fetch(origin+path,{redirect:'manual'});
  expect(r.status).toBe(307);
  expect(new URL(r.headers.get('location')!,origin).pathname).toBe('/login');
  expect(await r.text()).not.toContain('demo-order-');
});
it('una cookie falsa no revela datos en el streaming',async()=>{
  const r=await fetch(origin+'/pedidos',{redirect:'manual',headers:{cookie:'lumaes_session='+'z'.repeat(43)}});
  const text=await r.text();
  expect(text).not.toContain('demo-order-');
  expect(text.includes('/login')||r.status===307).toBe(true);
});
it.each(['/api/lab/orders','/api/lab/summary','/api/lab/listing-rules','/api/lab/guides/demo','/api/lab/orders/demo'])('protege BFF %s',async path=>{
  expect((await fetch(origin+path)).status).toBe(401);
});
it.each(['/docs-json','/docs','/api/v1/lab/orders','/api/v1/lab/scenarios','/diagnostics/jobs/1'])('protege API directa %s',async path=>{
  const result=await fetch(api+path,{redirect:'manual',headers:{'x-user-id':'owner','x-role':'OWNER','x-lab-key':'fixture'}});
  expect(result.status).toBe(401);
});
it('exige la llave interna aun con sesión válida',async()=>{
  const a=await authenticated();
  const res=await fetch(api+'/lab/events',{method:'POST',headers:{cookie:a.cookie,'content-type':'application/json'},body:'{}'});
  expect(res.status).toBe(403);
});
it('bloquea origen directo aunque presente sesión',async()=>{
  const a=await authenticated();
  const r=await fetch(api+'/diagnostics/jobs',{method:'POST',headers:{cookie:a.cookie,origin,'x-lumaes-action':'1','content-type':'application/json'},body:'{}'});
  expect(r.status).toBe(403);
});
