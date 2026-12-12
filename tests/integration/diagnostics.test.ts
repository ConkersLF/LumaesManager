import { authenticated } from './admin-fixture';
import { requireTesting } from '../../packages/config/src';
import { beforeAll, expect, it } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
requireTesting();
const api = 'http://api:3001';
let cookie = '';
function authorizedFetch(url:string,init:RequestInit={}) {
  return fetch(url,{...init,headers:{...init.headers,cookie,'x-lumaes-action':'1'}});
}
beforeAll(async () => {
  const response = await authorizedFetch(api + '/health/ready', { redirect: 'error' });
  expect(await response.json()).toMatchObject({ environment: 'testing', status: 'ready' });
  cookie = (await authenticated()).cookie;
});
it('publica disponibilidad, OpenAPI y estado web', async () => {
  const live = await authorizedFetch(api + '/health/live');
  expect(live.headers.get('x-request-id')).toBeTruthy();
  expect(await live.json()).toEqual({ status: 'live' });
  expect(await (await authorizedFetch(api + '/health/ready')).json()).toMatchObject({
    status: 'ready',
    version: '0.1.0',
  });
  expect(await (await authorizedFetch(api + '/docs-json')).json()).toHaveProperty(
    'paths./health/ready',
  );
  expect(await (await authorizedFetch('http://web:3000')).text()).toContain(
    'Sistema disponible',
  );
});
it('rechaza una acción desconocida', async () => {
  expect(
    (
      await authorizedFetch(api + '/diagnostics/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"mode":"external"}',
      })
    ).status,
  ).toBe(400);
});
it.each([
  ['ok', 'completed', 1],
  ['retry', 'completed', 2],
  ['fail', 'failed', 3],
])(
  'procesa %s con el presupuesto previsto',
  async (mode, state, attempts) => {
    const posted = await authorizedFetch(api + '/diagnostics/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    expect(posted.status).toBe(201);
    const { id } = await posted.json();
    for (let i = 0; i < 35; i++) {
      const result = await (
        await authorizedFetch(api + '/diagnostics/jobs/' + id)
      ).json();
      if (result.state === state) {
        expect(result.attempts).toBe(attempts);
        return;
      }
      await delay(150);
    }
    throw Error('La tarea no alcanzó el estado previsto');
  },
  8000,
);
