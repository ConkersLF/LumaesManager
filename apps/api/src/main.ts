import {registerOperational} from './operational';
import {registerApiUsage} from './admin-api-usage';
import {registerCatalog} from './admin-catalog';
import {registerSnapshots} from './admin-sales';
import 'reflect-metadata';
import { endpoint,registerInbox } from './inbox';
import { AdminAuth } from './admin-auth';
import { readJob } from './read-job';
import { LabController } from './lab';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Catch,
  Controller,
  Get,
  Headers,
  ForbiddenException,
  HttpException,
  Injectable,
  Module,
  NotFoundException,
  OnApplicationShutdown,
  Param,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Queue } from 'bullmq';
import { databaseUrl, readConfig, requireOperation } from '@lumaes/config';
import { openDatabase } from '@lumaes/database';
import { queueName, type LabJob, type Readiness } from '@lumaes/contracts';
import { log } from '@lumaes/shared';

const runtime = readConfig();
if (runtime.simulation) requireOperation('lab');

@Injectable()
class Dependencies implements OnApplicationShutdown {
  readonly config = runtime;
  readonly db = openDatabase(databaseUrl());
  readonly queue = new Queue<LabJob>(queueName, {
    prefix: runtime.prefix,
    connection: {
      ...this.config.redis,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      commandTimeout: 2000,
      connectTimeout: 2000,
    },
  });
  readonly auth = new AdminAuth(this.db);
  constructor() {
    this.queue.on('error', () => log.warn('Cola de diagnóstico desconectada'));
  }
  async onApplicationShutdown() {
    this.auth.close();
    await Promise.all([this.queue.close(), this.db.$disconnect()]);
  }
}

@Controller()
class Diagnostics {
  constructor(private readonly services: Dependencies) {}
  @Get('health/live') live() {
    return { status: 'live' };
  }
  @Get('health/ready') async ready(): Promise<Readiness> {
    try {
      await Promise.all([
        this.services.db.$queryRaw`SELECT 1`,
        this.services.queue.getWaitingCount(),
      ]);
    } catch {
      throw new ServiceUnavailableException();
    }
    return {
      status: 'ready',
      environment: this.services.config.environment,
      version: this.services.config.version,
    };
  }
  @Post('diagnostics/jobs') async enqueue(@Body() body: unknown) {
    if (
      !body ||
      typeof body !== 'object' ||
      !('mode' in body) ||
      Object.keys(body).length !== 1 ||
      (body.mode !== 'ok' && body.mode !== 'retry' && body.mode !== 'fail')
    )
      throw new BadRequestException();
    const job = await this.services.queue.add(
      'probe',
      { scope: runtime.prefix, mode: body.mode },
      {
        attempts: 3,
        backoff: { type: 'fixed', delay: 500 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );
    return { id: job.id };
  }
  @Get('diagnostics/jobs/:id') async job(@Param('id') id: string) {
    if (!/^\d{1,18}$/.test(id)) throw new BadRequestException();
    const job = await readJob(() => this.services.queue.getJob(id));
    if (!job) throw new NotFoundException();
    return { id, state: job.state, attempts: job.attempts };
  }
}
@Catch()
class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<FastifyRequest>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    log.warn({ status, requestId: request.id }, 'Solicitud rechazada');
    context
      .getResponse<FastifyReply>()
      .status(status)
      .send({ statusCode: status, requestId: request.id });
  }
}
@Controller('lab')
class SimulationInbox {
  constructor(private readonly services: Dependencies) {}

  @Get('events/:id/result')
  async result(@Headers('x-lab-key') key: string, @Param('id') id: string) {
    if (!process.env.SIM_KEY || key !== process.env.SIM_KEY) throw new ForbiddenException();
    const job = await readJob(() => this.services.queue.getJob(id));
    if (!job || job.name !== 'sale') throw new NotFoundException();
    return { state: job.state, outcome: job.outcome };
  }

