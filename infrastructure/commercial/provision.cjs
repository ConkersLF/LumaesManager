'use strict';
const { random, hash, check, ringMarker, validKey32, validateRing, open, file, optionalFile } = require('./common.cjs');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

function readStdinJson() {
  return JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
}

function readOwnedFile(p, expectedUid, opts = {}) {
  const st = fs.lstatSync(p);
  const strictPosix = opts.strictPosix !== false;
  check(
    st.isFile() &&
      !st.isSymbolicLink() &&
      st.nlink === 1 &&
      st.size > 0 &&
      st.size <= 65536 &&
      (!strictPosix || (st.uid === expectedUid && st.gid === expectedUid && !(st.mode & 0o077))),
  );
  return fs.readFileSync(p, 'utf8');
}

const COMMERCIAL_APP_ID = '1932960715884204';
const SELLER_ROLES = ['admin', 'api', 'web', 'proxy', 'receiver'];

function readSellerConfigs(root = '/keys', opts = {}) {
  const strictPosix = opts.strictPosix !== false;
  check(!fs.existsSync(root + '/egress/config') && !fs.existsSync(root + '/api/egress'));
  const entries = [];
  let ref = null;
  for (const role of SELLER_ROLES) {
    const filePath = root + '/' + role + '/config';
    const raw = readOwnedFile(filePath, 1000, { strictPosix });
    if (strictPosix) {
      const st = fs.lstatSync(filePath);
      check((st.mode & 0o7777) === 0o400);
    }
    const cfg = JSON.parse(raw);
    check(cfg && typeof cfg === 'object' && !Array.isArray(cfg));
    check(
      cfg.version === 1 &&
        typeof cfg.id === 'string' &&
        /^[0-9a-f-]{36}$/.test(cfg.id) &&
        cfg.lab === false &&
        cfg.app === COMMERCIAL_APP_ID &&
        typeof cfg.seller === 'string' &&
        /^[1-9]\d{0,19}$/.test(cfg.seller),
    );
    if (role !== 'admin') check(cfg.role === role);
    if (!ref) {
      ref = cfg;
    } else {
      check(
        cfg.version === ref.version &&
          cfg.id === ref.id &&
          cfg.lab === ref.lab &&
          cfg.app === ref.app &&
          cfg.seller === ref.seller,
      );
    }
    entries.push({ role, filePath, cfg });
  }
  return entries;
}

function runCheckSeller(root = '/keys', opts = {}) {
  const entries = readSellerConfigs(root, opts);
  const ref = entries[0].cfg;
  check(ref.seller !== ref.app);
  const result = {
    ok: true,
    id: ref.id,
    app: ref.app,
    seller: ref.seller,
    client_deferred: Boolean(ref.client_deferred),
  };
  if (!opts.quiet) console.log(JSON.stringify(result));
  return result;
}

function runSetSeller(inputOverride, root = '/keys', opts = {}) {
  const strictPosix = opts.strictPosix !== false;
  const input = inputOverride !== undefined ? inputOverride : readStdinJson();
  check(input && typeof input === 'object' && !Array.isArray(input));
  check(typeof input.seller === 'string' && /^[1-9]\d{0,19}$/.test(input.seller));
  const entries = readSellerConfigs(root, { strictPosix });
  const ref = entries[0].cfg;
  check(input.seller !== ref.app);
  const changed = entries.some(e => e.cfg.seller !== input.seller);
  if (changed) {
    const staged = [];
    try {
      for (const entry of entries) {
        const nextCfg = { ...entry.cfg, seller: input.seller };
        const tmpPath = entry.filePath + '.tmp.' + process.pid;
        fs.writeFileSync(tmpPath, JSON.stringify(nextCfg), { flag: 'wx', mode: 0o400 });
        if (strictPosix) fs.chownSync(tmpPath, 1000, 1000);
        const verifyParsed = JSON.parse(fs.readFileSync(tmpPath, 'utf8'));
        check(verifyParsed.seller === input.seller && verifyParsed.id === ref.id);
        staged.push({ tmpPath, destPath: entry.filePath });
      }
      for (const item of staged) {
        fs.renameSync(item.tmpPath, item.destPath);
        if (strictPosix) fs.chmodSync(item.destPath, 0o400);
      }
    } finally {
      for (const role of SELLER_ROLES) {
        const leftover = root + '/' + role + '/config.tmp.' + process.pid;
        try {
          if (fs.existsSync(leftover)) fs.unlinkSync(leftover);
        } catch {}
      }
    }
  }
  const verified = runCheckSeller(root, { strictPosix, quiet: true });
  const out = { ...verified, changed };
  if (!opts.quiet) console.log(JSON.stringify(out));
  return out;
}

