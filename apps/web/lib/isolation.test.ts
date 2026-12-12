import { afterEach, expect, it, vi } from 'vitest';
import { denyIfLabDisabled } from './bff-guards';
import { triggerWiremockGlobalReset } from './lab-client';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each([
  ['production', 'disabled'],
  ['development', 'monitoring'],
  ['testing', 'automation'],
])('el BFF deniega laboratorio y reset en %s / %s', async (environment, mode) => {
  vi.stubEnv('APP_ENV', environment);
  vi.stubEnv('RESOURCE_ENV', environment);
  vi.stubEnv('ML_MODE', mode);
  vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
  vi.stubEnv('SIM_KEY', 'fixture');
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  expect(denyIfLabDisabled()?.status).toBe(404);
  expect((await triggerWiremockGlobalReset()).ok).toBe(false);
  expect(request).not.toHaveBeenCalled();
});
it('bloquea un destino BFF distinto incluso con perfil de simulación', () => {
  vi.stubEnv('APP_ENV', 'development');
  vi.stubEnv('RESOURCE_ENV', 'development');
  vi.stubEnv('ML_MODE', 'disabled');
  vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
  vi.stubEnv('SIM_KEY', 'fixture');
  vi.stubEnv('LUMAES_API_BASE_URL', 'https://example.invalid');
  expect(denyIfLabDisabled()?.status).toBe(404);
});