  @Post('events')
  async receive(@Headers('x-lab-key') key: string, @Body() input: Record<string, unknown>) {
    if (!process.env.SIM_KEY || key !== process.env.SIM_KEY) throw new ForbiddenException();
    const { event, topic, resource } = input ?? {};
    const identifier = /^sim-[a-zA-Z0-9-]{1,100}$/;
    if (typeof event !== 'string' || !identifier.test(event) ||
        typeof resource !== 'string' || !identifier.test(resource) ||
        typeof topic !== 'string' || !['sale','message','listing','shipment'].includes(topic))
      throw new BadRequestException();
    const run = input.run;
    const automated = topic === 'sale' && input.diagnostic !== true;
    if (automated && (typeof run !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(run) || !event.startsWith('sim-'+run+'-'))) throw new BadRequestException();
    const account = await this.services.db.integrationAccount.findUniqueOrThrow({
      where: {channel_sellerRef:{channel:'fixture',sellerRef:'DEMO'}}
    });
    const data = {accountId:account.id,eventKey:event,topic,resourceRef:resource};
    await this.services.db.incomingEvent.createMany({data,skipDuplicates:true});
    const stored = await this.services.db.incomingEvent.findUniqueOrThrow({
      where:{accountId_eventKey:{accountId:account.id,eventKey:event}}
    });
    if(stored.topic !== topic || stored.resourceRef !== resource) throw new BadRequestException();
    const opts = {jobId:stored.id,removeOnComplete:500,removeOnFail:100};
    const job = automated && typeof run === 'string'
      ? await this.services.queue.add('sale',{scope:runtime.prefix,run, resource, accountId:account.id},{...opts,attempts:3,backoff:{type:'exponential',delay:200}})
      : await this.services.queue.add('probe',{scope:runtime.prefix,mode:'ok'},opts);
    return {event, resource, receipt:stored.id, job:job.id};
  }
}
@Module({ controllers: runtime.simulation ? [Diagnostics, SimulationInbox, LabController] : [Diagnostics], providers: [Dependencies, { provide:'LAB_DATABASE', inject:[Dependencies], useFactory:(services: Dependencies) => services.db }] })
class ApiModule {}
async function start() {
  const adapter = new FastifyAdapter({
    bodyLimit: 4096,
    genReqId: () => randomUUID(),
    logger: false,
  });
  adapter.getInstance().addContentTypeParser('image/png', {parseAs:'buffer', bodyLimit:512 * 1024}, (_request, body, done) => done(null,body));
  adapter.getInstance().addHook('onRequest', async (req, reply) => {
    reply.header('x-request-id', req.id);
  });
  const app = await NestFactory.create<NestFastifyApplication>(
    ApiModule,
    adapter,
    { logger: false },
  );
  const { auth } = app.get(Dependencies);
  const server = adapter.getInstance();
  const synthetic=runtime.simulation && runtime.environment==='testing' && process.env.F07_PROFILE==='fixture';
  server.addHook('onRequest', async (req,reply) => {
    if(synthetic && req.method==='POST' && req.routeOptions.url===endpoint)return;
    return auth.guard(req,reply);
  });
  if(runtime.simulation && runtime.environment==='testing' && process.env.FRONTEND_TEST==='private'){
    registerSnapshots(server,app.get(Dependencies).db);
    registerCatalog(server,app.get(Dependencies).db);
    registerOperational(server,app.get(Dependencies).db);
    registerApiUsage(server,app.get(Dependencies).db);
  }
  if(synthetic)registerInbox(server,app.get(Dependencies).db);
  if (runtime.environment==='testing' && runtime.simulation && process.env.F05_SECRET) {
    if(process.env.VAULT_ACTIVE) server.route({method:['GET','POST'],url:'/auth/mercadolibre/connection',
      handler:async(_req,reply)=>reply.code(401).send()});
    server.post('/auth/mercadolibre/start', (req,reply)=>auth.authorize(req,reply,true));
    server.post('/auth/mercadolibre/callback', (req,reply)=>auth.authorize(req,reply,false));
  }
  server.post('/auth/login', async (req,reply) => {
    try { return await auth.login(req,reply); }
    catch { log.warn({event:'login_unavailable'},'Acceso administrativo'); return reply.code(503).send({statusCode:503}); }
  });
  // guard handles these replies. A missing guard must never grant access.
  server.get('/auth/session', async (_req,reply) => reply.code(401).send());
  server.post('/auth/logout', async (_req,reply) => reply.code(401).send());
  app.useGlobalFilters(new Errors());
  app.enableShutdownHooks();
  const doc = new DocumentBuilder()
    .setTitle('Lumaes Manager · Diagnóstico')
    .setVersion('0.1.0')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  await app.listen(3001, '0.0.0.0');
}
void start().catch(() => {
  log.fatal('Inicio de API fallido');
  process.exitCode = 1;
});
