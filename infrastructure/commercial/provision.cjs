'use strict';
const { random, hash, check, ringMarker, validKey32, validateRing, open, file, optionalFile } = require('./common.cjs');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

function readOwnedFile(p, expectedUid) {
  const st = fs.lstatSync(p);
  check(st.isFile() && st.uid === expectedUid && st.nlink === 1 && !(st.mode & 0o077) && st.size > 0 && st.size <= 65536);
  return fs.readFileSync(p, 'utf8');
}

function runSetClient() {
  const cfg = JSON.parse(readOwnedFile('/keys/api/config', 1000));
  check(cfg && cfg.version === 1 && cfg.lab === false && cfg.client_deferred === true);
  check(!fs.existsSync('/keys/api/client'));
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  check(typeof input.client === 'string' && /^[!-~]+$/.test(input.client));
  const pkce = readOwnedFile('/keys/api/pkce', 1000);
  const ring = JSON.parse(readOwnedFile('/keys/api/vault_keys', 1000));
  validateRing(ring, pkce, [input.client]);
  fs.writeFileSync('/keys/api/client', input.client, { flag: 'wx', mode: 0o400 });
  fs.chownSync('/keys/api/client', 1000, 1000);
}

function runSetTunnel() {
  check(fs.existsSync('/keys/tunnel'));
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const raw = typeof input.tunnelJson === 'string' ? JSON.parse(input.tunnelJson) : input.tunnelJson;
  check(
    raw &&
      typeof raw === 'object' &&
      !Array.isArray(raw) &&
      typeof raw.AccountTag === 'string' &&
      /^[0-9a-f]{32}$/i.test(raw.AccountTag) &&
      typeof raw.TunnelID === 'string' &&
      /^[0-9a-f-]{36}$/i.test(raw.TunnelID) &&
      typeof raw.TunnelSecret === 'string' &&
      raw.TunnelSecret.length >= 32,
  );
  const dest = '/keys/tunnel/tunnel.json';
  if (input.replace === true && fs.existsSync(dest)) fs.unlinkSync(dest);
  check(!fs.existsSync(dest));
  fs.writeFileSync(dest, JSON.stringify({ AccountTag: raw.AccountTag, TunnelID: raw.TunnelID, TunnelSecret: raw.TunnelSecret }), {
    flag: 'wx',
    mode: 0o400,
  });
  fs.chownSync(dest, 65532, 65532);
}

