import pino from 'pino';
export const log = pino({
  redact: ['password', 'token', 'headers.authorization'],
});
