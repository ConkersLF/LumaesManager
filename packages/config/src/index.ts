type Env = Record<string, string | undefined>;
const known = new Set([
  'APP_ENV', 'ML_MODE', 'RESOURCE_ENV', 'LUMAES_API_BASE_URL',
  'SIM_BASE_URL', 'SIM_TIMEOUT_MS', 'SIM_CLOCK', 'SIM_KEY', 'LAB_LOCAL_PREVIEW',
  'REDIS_PASSWORD', 'DATABASE_URL',
]);
export const apiOrigin = 'http://api:3001';
export const simulatorOrigin = 'http://wiremock:8080';

export function capabilities(env: Env = process.env) {
  for (const name of Object.keys(env)) {
    if (/^(ML_|MELI_|MERCADOLIBRE_|SIM_|LAB_|LUMAES_|RESOURCE_|APP_ENV|REDIS_|DATABASE_)/i.test(name) && !known.has(name))
      throw Error('Variable de integración desconocida');
  }
  const environment = env.APP_ENV;
  if (environment !== 'development' && environment !== 'testing' && environment !== 'production')
    throw Error('Ambiente inválido');
  if (env.ML_MODE !== 'disabled') throw Error('Modo no disponible');
  if (env.RESOURCE_ENV !== environment) throw Error('Recursos incompatibles');
  if (env.LUMAES_API_BASE_URL !== undefined && env.LUMAES_API_BASE_URL !== apiOrigin)
    throw Error('Destino de API inválido');
  const simulation = env.SIM_BASE_URL !== undefined;
  if (simulation && (environment === 'production' || env.SIM_BASE_URL !== simulatorOrigin))
    throw Error('Simulación prohibida');
  if (!simulation && Object.keys(env).some(k => /^(SIM_|LAB_)/.test(k)))
    throw Error('Configuración de laboratorio incompleta');
  if (env.LAB_LOCAL_PREVIEW !== undefined && !['true', 'false'].includes(env.LAB_LOCAL_PREVIEW))
    throw Error('Vista previa inválida');
  if (env.SIM_TIMEOUT_MS !== undefined) {
    const ms = Number(env.SIM_TIMEOUT_MS);
    if (!Number.isInteger(ms) || ms < 20 || ms > 10000) throw Error('Timeout inválido');
  }
  return {
    environment, simulation, remoteRead: false, remoteWrite: false,
    prefix: 'lumaes-' + environment + (simulation ? '-sim' : '-off'),
  } as const;
}

export function requireOperation(operation: 'lab' | 'reset' | 'adapter' | 'remoteRead' | 'remoteWrite', env: Env = process.env) {
  const policy = capabilities(env);
  if ((operation === 'lab' || operation === 'reset') && policy.simulation && env.SIM_KEY?.trim()) return;
  if (operation === 'adapter' && policy.simulation) return;
  throw Error('Operación no disponible');
}

export function labEnabled(env: Env = process.env) {
  try { requireOperation('lab', env); return true; }
  catch { return false; }
}

export function localResources(env: Env = process.env) {
  const policy = capabilities(env);
  if (policy.environment === 'production') throw Error('Infraestructura productiva no disponible');
  const testing = policy.environment === 'testing';
  return {
    ...policy,
    dbHost: testing ? 'postgres-testing' : 'postgres',
    dbName: testing ? 'lumaes_test' : 'lumaes',
    redisHost: testing ? 'redis-testing' : 'redis',
  };
}

export function requireTesting(env: Env = process.env) {
  if (localResources(env).environment !== 'testing') throw Error('Solo testing');
}

export function checkJob(scope: unknown, env: Env = process.env) {
  if (scope !== localResources(env).prefix) throw Error('Trabajo de otro entorno');
}

export function readConfig(env: Env = process.env) {
  const policy = localResources(env);
  if (!env.REDIS_PASSWORD?.trim() || env.REDIS_PASSWORD.startsWith('testing-') !== (policy.environment === 'testing'))
    throw Error('Credencial Redis incompatible');
  return {
    ...policy,
    redis: { host: policy.redisHost, port: 6379, password: env.REDIS_PASSWORD },
    version: '0.1.0',
  };
}

export function databaseUrl(env: Env = process.env, migration = false) {
  const policy = localResources(env);
  const role = migration ? 'lumaes_migrate' : 'lumaes_app';
  const password = env.DATABASE_URL?.match(/^postgresql:\/\/[^:]+:([a-zA-Z0-9_-]+)@/)?.[1];
  if (!password || password.startsWith('testing-') !== (policy.environment === 'testing') ||
      env.DATABASE_URL !== `postgresql://${role}:${password}@${policy.dbHost}:5432/${policy.dbName}`)
    throw Error('Destino de base inválido');
  return env.DATABASE_URL;
}