function run() {
  const modeArg = process.argv[2];
  if (modeArg === 'set-client') return runSetClient();
  if (modeArg === 'set-tunnel') return runSetTunnel();

  check(!fs.readdirSync('/prior').length);
  const lab = modeArg === 'synthetic';
  const restoring = modeArg === 'restore';

  let base;
  let input;
  let restoredRing = null;
  let restoredPkce = null;
  let deferClient = false;

  if (restoring) {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
    check(validKey32(input.key) && typeof input.box === 'string');
    const bundle = open(input.key, 'commercial-backup-v1', input.box);
    const i = bundle?.dump?.installation?.[0];
    check(i && i.version === 1 && typeof i.id === 'string' && /^[0-9a-f-]{36}$/.test(i.id));
    restoredRing = bundle.vault_keys || { active: 'k1', keys: { k1: bundle.vault } };
    restoredPkce = bundle.pkce;
    validateRing(restoredRing, restoredPkce);
    check(i.marker === ringMarker(restoredRing, restoredPkce, i.id) || (bundle.vault && i.marker === hash(bundle.vault + restoredPkce + i.id)));
    deferClient = input.deferClient === true && !i.lab;
    if (deferClient) {
      check(input.client === undefined || input.client === null);
    } else {
      check(typeof input.client === 'string' && /^[!-~]+$/.test(input.client));
    }
    check(typeof input.owner === 'string' && input.owner.length >= 20);
    base = {
      version: 1,
      id: i.id,
      lab: Boolean(i.lab),
      app: i.app,
      seller: i.seller,
    };
  } else {
    input = lab
      ? { owner: random(), client: random(), seller: '9007199254740993123' }
      : JSON.parse(fs.readFileSync(0, 'utf8'));
    deferClient = input.deferClient === true && !lab;
    if (deferClient) {
      check(input.client === undefined || input.client === null);
    } else {
      check(typeof input.client === 'string' && /^[!-~]+$/.test(input.client));
    }
    check(typeof input.owner === 'string' && input.owner.length >= 20);
    check(typeof input.seller === 'string' && /^[1-9]\d{0,19}$/.test(input.seller));
    base = {
      version: 1,
      id: crypto.randomUUID(),
      lab,
      app: lab ? '7007' : '1932960715884204',
      seller: input.seller,
    };
  }

  const roles = ['web', 'api', 'receiver', 'proxy'];
  for (const name of [...roles, 'admin', 'pg', 'redis']) check(!fs.readdirSync('/keys/' + name).length);
  const hasTunnelDir = fs.existsSync('/keys/tunnel');
  if (hasTunnelDir) check(!fs.readdirSync('/keys/tunnel').length);

  function write(path, value, uid = 1000) {
    const p = '/keys/' + path;
    fs.writeFileSync(p, value, { flag: 'wx', mode: uid === 1000 || uid === 65532 ? 0o400 : 0o444 });
    fs.chownSync(p, uid, uid);
  }

  const creds = {
    postgres: random(),
    oauth: random(),
    intake: random(),
    audit: random(),
    archive: random(),
    panel: random(),
    vault: restoredRing ? restoredRing.keys[restoredRing.active] : random(),
    pkce: restoredPkce || random(),
    redis: random(),
    salt: random(),
    csrf: random(),
  };
  const ring = restoredRing || { active: 'k1', keys: { k1: creds.vault } };
  validateRing(ring, creds.pkce, [
    creds.postgres,
    creds.oauth,
    creds.intake,
    creds.audit,
    creds.archive,
    creds.panel,
    creds.redis,
    creds.salt,
    creds.csrf,
    input.client,
  ]);
  for (const k of ['postgres', 'oauth', 'intake', 'audit', 'archive', 'panel', 'redis', 'salt', 'csrf']) {
    check(validKey32(creds[k]));
  }

  const ownerDigest = crypto.scryptSync(input.owner, creds.salt, 32).toString('hex');
  const marker = ringMarker(ring, creds.pkce, base.id);

  write('pg/pass', creds.postgres, 0);
  write(
    'redis/users',
    'user default on #' +
      crypto.createHash('sha256').update(creds.redis).digest('hex') +
      ' ~flow:* ~prepare:* +get +set +del +getdel +eval +ping +info +client|setinfo\n',
    0,
  );

  const certs = {};
  for (const role of roles) {
    const path = '/tmp/' + role;
    const cert = execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '90',
        '-keyout',
        path,
        '-subj',
        '/CN=' + role,
        '-addext',
        'subjectAltName=DNS:' + role,
      ],
      { stdio: ['ignore', 'pipe', 'ignore'] },
    );
    certs[role] = cert;
    write(role + '/key', fs.readFileSync(path));
    write(role + '/cert', cert);
    if (role !== 'proxy') write('proxy/' + role, cert);
  }
  write('web/api', certs.api);
  write('web/proxy', certs.proxy);
  write('api/proxy', certs.proxy);
  write('api/web', certs.web);
  write('receiver/proxy', certs.proxy);
  if (hasTunnelDir) write('tunnel/proxy.crt', certs.proxy, 65532);

  write('web/config', JSON.stringify({ ...base, role: 'web' }));
  write('web/db_pass', creds.panel);
  write('web/owner_salt', creds.salt);
  write('web/owner_digest', ownerDigest);
  write('web/csrf_key', creds.csrf);

  const clientFlags = deferClient ? { client_deferred: true } : {};
  write('api/config', JSON.stringify({ ...base, role: 'api', vault_kid: ring.active, ...clientFlags }));
  if (!deferClient) write('api/client', input.client);
  write('api/db_pass', creds.oauth);
  write('api/redis_pass', creds.redis);
  write('api/pkce', creds.pkce);
  write('api/vault_keys', JSON.stringify(ring));

  write('receiver/config', JSON.stringify({ ...base, role: 'receiver' }));
  write('receiver/db_pass', creds.intake);

  write('proxy/config', JSON.stringify({ ...base, role: 'proxy' }));

  write('admin/config', JSON.stringify({ ...base, marker, vault_kid: ring.active, ...clientFlags }));
  write('admin/pg_pass', creds.postgres);
  write('admin/archive_pass', creds.archive);
  write(
    'admin/db_roles',
    JSON.stringify({
      oauth: creds.oauth,
      intake: creds.intake,
      audit: creds.audit,
      archive: creds.archive,
      panel: creds.panel,
    }),
  );
  write('admin/vault_keys', JSON.stringify(ring));
  write('admin/pkce', creds.pkce);
  if (base.lab && !restoring) write('admin/trial', input.owner);
}

try {
  run();
} catch {
  console.error('Installation refused');
  process.exitCode = 1;
}