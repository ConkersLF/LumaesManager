'use strict';
const { check, db, hash, seal, open, openKey, sealKey, validateRing, ringMarker } = require('./common.cjs');
const fs = require('node:fs');
const crypto = require('node:crypto');

const schema = fs.readFileSync(__dirname + '/schema.sql', 'utf8');
const guard = fs.readFileSync(__dirname + '/guard.sql', 'utf8');
const guardV2 = fs.readFileSync(__dirname + '/guard_v2.sql', 'utf8');
const tables = ['installation', 'flows', 'notices', 'journal', 'permissions', 'panel_sessions', 'api_audit'];
const v2Tables = ['installation', 'flows', 'notices', 'journal', 'permissions', 'panel_sessions'];
const legacyTables = ['installation', 'flows', 'notices', 'journal', 'permissions'];

const KNOWN_V1_GUARDED = 'zVNG6-ar4DN3cSFy2VL5Dtfl5gmS3Fd7mwWDBYOYd5s';
const KNOWN_V2_GUARDED = 'bAXilzpNUHRhvVpXP8eZM1VPmLYD53VIkpw47U-IjT0';
// schema.sql + guard.sql as released in F10.2B.2A.1 (pre per-class quota rework). Same tables, older preserve().
const KNOWN_V3_GUARDED = 'IxSnG5VQI3ut11YlnMsg_uqPb-zCkTaDXHrzOwZ7Xww';
const CURRENT_CHECKSUM = hash(schema + guard);

function isRecognizedChecksum(cs) {
  return (
    cs === CURRENT_CHECKSUM ||
    cs === KNOWN_V1_GUARDED ||
    cs === KNOWN_V2_GUARDED ||
    cs === KNOWN_V3_GUARDED ||
    cs === hash(schema + guard + guardV2)
  );
}

function getTablesForChecksum(cs, dump = null) {
  if (cs === KNOWN_V1_GUARDED) return legacyTables;
  if (cs === KNOWN_V2_GUARDED) return v2Tables;
  if (cs === KNOWN_V3_GUARDED) return tables;
  if (dump && !Array.isArray(dump.api_audit)) return Array.isArray(dump.panel_sessions) ? v2Tables : legacyTables;
  return tables;
}

