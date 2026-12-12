import { requireOperation } from '@lumaes/config';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { parseListingRule } from './listing-rule';
import { Inject } from '@nestjs/common';
import type { openDatabase } from '@lumaes/database';
import type { LabOrderDetail } from '@lumaes/contracts/dist/contracts';
import { DEMO_ORDERS } from '@lumaes/contracts/dist/demo-data';
import { contactLabels, projectLabOrder, type Frame } from './lab-order';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BadRequestException, Body, ConflictException, Controller, StreamableFile, ForbiddenException, Get, Headers, NotFoundException, Param, Post, Query, ServiceUnavailableException } from '@nestjs/common';
import { computeDemoDashboardSummary, getDemoOrderDetail, LAB_SCENARIO_CATALOG, queryDemoOrders } from '@lumaes/contracts/dist/demo-data';
import type { LabTimelineStep, OrderQueueFilter } from '@lumaes/contracts/dist/contracts';

const execute = promisify(execFile);
interface Result { run: string; timeline: Frame[]; expectedError?: number }

function timeline(result: Result, createdAt: string) {
  const steps: LabTimelineStep[] = [];
  function add(stage: LabTimelineStep['stage'], title: string, detail: string, status: LabTimelineStep['status'] = 'ok', at = createdAt) {
    steps.push({ id: result.run + '-' + steps.length, at, stage, title, detail, status });
  }
  for (const frame of result.timeline) {
    if (frame.automation) {
      add('event','Automatización de venta',contactLabels[frame.automation],frame.automation === 'uncertain' ? 'uncertain' : 'ok');
    } else if (frame.arrivals) {
      for (const arrival of frame.arrivals) add('receipt', 'Evento recibido', arrival.receipt, 'ok', arrival.simulatedAt);
    } else if (frame.policy) {
      add('eligibility', frame.policy.allowed ? 'Contacto permitido' : 'Contacto restringido', frame.policy.reason, frame.policy.allowed ? 'ok' : 'warning');
    } else if (frame.messages) {
      for (const message of frame.messages) add(message.from === 'buyer' ? 'reply' : 'message', message.from === 'buyer' ? 'Respuesta del comprador' : 'Mensaje del vendedor', message.text ?? message.file?.mime ?? 'Adjunto', 'ok', message.date);
    } else if (frame.uncertain) {
      add('message', 'Envío incierto', 'Sin confirmación de entrega al enviar.', 'uncertain');
    } else {
      add(frame.order || frame.changed ? 'order' : 'event', frame.order || frame.changed ? 'Pedido consultado' : 'Evento del simulador', JSON.stringify(frame));
    }
  }
  if (result.expectedError !== undefined) add('error', 'Fallo simulado', String(result.expectedError), 'error');
  return steps;
}

@Controller('api/v1/lab')
export class LabController {
  constructor(@Inject('LAB_DATABASE') private readonly db: ReturnType<typeof openDatabase>) {}
  private async allOrders() {
    const rows = await this.db.labOrderProjection.findMany();
    return [...DEMO_ORDERS, ...rows.map(row => row.detail as unknown as LabOrderDetail)];
  }
  private running = 0;
  private resetting = false;

