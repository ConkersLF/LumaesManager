'use strict';
// No writes or provisioning. This helper runs from a read-only bind, including on older images.
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {check, hash, loadSecrets, validateRing, validKey32, ringMarker} = require('./common.cjs');
const files = {
  pg: 'pass', redis: 'users', admin: 'config pg_pass archive_pass db_roles vault_keys pkce',
  api: 'config key cert proxy web db_pass redis_pass pkce vault_keys',
  web: 'config key cert api proxy db_pass owner_salt owner_digest csrf_key',
  proxy: 'config key cert api receiver web', receiver: 'config key cert proxy db_pass',
  tunnel: 'proxy.crt',
};
let phase = 'input';
function metadata(root, mode) {
  check(['closed','client','tunnel'].includes(mode));
  const values = {};
  for (const [dir, list] of Object.entries(files)) {
    phase = 'inventory-' + dir;
    const path = root + '/' + dir;
    check(fs.lstatSync(path).isDirectory());
    const names = fs.readdirSync(path).sort();
    const expected = list.split(' ');
    if (dir === 'api' && (mode === 'client' || (mode === 'tunnel' && names.includes('client')))) expected.push('client');
    if (dir === 'tunnel' && (mode === 'tunnel' || (mode === 'client' && names.includes('tunnel.json')))) expected.push('tunnel.json');
    assert.deepEqual(names, expected.sort());
    const uid = dir === 'tunnel' ? 65532 : ['pg','redis'].includes(dir) ? 0 : 1000;
    for (const name of names) {
      phase = 'permissions-' + dir;
      const fd = fs.openSync(path+'/'+name, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK | fs.constants.O_NOFOLLOW);
      try {
        const s = fs.fstatSync(fd);
        check(s.isFile() && s.nlink === 1 && s.uid === uid && s.gid === uid);
        check((s.mode & 0o7777) === (uid === 0 ? 0o444 : 0o400));
        check(s.size > 0 && s.size <= 65536);
        const value = fs.readFileSync(fd,'utf8');
        check(value.trim().length > 0);
        values[dir+'/'+name] = value;
      } finally { fs.closeSync(fd); }
    }
  }
  return values;
}
function binding(root, values, mode) {
  phase = 'authorized-reader';
  check(process.getuid() === 1000 && process.getgid() === 1000);
  const read = role => loadSecrets(role,root+'/'+role);
  const a = read('admin'), w = read('web'), api = read('api'), receiver = read('receiver'), proxy = read('proxy');
  phase = 'binding';
  check(!a.lab && a.app === '1932960715884204');
  for (const role of [w,api,receiver,proxy]) {
    for (const k of ['id','lab','app','seller','version']) check(role[k] === a[k]);
  }
  if (mode === 'closed') check(a.client_deferred === true && api.client_deferred === true && api.clientDeferred && api.client === null);
  phase = 'custody';
  check(a.vault_kid === a.ring.active && api.vault_kid === a.vault_kid);
  assert.deepEqual(api.ring,a.ring);
  check(a.pkce === api.pkce && a.marker === ringMarker(a.ring,a.pkce,a.id));
  check(a.postgres === values['pg/pass'] && a.panel === w.password && a.oauth === api.password && a.intake === receiver.password);
  check(a.archive === values['admin/archive_pass']);
  const credentials = [a.postgres,a.panel,a.oauth,a.audit,a.archive,a.intake,api.redis,w.salt,w.csrfKey];
  check(credentials.every(validKey32) && new Set(credentials).size === credentials.length);
  validateRing(a.ring,a.pkce,credentials);
  check(values['redis/users'] === 'user default on #'+crypto.createHash('sha256').update(api.redis).digest('hex')+
    ' ~flow:* ~prepare:* +get +set +del +getdel +eval +ping +info +client|setinfo\n');
  phase = 'certificates';
  const keys = new Set();
  for (const role of ['proxy','api','web','receiver']) {
    const cert = new crypto.X509Certificate(values[role+'/cert']);
    check(cert.checkHost(role) === role && cert.verify(cert.publicKey));
    check(cert.checkPrivateKey(crypto.createPrivateKey(values[role+'/key'])));
    check(Date.parse(cert.validFrom) <= Date.now() && Date.parse(cert.validTo) > Date.now());
    keys.add(cert.publicKey.export({type:'spki',format:'der'}).toString('hex'));
    for (const peer of ['proxy','api','web','receiver']) {
      if (values[peer+'/'+role]) check(values[peer+'/'+role] === values[role+'/cert']);
    }
  }
  check(keys.size === 4 && values['tunnel/proxy.crt'] === values['proxy/cert']);
  return a;
}
async function database(a) {
  phase = 'postgres';
  const {Client} = require('node:module').createRequire(require.resolve('@prisma/adapter-pg',{paths:['/workspace/packages/database']}))('pg');
  const connect = async role => {
    const client = new Client({user:role,password:a[role],host:'127.0.0.1',database:'quarantine',
      options:'-c default_transaction_read_only=on -c statement_timeout=4000 -c lock_timeout=1500',connectionTimeoutMillis:3000});
    await client.connect();
    return client;
  };
  const client = await connect('postgres');
  try {
    const rows = async sql => (await client.query(sql)).rows;
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    check((await rows('SHOW transaction_read_only'))[0].transaction_read_only === 'on');
    phase = 'installation';
    const all = await rows('SELECT * FROM public.installation');
    check(all.length === 1);
    const i = all[0];
    for (const k of ['id','app','seller','version','lab','marker','vault_kid']) check(i[k] === a[k]);
    const source = ['schema.sql','guard.sql'].map(n=>fs.readFileSync(__dirname+'/'+n,'utf8')).join('');
    check(i.checksum === hash(source));
    phase = 'closed-state';
    check(i.mode === 'PREPARACION' && i.stopped === false && i.generation === 1);
    phase = 'schema';
    const tables = ['api_audit','flows','installation','journal','notices','panel_sessions','permissions'];
    const actual = await rows("SELECT tablename,tableowner FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema') ORDER BY tablename");
    assert.deepEqual(actual.map(x=>x.tablename),tables);
    check(actual.every(x=>x.tableowner==='commercial_ddl'));
    check((await rows("SELECT 1 FROM pg_trigger WHERE tgname='changes' AND tgenabled='O' AND tgrelid='public.flows'::regclass")).length===1);
    check((await rows("SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='notices_reason_abuse_idx'")).length===1);
    phase = 'roles';
    const roles = await rows("SELECT rolname,rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname IN ('commercial_ddl','panel','oauth','intake','audit','archive')");
    check(roles.length===6 && roles.every(r=>r.rolcanlogin===(r.rolname!=='commercial_ddl') && !r.rolsuper && !r.rolcreatedb && !r.rolcreaterole && !r.rolreplication && !r.rolbypassrls));
    const acl = await rows("SELECT has_function_privilege('intake','public.preserve(int,text,text,text,text,text,text,text,int,text)','EXECUTE') AND NOT has_table_privilege('intake','public.flows','SELECT') AND NOT has_column_privilege('panel','public.flows','tokens','SELECT') AND has_table_privilege('audit','public.journal','SELECT') AND has_table_privilege('archive','public.permissions','SELECT') AND has_table_privilege('oauth','public.permissions','INSERT') AS ok");
    check(acl[0].ok);
    for(const role of ['panel','oauth','intake','audit','archive']){
      const c=await connect(role);
      try{check((await c.query('SHOW transaction_read_only')).rows[0].transaction_read_only==='on')}finally{await c.end()}
    }
    phase = 'activity';
    for (const t of tables.filter(t=>t!=='installation')) check(!(await rows('SELECT 1 FROM public.'+t+' LIMIT 1')).length);
    await client.query('ROLLBACK');
  } finally { await client.end(); }
}
async function run() {
  const mode=process.argv[2];
  const values=metadata('/keys',mode);
  process.setgroups([]);process.setgid(1000);process.setuid(1000);
  const a=binding('/keys',values,mode);
  console.log('POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK');
  if(mode==='closed'){
    await database(a);
    console.log('READ_ONLY_OK SCHEMA_GUARD_OK ROLES_OK PREPARACION STOP=false GENERATION=1 CLIENT_DEFERRED ZERO_ACTIVITY');
  }
}
module.exports={metadata,binding};
if(require.main===module)run().catch(()=>{console.error('VERIFY_BLOCKED '+phase);process.exitCode=1});

