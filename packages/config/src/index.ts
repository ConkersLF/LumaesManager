export function readConfig(env = process.env) {
  if (
    !['development', 'testing'].includes(env.APP_ENV ?? '') ||
    env.ML_MODE !== 'disabled'
  )
    throw Error('Ambiente o integración inválidos');
  if (!env.REDIS_PASSWORD) throw Error('Falta la credencial local de Redis');
  return {
    environment: env.APP_ENV!,
    redis: { host: 'redis', port: 6379, password: env.REDIS_PASSWORD },
    version: '0.1.0',
  };
}
export function databaseUrl(env = process.env) {
  const url = new URL(env.DATABASE_URL ?? '');
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== 'postgres' ||
    url.pathname !== '/lumaes' ||
    url.username !== 'lumaes_app'
  )
    throw Error('Destino de aplicación inválido');
  return url.href;
}
