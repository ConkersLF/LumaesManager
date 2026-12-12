import { custody,summary,disconnect } from './vault';
import { oauth } from './oauth';
import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Redis } from 'ioredis';
import type { openDatabase } from '@lumaes/database';
import { matches, normalizeLogin, ownerBusiness, ownerRole } from '@lumaes/database/dist/admin';
import { log } from '@lumaes/shared';
import { readConfig } from '@lumaes/config';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const idle = 30 * 60 * 1000;
const lifetime = 8 * 60 * 60;
const cookie = 'lumaes_session';
const scope = readConfig().prefix;
type Db = ReturnType<typeof openDatabase>;
const allowed = { businessId:ownerBusiness, active:true, roles:{some:{role:{code:ownerRole}}} };
function key(req: FastifyRequest) {
  const values = (req.headers.cookie ?? '').split(';').map(v=>v.trim()).filter(v=>v.startsWith(cookie+'='));
  const value = values[0]?.slice(cookie.length+1);
  return values.length === 1 && value && /^[A-Za-z0-9_-]{43}$/.test(value) ? hash(value) : undefined;
}
function setCookie(reply: FastifyReply, value: string) {
  // The only HTTP exception is the explicitly local runtime accepted by readConfig.
  const secure = process.env.APP_ENV === 'production' || reply.request.protocol === 'https';
  reply.header('set-cookie', cookie+'='+value+'; Max-Age='+(value ? lifetime : 0)+
    '; HttpOnly; Path=/; SameSite=Strict'+(secure ? '; Secure' : ''));
}
function deny(reply: FastifyReply, status: number, event: string) {
  log.warn({event,status}, 'Acceso administrativo');
  return reply.code(status).send({statusCode:status});
}

export class AdminAuth {
  private running = 0;
  private redis = new Redis({...readConfig().redis, maxRetriesPerRequest:1, enableOfflineQueue:false, commandTimeout:2000});
  constructor(private db: Db) { this.redis.on('error',()=>log.warn({event:'auth_store_error'},'Redis no disponible')); }
  close() { this.redis.disconnect(); }

  private async throttle(name: string) {
    const redis = this.redis;
    const script = `
      local total=redis.call('INCR', KEYS[1])
      if total==1 then redis.call('EXPIRE', KEYS[1], 300) end
      if total>60 then return 0 end
      local n=redis.call('INCR', KEYS[2])
      if n==1 then redis.call('EXPIRE', KEYS[2], 300) end
      if n>6 then return 0 end
      return 1`;
    return (await redis.eval(script,2,scope+':login:all',scope+':login:'+hash(name))) === 1;
  }

  async authorize(req: FastifyRequest, reply: FastifyReply, start:boolean) {
    const digest=key(req);
    if (!digest) return reply.code(401).send();
    try {
      const current=async () => {
        const now=new Date();
        return this.db.adminSession.findFirst({
          where:{digest,scope,revokedAt:null,idleUntil:{gt:now},expiresAt:{gt:now},user:allowed},
          select:{userId:true},
        });
      };
      const actor=await current();
      if (!actor) return reply.code(403).send();
      if (Object.keys(req.query as object).length || (start ? req.body!=='start' : typeof req.body!=='string'))
        return reply.code(400).send();
      const sink=process.env.VAULT_ACTIVE ? await custody(this.db,actor.userId,digest) : undefined;
      const result=await oauth(this.redis,{digest,...actor},start ? null : req.body,
        async ()=>(await current())?.userId===actor.userId,sink);
      return reply.code('url' in result || result.status==='simulated' ? 200 : 400).send(result);
    } catch { return reply.code(503).send({status:'unavailable'}); }
  }

  async login(req: FastifyRequest, reply: FastifyReply) {
    const input = req.body as {login?:unknown;password?:unknown} | null;
    const login = normalizeLogin(input?.login);
    if (this.running >= 2 || !(await this.throttle(login)))
      return deny(reply,429,'login_limited');
    this.running++;
    try {
      const account = await this.db.user.findUnique({
        where:{login},select:{id:true,passwordHash:true,updatedAt:true},
      });
      const verified = await matches(input?.password, account?.passwordHash);
      if (!verified || !account) return deny(reply,401,'login_denied');
      const value = randomBytes(32).toString('base64url');
      const previous = key(req);
      const now = Date.now();
      const created = await this.db.$transaction(async tx => {
        const locked = await tx.user.updateMany({
          where:{...allowed,id:account.id,updatedAt:account.updatedAt},
          data:{updatedAt:new Date(now)},
        });
        if (!locked.count) return false;
        if (previous) await tx.adminSession.updateMany({
          where:{digest:previous,scope,revokedAt:null},data:{revokedAt:new Date(now)},
        });
        await tx.adminSession.create({data:{
          digest:hash(value), userId:account.id,scope,
          idleUntil:new Date(now+idle),expiresAt:new Date(now+lifetime*1000),
        }});
        return true;
      });
      if (!created) return deny(reply,401,'login_denied');
      setCookie(reply,value);
      log.info({event:'login_ok',actor:account.id},'Acceso administrativo');
      return reply.code(200).send({authenticated:true});
    } finally { this.running--; }
  }

  async guard(req: FastifyRequest, reply: FastifyReply) {
    const path = req.routeOptions.url;
    reply.header('cache-control','private, no-store');
    if (path === '/health/live' || path === '/health/ready') return;
    if (path === '/lab/events' || path === '/lab/events/:id/result') return; // own service key
    if (req.method !== 'GET' && req.method !== 'HEAD' &&
        (req.headers.origin !== undefined || req.headers['x-lumaes-action'] !== '1'))
      return deny(reply,403,'origin_denied');
    if (path === '/auth/login' && req.method === 'POST') return;
    const digest = key(req);
    if (!digest) return deny(reply,401,'session_required');
    try {
      if (await this.redis.ping() !== 'PONG') throw Error();
      const now = new Date();
      const record = await this.db.adminSession.findUnique({
        where:{digest},select:{scope:true,revokedAt:true,idleUntil:true,expiresAt:true,userId:true},
      });
      if (!record || record.scope !== scope || record.revokedAt) return deny(reply,401,'session_invalid');
      if (record.idleUntil <= now || record.expiresAt <= now) {
        await this.db.adminSession.updateMany({where:{digest,revokedAt:null},data:{revokedAt:now}});
        return deny(reply,401,'session_expired');
      }
      const revoked = path === '/auth/logout' && req.method === 'POST';
      const result = await this.db.adminSession.updateMany({
        where:{digest,scope,revokedAt:null,expiresAt:{gt:now},idleUntil:{gt:now},user:allowed},
        data:revoked ? {revokedAt:now} : {idleUntil:new Date(now.getTime()+idle)},
      });
      if (!result.count) return deny(reply,403,'role_denied');
      if (revoked) {
        setCookie(reply,'');
        log.info({event:'logout',actor:record.userId},'Acceso administrativo');
        return reply.code(200).send({authenticated:false});
      }
      if (path === '/auth/mercadolibre/connection' && process.env.VAULT_ACTIVE) {
        if (req.method==='POST') await disconnect(this.db,record.userId);
        return reply.send(await summary(this.db));
      }
      if (path === '/auth/session') {
        const user = await this.db.user.findFirstOrThrow({
          where:{id:record.userId,...allowed},select:{id:true,login:true},
        });
        return reply.send({authenticated:true,user:{...user,role:ownerRole}});
      }
    } catch { return deny(reply,503,'session_unavailable'); }
  }
}