  @Get('dashboard/summary') async summary() { return computeDemoDashboardSummary(await this.allOrders()); }
  @Get('listing-rules') async rules() {
    const modulePath = '/workspace/packages/integrations/mercadolibre/automation.mjs';
    const {listingRules} = await import(modulePath);
    return listingRules(this.db);
  }
  @Post('guides') async createGuide(@Headers('x-lab-key') key:string,@Body() body:unknown) {
    this.authorize(key);
    if (!Buffer.isBuffer(body) || !body.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) throw new BadRequestException();
    try {
      await sharp(body,{limitInputPixels:8_000_000,failOn:'warning'}).raw().toBuffer();
    } catch { throw new BadRequestException(); }
    const id = 'upload-'+createHash('sha256').update(body).digest('hex')+'-v1';
    await this.db.labGuide.createMany({data:{id,png:new Uint8Array(body)},skipDuplicates:true});
    return {id,guidePath:'/api/v1/lab/guides/'+id};
  }
  @Post('listing-rules') async createRule(@Headers('x-lab-key') key:string,@Body() body:unknown) {
    this.authorize(key);
    const rule = parseListingRule(body);
    const modulePath = '/workspace/packages/integrations/mercadolibre/automation.mjs';
    const {listingRules,guideBytes} = await import(modulePath);
    if ((await listingRules()).some((r:{id:string})=>r.id===rule.id)) throw new ConflictException();
    if ('guide' in rule && !(await guideBytes(rule.guide,this.db))) throw new BadRequestException();
    const saved = await this.db.labListingRule.createMany({data:{id:rule.id,rule},skipDuplicates:true});
    if (!saved.count) throw new ConflictException();
    return rule;
  }
  @Get('guides/:id') async guide(@Param('id') id: string) {
    const modulePath = '/workspace/packages/integrations/mercadolibre/automation.mjs';
    const {guideBytes} = await import(modulePath);
    const bytes = await guideBytes(id,this.db);
    if (!bytes) throw new NotFoundException();
    return new StreamableFile(bytes,{type:'image/png',length:bytes.length});
  }
  @Get('scenarios') catalog() { return LAB_SCENARIO_CATALOG; }
  @Get('orders/:id') async detail(@Param('id') id: string) {
    const order = getDemoOrderDetail(id) ?? (await this.db.labOrderProjection.findUnique({where:{id}}))?.detail;
    if (!order) throw new NotFoundException();
    return order;
  }
  @Get('orders') async orders(@Query() q: Record<string,string>) {
    const queues = ['all','today','awaiting_reply','needs_review','incomplete','near_deadline','overdue','exceptions'];
    if (Object.values(q).some(v => typeof v !== 'string' || v.length > 256) ||
      (q.queue !== undefined && !queues.includes(q.queue)) ||
      (q.paymentStatus !== undefined && !['confirmed','pending','unpaid','unknown'].includes(q.paymentStatus)) ||
      (q.personalized !== undefined && !['true','false'].includes(q.personalized)) ||
      (q.limit !== undefined && !/^(?:[1-9]|[1-4][0-9]|50)$/.test(q.limit))) throw new BadRequestException();
    const orders = await this.allOrders();
    try {
      return queryDemoOrders({...q, queue: q.queue as OrderQueueFilter, limit: Number(q.limit || 20), personalized: q.personalized === undefined ? undefined : q.personalized === 'true'}, orders);
    } catch { throw new BadRequestException(); }
  }
  private authorize(key?: string) {
    requireOperation('lab');
    if (!process.env.SIM_KEY || key !== process.env.SIM_KEY) throw new ForbiddenException();
  }
  @Post('runs') async run(@Headers('x-lab-key') key: string, @Body() body: {scenarioId?: string}) {
    this.authorize(key);
    const scenario = LAB_SCENARIO_CATALOG.find(item => item.id === body?.scenarioId);
    if (!scenario) throw new BadRequestException();
    if (this.resetting || this.running >= 4) throw new ConflictException();
    this.running++;
    const createdAt = new Date().toISOString();
    try {
      const {stdout} = await execute(process.execPath, ['/lab/lab.mjs','run',scenario.id], {timeout:30000});
      const result: Result = JSON.parse(stdout);
      const detail = projectLabOrder(result.run, scenario.id, result.timeline, createdAt);
      if (detail) await this.db.labOrderProjection.create({data:{id:detail.id, detail:JSON.parse(JSON.stringify(detail))}});
      return { orderId:detail?.id, runId: result.run, scenarioId: scenario.id, scenarioName: scenario.name, category: scenario.category, source:'api', createdAt, timeline: timeline(result,createdAt) };
    } catch { throw new ServiceUnavailableException(); }
    finally { this.running--; }
  }
  @Post('reset') async reset(@Headers('x-lab-key') key: string, @Body() body: {scope?: string; confirm?: boolean}) {
    this.authorize(key);
    requireOperation('reset');
    if (body?.scope !== 'wiremock' || body.confirm !== true) throw new BadRequestException();
    if (this.running || this.resetting) throw new ConflictException();
    this.resetting = true;
    try {
      await execute(process.execPath, ['/lab/lab.mjs','reset'], {timeout:4000});
      return {scope:'wiremock'};
    } catch { throw new ServiceUnavailableException(); }
    finally { this.resetting = false; }
  }
}