async function admin(b, cmd) {
  const backup = cmd === 'backup';
  const verifying = cmd === 'verify';
  const rehydrating = cmd === 'rehydrate';
  const rekeying = cmd === 'rekey';
  let input;
  let restored;
  let database = 'quarantine';

  if (backup || verifying || rehydrating) {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
    check(/^[\w-]{43}$/.test(input.key) && Buffer.from(input.key, 'base64url').length === 32);
    if (verifying || rehydrating) {
      restored = open(input.key, 'commercial-backup-v1', input.box);
      const { dump, pkce } = restored;
      const ring = restored.vault_keys || (restored.vault ? { active: 'k1', keys: { k1: restored.vault } } : null);
      check(ring && Array.isArray(dump?.installation) && dump.installation.length === 1);
      validateRing(ring, pkce);
      const i = dump.installation[0];
      const expectedMarker = ringMarker(ring, pkce, i.id);
      const legacyMarker = restored.vault ? hash(restored.vault + pkce + i.id) : null;
      check(
        i.version === 1 &&
          isRecognizedChecksum(i.checksum) &&
          (i.marker === expectedMarker || (legacyMarker && i.marker === legacyMarker)),
      );
      if (verifying && !input.allowDifferentInstall) check(i.id === b.id);
      const reqTables = getTablesForChecksum(i.checksum, dump);
      check(reqTables.every(t => Array.isArray(dump[t])));
      if (verifying) {
        database = 'restore_' + crypto.randomBytes(8).toString('hex');
        const pg = db('postgres', b.postgres);
        try {
          await pg.query('CREATE DATABASE ' + database + ' TEMPLATE template0');
        } finally {
          await pg.end();
        }
      }
    }
  } else if (rekeying) {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
    validateRing(input.ring, b.pkce);
  }

  const pool = backup ? db('archive', b.archive) : db('postgres', b.postgres, database);
  const con = await pool.connect();
  try {
    await con.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    const q = async (sql, args) => (await con.query(sql, args)).rows;

    if (cmd === 'migrate') {
      for (const role of ['oauth', 'intake', 'audit', 'archive', 'panel']) {
        check(/^[\w-]{43}$/.test(b[role]));
        await q("CREATE ROLE " + role + " LOGIN PASSWORD '" + b[role] + "'");
      }
      await q(schema);
      await q(
        "INSERT INTO installation(singleton,version,id,app,seller,marker,lab,mode,vault_kid,checksum) VALUES(true,1,$1,$2,$3,$4,$5,'PREPARACION','k1',$6)",
        [b.id, b.app, b.seller, b.marker, b.lab, hash(schema)],
      );
    } else if (cmd === 'guard') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && i.checksum === hash(schema));
      await q(guard);
      await q('UPDATE installation SET checksum=$1', [CURRENT_CHECKSUM]);
    } else if (cmd === 'upgrade_v2') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && isRecognizedChecksum(i.checksum));
      await q(guardV2);
      await q('UPDATE installation SET checksum=$1', [CURRENT_CHECKSUM]);
    } else if (cmd === 'rekey') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && isRecognizedChecksum(i.checksum));
      const newRing = input.ring;
      const aadBase = [i.id, i.seller, i.app, i.lab, 'https://api.lumaes.store/auth/mercadolibre/callback'].join('|');
      const rows = await q('SELECT state,generation,tokens,kid FROM flows WHERE tokens IS NOT NULL FOR UPDATE');
      for (const row of rows) {
        const aad = aadBase + '|' + row.generation + row.state;
        const plain = openKey(newRing, aad, row.tokens, row.kid);
        const reboxed = sealKey(newRing, aad, plain);
        await q('UPDATE flows SET tokens=$1,kid=$2,updated=now() WHERE state=$3', [reboxed.box, reboxed.kid, row.state]);
      }
      const nextMarker = ringMarker(newRing, b.pkce, i.id);
      await q('UPDATE installation SET vault_kid=$1, marker=$2', [newRing.active, nextMarker]);
      await q("INSERT INTO journal(category,generation,reason) VALUES('rekey',$1,$2)", [i.generation, 'kid:' + newRing.active]);
    } else if (cmd === 'stop') {
      const res = await q("UPDATE installation SET stopped=true,generation=generation+1,mode='DESHABILITADO' RETURNING generation");
      await q("UPDATE flows SET status='revoked',tokens=NULL,kid=NULL,code=NULL,verifier=NULL,reason='stop',updated=now() WHERE status<>'revoked'");
      await q('UPDATE panel_sessions SET revoked=true WHERE NOT revoked');
      await q("INSERT INTO journal(category,generation,reason) VALUES('stop',$1,'owner_stop')", [res[0]?.generation ?? 1]);
    } else if (backup) {
      const instRows = await q('SELECT * FROM installation');
      check(instRows.length === 1 && isRecognizedChecksum(instRows[0].checksum));
      const i = instRows[0];
      check(i.marker === b.marker || i.marker === ringMarker(b.ring, b.pkce, b.id));
      const dumpTables = getTablesForChecksum(i.checksum);
      const dump = {};
      for (const table of dumpTables) dump[table] = await q('SELECT * FROM ' + table);
      process.stdout.write(
        seal(input.key, 'commercial-backup-v1', {
          format: 2,
          config: {
            version: i.version,
            id: i.id,
            app: i.app,
            seller: i.seller,
            lab: i.lab,
            marker: i.marker,
            vault_kid: i.vault_kid || b.ring?.active || 'k1',
          },
          dump,
          vault: b.vault,
          vault_keys: b.ring,
          pkce: b.pkce,
        }),
      );
    } else {
      check(verifying || rehydrating);
      const { dump, pkce } = restored;
      const ring = restored.vault_keys || { active: 'k1', keys: { k1: restored.vault } };
      const i = dump.installation[0];
      const recovery = 'public';

      if (verifying) {
        await q('REVOKE ALL ON DATABASE ' + database + ' FROM PUBLIC');
        await q('REVOKE ALL ON SCHEMA public FROM PUBLIC');
        await q('GRANT CONNECT ON DATABASE ' + database + ' TO panel,oauth,intake,audit,archive');
        await q('GRANT USAGE ON SCHEMA public TO panel,oauth,intake,audit,archive');
        const ddl = schema.slice(schema.indexOf('CREATE TABLE installation'), schema.indexOf('CREATE FUNCTION record_change'));
        await q(ddl);
        await q(guard.slice(guard.indexOf('CREATE TABLE permissions'), guard.indexOf('GRANT INSERT')));
      } else {
        // Rehydrate onto a fresh database instance that already created roles via migrate.
        await q('TRUNCATE TABLE api_audit, panel_sessions, journal, notices, permissions, flows, installation CASCADE');
      }

      const dumpTables = getTablesForChecksum(i.checksum, dump);
      for (const table of dumpTables) {
        check(Array.isArray(dump[table]));
        await q(
          'INSERT INTO ' + recovery + '.' + table + ' SELECT * FROM json_populate_recordset(NULL::public.' + table + ',$1)',
          [JSON.stringify(dump[table])],
        );
      }

      if (verifying) {
        const fnStart = schema.indexOf('CREATE FUNCTION record_change');
        const fnEnd = schema.indexOf('REVOKE EXECUTE');
        await q(schema.slice(fnStart, fnEnd));
        if (dumpTables !== tables) await q(guardV2);
        else {
          await q(guard.slice(guard.indexOf('GRANT INSERT')));
        }
      } else {
        await q(guardV2);
      }

      const rows = await q('SELECT * FROM ' + recovery + ".flows WHERE status='held'");
      for (const row of rows) {
        const aad = [i.id, i.seller, i.app, i.lab, 'https://api.lumaes.store/auth/mercadolibre/callback', row.generation].join('|');
        const unlocked = openKey(ring, aad + row.state, row.tokens, row.kid);
        check(unlocked && unlocked.refresh && row.identity_id === i.seller);
      }
      await q("UPDATE installation SET stopped=true, mode='DESHABILITADO', checksum=$1", [CURRENT_CHECKSUM]);
      await q('UPDATE panel_sessions SET revoked=true');
      console.log(verifying ? 'restored' : 'rehydrated', database, rows.length, dump.notices.length);
    }
    await q('COMMIT');
  } finally {
    con.release();
    await pool.end();
  }
}

module.exports = admin;