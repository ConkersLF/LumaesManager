// Offline probe: build a scratch filesystem with synthetic paths only.
import { copyFile, mkdir, mkdtemp, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = await mkdtemp(join(tmpdir(), 'lumaes-ignore-'));
const source = join(root, 'context');
const output = join(root, 'result');
await mkdir(source);
await copyFile(new URL('../.dockerignore', import.meta.url), join(source, '.dockerignore'));
const excluded = [
  '.env', '.env.testing', 'demo.env', 'demo.env.local', 'nested/.env.local',
  '.npmrc', 'nested/.npmrc.private', '.local/data', 'x.pem', 'x.key', 'x.pfx',
  'x.crt', 'x.p12', 'x.jks', 'x.kdbx', 'file.sqlite', 'data.db', 'data.dump',
  'data.sql.gz', 'x.bak', 'backups/b', 'temp/f', 'tmp/f', 'docs/ui.md',
  'capture.zip', 'capturas/demo.png', 'config.private.json', 'work.tmp',
];
const included = [
  'package.json', 'pnpm-workspace.yaml', 'pnpm-lock.yaml', 'apps/api/src/main.ts',
  'packages/database/prisma/schema.prisma', 'packages/database/prisma/migrations/fixture/migration.sql',
  'infrastructure/mock-mercadolibre/catalog.json', 'infrastructure/mock-mercadolibre/guides/demo.png',
  'packages/integrations/mercadolibre/simulated.mts', 'tests/integration/diagnostics.test.ts',
];
for (const file of [...excluded, ...included]) {
  const target = join(source, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, 'fixture');
}
await writeFile(join(source, 'Dockerfile'), 'FROM scratch\nCOPY . /\n');
execFileSync('docker', ['build', '--network=none', '--output', 'type=local,dest=' + output, source], { stdio: 'inherit' });
for (const file of excluded) await assert.rejects(access(join(output, file)), { code: 'ENOENT' });
for (const file of included) await access(join(output, file));
console.log('PASS dockerignore', excluded.length, 'excluded', included.length, 'included');
