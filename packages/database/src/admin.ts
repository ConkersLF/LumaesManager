import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { openDatabase } from './index';
import { databaseUrl } from '@lumaes/config';

export const ownerBusiness = '00000000-0000-4000-8000-000000000001';
export const ownerRole = 'OWNER';
export function normalizeLogin(input: unknown) {
  if (typeof input !== 'string') return '';
  const name = input.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{2,63}$/.test(name) ? name : '';
}

function derive(value: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (error, result) => error ? reject(error) : resolve(result));
  });
}

export async function hashPassword(password: string) {
  if (Array.from(password).length < 15 || password.trim().length < 15 || Buffer.byteLength(password) > 256)
    throw Error('Longitud de contraseña inválida');
  const salt = randomBytes(16);
  const digest = await derive(password, salt);
  return ['scrypt-v1',salt.toString('hex'),digest.toString('hex')].join('$');
}

export async function matches(password: unknown, encoded?: string | null) {
  const parsed = encoded?.match(/^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/);
  const valid = typeof password === 'string' && Buffer.byteLength(password) <= 256;
  const salt = parsed ? Buffer.from(parsed[1], 'hex') : randomBytes(16);
  const expected = parsed ? Buffer.from(parsed[2], 'hex') : randomBytes(64);
  const actual = await derive(valid ? password : '', salt);
  return timingSafeEqual(actual, expected) && !!parsed && valid;
}

export async function provision(db: ReturnType<typeof openDatabase>, action: string, input: string, password: string) {
  databaseUrl();
  const login = normalizeLogin(input);
  if (!login || !['create','recover'].includes(action)) throw Error('Entrada inválida');
  const passwordHash = await hashPassword(password);
  return db.$transaction(async tx => {
    const role = await tx.role.upsert({where:{code:ownerRole},create:{code:ownerRole},update:{}});
    const owners = await tx.user.findMany({
      where:{businessId:ownerBusiness, roles:{some:{roleId:role.id}}}, select:{id:true,login:true},
    });
    if (action === 'recover') {
      const account = owners.find(u => u.login === login);
      if (!account) throw Error('Administrador no encontrado');
      return tx.user.update({where:{id:account.id},data:{passwordHash,active:true},select:{id:true}});
    }
    if (owners.length) throw Error('Propietario existente');
    return tx.user.create({
      data:{businessId:ownerBusiness,login,passwordHash,active:true,roles:{create:{roleId:role.id}}},
      select:{id:true},
    });
  },{isolationLevel:'Serializable'});
}
