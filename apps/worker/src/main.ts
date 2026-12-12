import { writeFile, rename } from 'node:fs/promises';
import { Worker } from 'bullmq';
import { queueName, type LabJob } from '@lumaes/contracts';
import { openDatabase } from '@lumaes/database';
import { databaseUrl, readConfig, checkJob } from '@lumaes/config';
import { log } from '@lumaes/shared';

const config = readConfig();
const db = config.simulation ? openDatabase(databaseUrl()) : undefined;
const modulePath = '/workspace/packages/integrations/mercadolibre/automation.mjs';
const worker = new Worker<LabJob>(
  queueName,
  async (job) => {
    checkJob(job.data.scope);
    if (job.name === 'sale' && 'run' in job.data && db) {
      const { processSale } = await import(modulePath);
      return processSale(job.data, db);
    }
    if (!('mode' in job.data)) throw Error('Tarea inválida');
    if (
      job.name !== 'probe' ||
      !['ok', 'retry', 'fail'].includes(job.data.mode)
    )
      throw Error('Tarea inválida');
    if (
      job.data.mode === 'fail' ||
      (job.data.mode === 'retry' && job.attemptsMade === 0)
    )
      throw Error('Fallo ficticio');
    log.info(
      { jobId: job.id, attempt: job.attemptsMade + 1 },
      'Diagnóstico procesado',
    );
    return { processed: true };
  },
  {
    prefix: config.prefix,
    connection: { ...config.redis, maxRetriesPerRequest: null },
    concurrency: 2,
  },
);
worker.on('error', () => log.warn('Conexión de worker en recuperación'));
worker.on('failed', (job) => log.warn({ jobId: job?.id }, 'Intento fallido'));
const pulse = setInterval(async () => {
  try {
    const client = await worker.client;
    if (client.status !== 'ready' || !worker.isRunning()) return;
    await writeFile('/tmp/lumaes-heartbeat.new', String(Date.now()));
    await rename('/tmp/lumaes-heartbeat.new', '/tmp/lumaes-heartbeat');
  } catch {
    log.warn('Pulso de worker pendiente');
  }
}, 3000);
async function stop() {
  clearInterval(pulse);
  await worker.close();
  await db?.$disconnect();
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
