import type { Job } from 'bullmq';

// getState consults Redis, but does not refresh the fields of the Job.
export async function readJob(load: () => Promise<Job | undefined>) {
  const first = await load();
  if (!first) return;
  const state = await first.getState();
  const current = await load();
  if (!current) return;
  const confirmed = await current.getState();
  const { name, attemptsMade: attempts } = current;
  if (confirmed === 'unknown' && !(await load())) return;
  if (
    state !== confirmed ||
    first.timestamp !== current.timestamp ||
    first.name !== name ||
    ((state === 'completed' || state === 'failed') && current.finishedOn == null)
  ) {
    return { name, state: 'unknown' as const, attempts, outcome: null };
  }
  return {
    name,
    state,
    attempts,
    outcome: state === 'completed' ? current.returnvalue : null,
  };
}
