import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Queue, Worker } from 'bullmq';
import { expect, it } from 'vitest';
import { readConfig, requireTesting } from '@lumaes/config';
import { readJob } from '../src/read-job';

requireTesting();

it.each(['probe', 'sale', 'remove'])('lectura con barrera: %s', async (name) => {
  const config = readConfig();
  if (config.environment !== 'testing') throw Error('Solo testing');
  const queue = new Queue('barrier-' + randomUUID(), { connection: config.redis });
  const outcome = name === 'sale' ? { status: 'standard' } : { processed: true };
  const worker = new Worker(queue.name, async () => outcome, {
    connection: config.redis,
    autorun: false,
  });
  try {
    const { id } = await queue.add(name, {});
    const result = await readJob(async () => {
      const job = await queue.getJob(id!);
      if (job && !worker.isRunning()) {
        expect(job.attemptsMade).toBe(0);
        const done = once(worker, 'completed');
        void worker.run();
        await done;
        const fresh = await queue.getJob(id!);
        expect(fresh?.attemptsMade).toBe(1);
        expect(fresh?.returnvalue).toEqual(outcome);
        if (name === 'remove') await fresh!.remove();
      }
      return job;
    });
    if (name === 'remove') {
      expect(result).toBeUndefined();
      expect(await readJob(() => queue.getJob(id!))).toBeUndefined();
    } else {
      expect(result?.state).toBe('completed');
      expect.soft(result?.attempts).toBe(1);
      expect(result?.outcome).toEqual(outcome);
    }
  } finally {
    await worker.close();
    await queue.close();
  }
});

it('no publica un resultado terminal si cambia el estado entre lecturas', async () => {
  const { Job } = await import('bullmq');
  const { vi } = await import('vitest');
  const queue = new Queue('transition-' + randomUUID(), { connection: readConfig().redis });
  try {
    const job = new Job(queue, 'sale', {});
    vi.spyOn(job, 'getState').mockResolvedValueOnce('active').mockResolvedValueOnce('completed');
    job.returnvalue = { status: 'standard' };
    expect(await readJob(async () => job)).toMatchObject({ state: 'unknown', outcome: null });
  } finally {
    await queue.close();
  }
});