function runSetClient() {
  const cfg = JSON.parse(readOwnedFile('/keys/api/config', 1000));
  check(cfg && cfg.version === 1 && cfg.lab === false && cfg.client_deferred === true);
  check(!fs.existsSync('/keys/api/client'));
  const input = readStdinJson();
  check(typeof input.client === 'string' && /^[!-~]+$/.test(input.client));
  const pkce = readOwnedFile('/keys/api/pkce', 1000);
  const ring = JSON.parse(readOwnedFile('/keys/api/vault_keys', 1000));
  validateRing(ring, pkce, [input.client]);
  fs.writeFileSync('/keys/api/client', input.client, { flag: 'wx', mode: 0o400 });
  fs.chownSync('/keys/api/client', 1000, 1000);
}

function runSetTunnel() {
  check(fs.existsSync('/keys/tunnel'));
  const input = readStdinJson();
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

function runCheckTunnel() {
  const crt = fs.lstatSync('/keys/tunnel/proxy.crt');
  check(crt.isFile() && crt.uid === 65532 && crt.gid === 65532 && (crt.mode & 0o7777) === 0o400 && crt.size > 0);
  const tun = fs.lstatSync('/keys/tunnel/tunnel.json');
  check(tun.isFile() && tun.uid === 65532 && tun.gid === 65532 && (tun.mode & 0o7777) === 0o400 && tun.size > 0);
  console.log('TUNNEL_FILES_OK');
}

function runTunnelId() {
  const crt = fs.lstatSync('/keys/tunnel/proxy.crt');
  check(crt.isFile() && crt.uid === 65532 && crt.gid === 65532 && (crt.mode & 0o7777) === 0o400 && crt.size > 0);
  const raw = JSON.parse(readOwnedFile('/keys/tunnel/tunnel.json', 65532));
  check(raw && typeof raw.TunnelID === 'string' && /^[0-9a-f-]{36}$/i.test(raw.TunnelID));
  console.log(raw.TunnelID);
}

function runCheckClient() {
  const cfg = JSON.parse(readOwnedFile('/keys/api/config', 1000));
  check(cfg && cfg.version === 1 && cfg.lab === false);
  const client = readOwnedFile('/keys/api/client', 1000);
  check(/^[!-~]+$/.test(client));
  console.log('CLIENT_SECRET_OK');
}

function runCheckEgress() {
  const cfg = JSON.parse(readOwnedFile('/keys/egress/config', 1000));
  check(cfg && cfg.version === 1 && cfg.role === 'egress');
  const certPem = readOwnedFile('/keys/egress/cert', 1000);
  const keyPem = readOwnedFile('/keys/egress/key', 1000);
  const apiPeer = readOwnedFile('/keys/egress/api', 1000);
  const egressAtApi = readOwnedFile('/keys/api/egress', 1000);
  const apiCert = readOwnedFile('/keys/api/cert', 1000);
  const dbPass = readOwnedFile('/keys/egress/db_pass', 1000);
  check(validKey32(dbPass));
  const cert = new crypto.X509Certificate(certPem);
  check(cert.checkHost('egress') === 'egress' && cert.verify(cert.publicKey));
  check(cert.checkPrivateKey(crypto.createPrivateKey(keyPem)));
  check(apiPeer === apiCert && egressAtApi === certPem);
  for (const forbidden of ['client', 'vault_keys', 'pkce', 'owner_salt', 'owner_digest', 'csrf_key', 'pg_pass', 'archive_pass', 'db_roles']) {
    check(!fs.existsSync('/keys/egress/' + forbidden));
  }
  console.log('EGRESS_FILES_OK');
}

function runAddEgress() {
  const cfg = JSON.parse(readOwnedFile('/keys/admin/config', 1000));
  const apiCfg = JSON.parse(readOwnedFile('/keys/api/config', 1000));
  check(cfg && cfg.version === 1 && apiCfg && apiCfg.id === cfg.id && apiCfg.role === 'api');
  check(fs.existsSync('/keys/egress') && !fs.readdirSync('/keys/egress').length);
  check(!fs.existsSync('/keys/api/egress'));

  const dbRoles = JSON.parse(readOwnedFile('/keys/admin/db_roles', 1000));
  const pkce = readOwnedFile('/keys/admin/pkce', 1000);
  const ring = JSON.parse(readOwnedFile('/keys/admin/vault_keys', 1000));
  const apiCert = readOwnedFile('/keys/api/cert', 1000);
  const egressPass = dbRoles.egress_mediator || random();
  check(validKey32(egressPass));
  validateRing(ring, pkce, [...Object.values(dbRoles), egressPass]);

  if (!dbRoles.egress_mediator) {
    const nextRoles = JSON.stringify({ ...dbRoles, egress_mediator: egressPass });
    fs.unlinkSync('/keys/admin/db_roles');
    fs.writeFileSync('/keys/admin/db_roles', nextRoles, { flag: 'wx', mode: 0o400 });
    fs.chownSync('/keys/admin/db_roles', 1000, 1000);
  }

  const keyPath = '/tmp/egress';
  const certPem = execFileSync(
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
      keyPath,
      '-subj',
      '/CN=egress',
      '-addext',
      'subjectAltName=DNS:egress',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const keyPem = fs.readFileSync(keyPath, 'utf8');
  fs.rmSync(keyPath, { force: true });

  const writeOwner = (p, v) => {
    fs.writeFileSync(p, v, { flag: 'wx', mode: 0o400 });
    fs.chownSync(p, 1000, 1000);
  };
  writeOwner('/keys/egress/key', keyPem);
  writeOwner('/keys/egress/cert', certPem);
  writeOwner('/keys/egress/api', apiCert);
  writeOwner('/keys/api/egress', certPem);
  writeOwner('/keys/egress/db_pass', egressPass);
  writeOwner(
    '/keys/egress/config',
    JSON.stringify({
      version: 1,
      id: cfg.id,
      lab: Boolean(cfg.lab),
      app: cfg.app,
      seller: cfg.seller,
      role: 'egress',
    }),
  );
  console.log('EGRESS_PROVISIONED_OK');
}

function run() {
  const modeArg = process.argv[2];
  if (modeArg === 'set-client') return runSetClient();
  if (modeArg === 'check-client') return runCheckClient();
  if (modeArg === 'set-seller') return runSetSeller();
  if (modeArg === 'check-seller') return runCheckSeller();
  if (modeArg === 'check-egress') return runCheckEgress();
  if (modeArg === 'add-egress') return runAddEgress();
  if (modeArg === 'set-tunnel') return runSetTunnel();
  if (modeArg === 'check-tunnel') return runCheckTunnel();
  if (modeArg === 'tunnel-id') return runTunnelId();

  check(!fs.readdirSync('/prior').length);
  const lab = modeArg === 'synthetic';
  const restoring = modeArg === 'restore';

  let base;
  let input;
  let restoredRing = null;
  let restoredPkce = null;
  let deferClient = false;

  if (restoring) {
    input = readStdinJson();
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
      : readStdinJson();
    deferClient = input.deferClient === true && !lab;
    if (deferClient) {
      check(input.client === undefined || input.client === null);
    } else {
      check(typeof input.client === 'string' && /^[!-~]+$/.test(input.client));
    }
    check(typeof input.owner === 'string' && input.owner.length >= 20);
    check(typeof input.seller === 'string' && /^[1-9]\d{0,19}$/.test(input.seller));
    if (!lab) check(input.seller !== COMMERCIAL_APP_ID);
    base = {
      version: 1,
      id: crypto.randomUUID(),
      lab,
      app: lab ? '7007' : COMMERCIAL_APP_ID,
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

if (require.main === module) {
  try {
    run();
  } catch {
    console.error('Installation refused');
    process.exitCode = 1;
  }
}

module.exports = {
  readSellerConfigs,
  runCheckSeller,
  runSetSeller,
};