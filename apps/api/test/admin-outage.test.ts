import { expect, it, vi } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AdminAuth } from '../src/admin-auth';
import { requireTesting } from '@lumaes/config';

vi.mock('ioredis',()=>({Redis:class {
  on() {}
  ping() { return Promise.reject(Error('offline')); }
}}));

it('si Redis está caído, una sesión aparentemente válida no autoriza la solicitud',async()=>{
  requireTesting();
  const reply={header:vi.fn(),code:vi.fn().mockReturnThis(),send:vi.fn()};
  const req={routeOptions:{url:'/diagnostics/jobs/1'},method:'GET',headers:{cookie:'lumaes_session='+'a'.repeat(43)}};
  await new AdminAuth({} as never).guard(req as FastifyRequest,reply as unknown as FastifyReply);
  expect(reply.code).toHaveBeenCalledWith(503);
  expect(reply.send).toHaveBeenCalledWith({statusCode:503});
});
