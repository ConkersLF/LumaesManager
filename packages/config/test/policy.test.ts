import { describe, expect, it } from 'vitest';
import {
  capabilities, checkJob, databaseUrl, labEnabled, localResources, readConfig,
  requireOperation, requireTesting, simulatorOrigin,
} from '../src';

const development = { APP_ENV: 'development', RESOURCE_ENV: 'development', ML_MODE: 'disabled' };
const testing = { ...development, APP_ENV: 'testing', RESOURCE_ENV: 'testing' };
const production = { ...development, APP_ENV: 'production', RESOURCE_ENV: 'production' };
const sim = { SIM_BASE_URL: simulatorOrigin, SIM_KEY: 'fixture' };
const db = 'postgresql://lumaes_app:fixture@postgres:5432/lumaes';
const testDb = 'postgresql://lumaes_app:testing-fixture@postgres-testing:5432/lumaes_test';

describe('F03: capacidades locales', () => {
  it.each([development, testing])('permite simulación explícita en $APP_ENV', env => {
    expect(capabilities(env).simulation).toBe(false);
    expect(labEnabled({ ...env, ...sim })).toBe(true);
    expect(() => requireOperation('reset', { ...env, ...sim })).not.toThrow();
    expect(() => requireOperation('remoteWrite', { ...env, ...sim })).toThrow();
  });
  it('acepta producción deshabilitada sin recursos locales', () => {
    expect(capabilities(production)).toMatchObject({ simulation: false, remoteRead: false, remoteWrite: false });
    expect(() => localResources(production)).toThrow();
  });
  it.each(['lab','reset','adapter','remoteRead','remoteWrite'] as const)('deniega %s en producción', operation => {
    expect(() => requireOperation(operation, production)).toThrow();
  });
  it.each([
    { ...testing, APP_ENV: 'staging' }, { ...testing, ML_MODE: 'other' },
    { ...testing, ML_MODE: 'real' }, { ...production, ML_MODE: 'automation' },
    { ...production, ...sim }, { ...testing, ML_UNKNOWN: 'x' },
    { ...testing, SIM_BASE_URL: 'https://example.invalid' },
    { ...testing, LUMAES_API_BASE_URL: 'http://api:3001@other' },
    { ...testing, SIM_KEY: 'fixture' }, { ...testing, RESOURCE_ENV: 'development' },
    { ...testing, ML_MODE: undefined }, { ...testing, REDIS_URL: 'redis://other' },
  ])('rechaza configuración incompatible %#', env => {
    expect(() => capabilities(env)).toThrow();
    expect(labEnabled(env)).toBe(false);
  });
  it('deniega escritura en monitoreo y no selecciona adaptador real', () => {
    const env = { ...production, ML_MODE: 'monitoring' };
    expect(() => requireOperation('remoteWrite', env)).toThrow();
    expect(() => requireOperation('adapter', env)).toThrow();
  });
  it('exige llave para el laboratorio y separa la capacidad del adaptador', () => {
    expect(labEnabled({ ...testing, SIM_BASE_URL: simulatorOrigin })).toBe(false);
    expect(() => requireOperation('adapter', testing)).toThrow();
  });
  it('separa colas y rechaza trabajos ajenos o anteriores', () => {
    const scope = localResources(testing).prefix;
    expect(scope).not.toBe(localResources(development).prefix);
    expect(() => checkJob(scope, development)).toThrow();
    expect(() => checkJob(scope, { ...testing, ...sim })).toThrow();
    expect(() => checkJob(undefined, testing)).toThrow();
    expect(() => checkJob(scope, testing)).not.toThrow();
  });
  it('impide escrituras de prueba en desarrollo', () => {
    expect(() => requireTesting(development)).toThrow();
    expect(() => requireTesting(testing)).not.toThrow();
  });
  it('separa el destino y la credencial de Redis', () => {
    expect(readConfig({ ...testing, REDIS_PASSWORD: 'testing-fixture' }).redis.host).toBe('redis-testing');
    expect(() => readConfig({ ...testing, REDIS_PASSWORD: 'fixture' })).toThrow();
    expect(() => readConfig({ ...development, REDIS_PASSWORD: 'testing-fixture' })).toThrow();
  });
  it('rechaza cruces PostgreSQL y parámetros adicionales', () => {
    expect(databaseUrl({ ...development, DATABASE_URL: db })).toBe(db);
    expect(databaseUrl({ ...testing, DATABASE_URL: testDb })).toBe(testDb);
    expect(() => databaseUrl({ ...testing, DATABASE_URL: db })).toThrow();
    expect(() => databaseUrl({ ...development, DATABASE_URL: testDb })).toThrow();
    expect(() => databaseUrl({ ...testing, DATABASE_URL: testDb + '?host=postgres' })).toThrow();
    expect(() => databaseUrl({ ...testing, DATABASE_URL: testDb }, true)).toThrow();
  });
});
