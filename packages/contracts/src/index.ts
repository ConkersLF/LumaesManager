export const queueName = 'lumaes-diagnostics';
export type ProbeMode = 'ok' | 'retry' | 'fail';
export interface Probe {
  mode: ProbeMode;
}
export interface Readiness {
  status: 'ready' | 'unavailable';
  environment: string;
  version: string;
}

export type LabJob = { scope: string } & (Probe | {run: string; resource: string; accountId: string});
export * from './admin-sales';
