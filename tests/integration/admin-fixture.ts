import { randomUUID } from 'node:crypto';
import { databaseUrl, requireTesting } from '../../packages/config/src';
import { openDatabase } from '../../packages/database/src';
import { hashPassword, ownerBusiness, ownerRole } from '../../packages/database/src/admin';

export const origin = 'http://web:3000';
export const api = 'http://api:3001';

export async function fixture(active = true) {
  requireTesting();
  const db = openDatabase(databaseUrl());
  const login = 'qa-' + randomUUID();
  const password = randomUUID();
  try {
    const role = await db.role.upsert({where:{code:ownerRole},update:{},create:{code:ownerRole}});
    const user = await db.user.create({ data:{
      login,active,passwordHash:await hashPassword(password),
      businessId:ownerBusiness,roles:{create:{roleId:role.id}},
    }, select:{id:true}});
    return {login,password,id:user.id};
  } finally { await db.$disconnect(); }
}

export async function signIn(user:{login:string;password:string}, cookie = '') {
  const result = await fetch(origin + '/api/auth/login', {
    method:'POST',redirect:'error',headers:{origin,cookie,'content-type':'application/json'},
    body:JSON.stringify({login:user.login,password:user.password}),
  });
  return { status:result.status, body:await result.text(), cookie:result.headers.get('set-cookie')?.split(';')[0] ?? '',
    flags:result.headers.get('set-cookie')?.split(';').slice(1).join(';') ?? '' };
}

export async function authenticated() {
  const user = await fixture();
  const session = await signIn(user);
  if (session.status !== 200 || !session.cookie) throw Error('No se pudo iniciar la sesión ficticia');
  return { user, ...session };
}
