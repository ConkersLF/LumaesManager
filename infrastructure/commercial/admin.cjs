'use strict';
const { check, db, hash, seal, open, openKey, sealKey, validateRing, ringMarker } = require('./common.cjs');
const { review } = require('./scope-policy.cjs');
const fs = require('node:fs');
const crypto = require('node:crypto');

const schema = fs.readFileSync(__dirname + '/schema.sql', 'utf8');
const guard = fs.readFileSync(__dirname + '/guard.sql', 'utf8');
const guardV2 = fs.readFileSync(__dirname + '/guard_v2.sql', 'utf8');
const guardV3 = fs.readFileSync(__dirname + '/guard_v3.sql', 'utf8');
const tables = ['installation', 'flows', 'notices', 'journal', 'permissions', 'panel_sessions', 'api_audit'];
const v4Tables = [...tables, 'auth_windows'];
const v2Tables = ['installation', 'flows', 'notices', 'journal', 'permissions', 'panel_sessions'];
const legacyTables = ['installation', 'flows', 'notices', 'journal', 'permissions'];

const KNOWN_V1_GUARDED = 'zVNG6-ar4DN3cSFy2VL5Dtfl5gmS3Fd7mwWDBYOYd5s';
const KNOWN_V2_GUARDED = 'bAXilzpNUHRhvVpXP8eZM1VPmLYD53VIkpw47U-IjT0';
// schema.sql + guard.sql as released in F10.2B.2A.1 (pre per-class quota rework). Same tables, older preserve().
const KNOWN_V3_GUARDED = 'IxSnG5VQI3ut11YlnMsg_uqPb-zCkTaDXHrzOwZ7Xww';
const KNOWN_V4_GUARDED = hash(schema + guard + guardV3);
const CURRENT_CHECKSUM = hash(schema + guard);

function isRecognizedChecksum(cs) {
  return (
    cs === CURRENT_CHECKSUM ||
    cs === KNOWN_V1_GUARDED ||
    cs === KNOWN_V2_GUARDED ||
    cs === KNOWN_V3_GUARDED ||
    cs === KNOWN_V4_GUARDED ||
    cs === hash(schema + guard + guardV2) ||
    cs === hash(schema + guard + guardV2 + guardV3)
  );
}

function getTablesForChecksum(cs, dump = null) {
  if (dump && Array.isArray(dump.auth_windows)) return v4Tables;
  if (cs === KNOWN_V4_GUARDED || cs === hash(schema + guard + guardV2 + guardV3)) return v4Tables;
  if (cs === KNOWN_V1_GUARDED) return legacyTables;
  if (cs === KNOWN_V2_GUARDED) return v2Tables;
  if (cs === KNOWN_V3_GUARDED) return tables;
  if (dump && !Array.isArray(dump.api_audit)) return Array.isArray(dump.panel_sessions) ? v2Tables : legacyTables;
  return tables;
}

function readStdinJson() {
  return JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
}

async function reconciliation(q, installation) {
  const args = [installation.generation, installation.seller];
  const [counts] = await q(`SELECT
    count(*) FILTER (WHERE status='exchanging')::int AS pending,
    count(*) FILTER (WHERE status='uncertain')::int AS uncertain,
    count(*) FILTER (WHERE status='held')::int AS held
    FROM flows WHERE generation=$1`, args.slice(0,1));
  const hasWindows = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0].ok;
  const windows = hasWindows ? await q(`SELECT aw.window_id, aw.status, aw.token_calls, aw.me_calls,
      CASE WHEN aw.status='active' THEN 'ACTIVE'
           WHEN f.status='exchanging' THEN 'IN_FLIGHT'
           WHEN f.status='uncertain' THEN 'UNCERTAIN'
           WHEN aw.token_calls=0 AND aw.me_calls=0 AND aw.close_reason NOT LIKE 'flow:%' THEN 'UNUSED'
           WHEN aw.token_calls=1 AND aw.me_calls=1 AND f.status='held' AND f.tokens IS NOT NULL
             AND f.identity_id=$2 AND aw.seller=$2 THEN 'HELD'
           WHEN aw.token_calls=1 AND f.status='rejected' AND f.tokens IS NULL AND aw.seller=$2 THEN 'REJECTED'
           ELSE 'UNRESOLVED' END AS result
    FROM auth_windows aw LEFT JOIN flows f ON f.generation=aw.generation AND aw.close_reason='flow:'||f.state
    WHERE aw.generation=$1 ORDER BY aw.opened_at DESC,aw.window_id`, args) : [];
  const unresolved = windows.filter(w => !['HELD','REJECTED','UNUSED'].includes(w.result));
  const state = counts.pending ? 'CLOSED_PENDING_RECONCILIATION' :
    counts.uncertain || unresolved.length ? 'UNCERTAIN_REQUIRES_REVIEW' : 'CLOSED_AND_RECONCILED';
  return { state, windows, heldFlows: counts.held, inFlightExchanging: counts.pending,
    uncertainFlows: counts.uncertain, unreconciledTokenWindows: unresolved.filter(w=>w.token_calls).length,
    pendingReconciliation: state !== 'CLOSED_AND_RECONCILED' };
}

async function admin(b, cmd) {
  const backup = cmd === 'backup';
  const verifying = cmd === 'verify';
  const rehydrating = cmd === 'rehydrate';
  const rekeying = cmd === 'rekey';
  const openingAuth = cmd === 'open-auth';
  const updatingSeller = cmd === 'update-seller';
  let input;
  let restored;
  let database = 'quarantine';
  let createdTempDb = false;

  if (backup || verifying || rehydrating) {
    input = readStdinJson();
    check(/^[\w-]{43}$/.test(input.key) && Buffer.from(input.key, 'base64url').length === 32);
    if (verifying || rehydrating) {
      restored = open(input.key, 'commercial-backup-v1', input.box);
      const { dump, pkce } = restored;
      const ring = restored.vault_keys || (restored.vault ? { active: 'k1', keys: { k1: restored.vault } } : null);
      check(ring && Array.isArray(dump?.installation) && dump.installation.length === 1);
      validateRing(ring, pkce);
      const i = dump.installation[0];
      if (restored.manifest !== undefined) {
        check(
          restored.manifest &&
            typeof restored.manifest === 'object' &&
            restored.manifest.format === 2 &&
            restored.manifest.schema_checksum === i.checksum &&
            restored.manifest.app === i.app,
        );
      }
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
          createdTempDb = true;
        } finally {
          await pg.end();
        }
      }
    }
  } else if (rekeying) {
    input = readStdinJson();
    validateRing(input.ring, b.pkce);
  } else if (openingAuth || updatingSeller) {
    input = readStdinJson();
  }

  try {
    const pool = backup ? db('archive', b.archive) : db('postgres', b.postgres, database);
    let con;
    try {
      con = await pool.connect();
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
    } else if (cmd === 'upgrade_v3') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && isRecognizedChecksum(i.checksum));
      check(typeof b.egress_mediator === 'string' && /^[\w-]{43}$/.test(b.egress_mediator), 'egress_role_missing');
      const roleExists = (await q("SELECT 1 FROM pg_roles WHERE rolname='egress_mediator'")).length === 1;
      if (!roleExists) await q("CREATE ROLE egress_mediator LOGIN PASSWORD '" + b.egress_mediator + "'");
      else await q("ALTER ROLE egress_mediator WITH LOGIN PASSWORD '" + b.egress_mediator + "'");
      await q(guardV3);
      await q('UPDATE installation SET checksum=$1', [KNOWN_V4_GUARDED]);
      console.log('UPGRADE_V3_OK');
     } else if (cmd === 'drain-status') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && !i.stopped && i.mode === 'PREPARACION', 'EGRESS_STOP_BLOCKED');
      console.log(JSON.stringify({mode:i.mode,generation:i.generation,...await reconciliation(q,i)}));
    } else if (updatingSeller) {
      check(input && typeof input === 'object' && !Array.isArray(input), 'invalid_seller_input');
      check(typeof input.seller === 'string' && /^[1-9]\d{0,19}$/.test(input.seller), 'invalid_seller');
      check(!b.lab && b.app === '1932960715884204', 'commercial_only');
      check(input.seller !== b.app, 'seller_matches_app');
      check(input.seller === b.seller, 'config_seller_mismatch');
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(
        i &&
          i.id === b.id &&
          !i.lab &&
          i.app === b.app &&
          !i.stopped &&
          i.mode === 'PREPARACION' &&
          isRecognizedChecksum(i.checksum),
        'update_seller_blocked',
      );
      const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
      if (hasAw) {
        const aw = (await q('SELECT count(*)::int AS c FROM auth_windows'))[0];
        check(aw.c === 0, 'auth_windows_exist');
      }
      const fl = (
        await q(
          "SELECT count(*)::int AS c FROM flows WHERE tokens IS NOT NULL OR status IN ('pending','returned','exchanging','uncertain')",
        )
      )[0];
      check(fl.c === 0, 'flows_block_seller_update');
      const changed = i.seller !== input.seller;
      if (changed) {
        await q('UPDATE installation SET seller=$1', [input.seller]);
        await q("INSERT INTO journal(category,generation,reason) VALUES('rekey',$1,$2)", [
          i.generation,
          'seller_updated',
        ]);
      }
      const updated = (await q('SELECT id,app,seller,mode,generation,stopped FROM installation'))[0];
      check(updated && updated.seller === input.seller, 'seller_update_verify_failed');
      console.log(
        JSON.stringify({
          ok: true,
          changed,
          id: updated.id,
          app: updated.app,
          seller: updated.seller,
          mode: updated.mode,
          generation: updated.generation,
        }),
      );
    } else if (openingAuth) {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && !i.stopped && i.mode === 'PREPARACION', 'open_auth_blocked');
      check(!(await reconciliation(q,i)).pendingReconciliation, 'pending_reconciliation');
      const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
      check(hasAw === true, 'egress_not_ready');
      const rawTtl = input && input.ttlSec !== undefined ? Number(input.ttlSec) : 600;
      check(Number.isInteger(rawTtl) && rawTtl >= 60 && rawTtl <= 900, 'invalid_ttl');
      await q("UPDATE auth_windows SET status='expired',closed_at=now(),close_reason='ttl_expired' WHERE status='active' AND expires_at<=now()");
      const active = await q("SELECT window_id FROM auth_windows WHERE status='active'");
      check(active.length === 0, 'window_already_active');
      const windowId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + rawTtl * 1000);
      await q(
        "INSERT INTO auth_windows(window_id,generation,seller,allowed_ops,expires_at,status) VALUES($1,$2,$3,ARRAY['oauth_exchange','users_me'],$4,'active')",
        [windowId, i.generation, i.seller, expiresAt],
      );
      await q("UPDATE installation SET mode='AUTORIZACION_PUNTUAL'");
      await q("INSERT INTO journal(category,generation,reason) VALUES('auth_opened',$1,$2)", [i.generation, 'window:' + windowId]);
      console.log(JSON.stringify({ windowId, generation: i.generation, expiresAt: expiresAt.toISOString(), mode: 'AUTORIZACION_PUNTUAL' }));
    } else if (cmd === 'close-auth') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && !i.stopped, 'stop_active');
      const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
      if (hasAw) {
        await q(
          "UPDATE auth_windows SET status=CASE WHEN token_calls>0 THEN 'consumed' ELSE 'closed' END,closed_at=COALESCE(closed_at,now()),close_reason=COALESCE(close_reason,'owner_normal_close') WHERE status='active'",
        );
      }
      await q(
        "UPDATE flows SET status='revoked',code=NULL,verifier=NULL,reason='window_closed',updated=now() WHERE status IN ('pending','returned')",
      );

      await q("UPDATE installation SET mode='PREPARACION'");
      await q("INSERT INTO journal(category,generation,reason) VALUES('auth_closed',$1,'owner_normal_close')", [i.generation]);
      const report = await reconciliation(q,i);
      if (report.pendingReconciliation) {
        await q("INSERT INTO journal(category,generation,reason) VALUES('auth_closed',$1,$2)",[i.generation,report.state]);
      }
      console.log(JSON.stringify({mode:'PREPARACION', generation:i.generation, stopped:false, ...report}));
    } else if (cmd === 'rekey') {
      const i = (await q('SELECT * FROM installation FOR UPDATE'))[0];
      check(i.id === b.id && isRecognizedChecksum(i.checksum));
      const newRing = input.ring;
      const aadBase = [i.id, i.seller, i.app, i.lab, 'https://api.lumaes.store/auth/mercadolibre/callback'].join('|');
      const rows = await q('SELECT state,generation,tokens,kid FROM flows WHERE tokens IS NOT NULL FOR UPDATE');
      for (const row of rows) {
        const aad = aadBase + '|' + row.generation + row.state;
        const plain = openKey(newRing, aad, row.tokens, row.kid);
        check(!plain.policy, 'restricted-rekey-disabled');
        const reboxed = sealKey(newRing, aad, plain);
        await q('UPDATE flows SET tokens=$1,kid=$2,updated=now() WHERE state=$3', [reboxed.box, reboxed.kid, row.state]);
      }
      const diagRows = await q(
        "SELECT state,generation,scope,updated FROM flows WHERE scope IS NOT NULL AND status='rejected' AND updated > now() - interval '7 days' FOR UPDATE",
      );
      let rekeyedScopes = 0;
      for (const drow of diagRows) {
        const diagBinding = [i.id, i.app, i.seller, drow.generation, drow.state].join('|');
        let item;
        try {
          item = review(newRing, diagBinding, drow.scope);
        } catch (err) {
          if (err && err.message === 'expired') continue;
          throw err;
        }
        const reboxedScope = sealKey(newRing, item.version + '|' + diagBinding, item);
        await q('UPDATE flows SET scope=$1,updated=$2 WHERE state=$3', [reboxedScope.box, drow.updated, drow.state]);
        rekeyedScopes++;
      }
      const nextMarker = ringMarker(newRing, b.pkce, i.id);
      await q('UPDATE installation SET vault_kid=$1, marker=$2', [newRing.active, nextMarker]);
      await q("INSERT INTO journal(category,generation,reason) VALUES('rekey',$1,$2)", [
        i.generation,
        'kid:' + newRing.active + (rekeyedScopes ? ':scopes=' + rekeyedScopes : ''),
      ]);
    } else if (cmd === 'stop') {
      const res = await q("UPDATE installation SET stopped=true,generation=generation+1,mode='DESHABILITADO' RETURNING generation");
      const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
      if (hasAw) {
        await q("UPDATE auth_windows SET status='revoked',closed_at=now(),close_reason='emergency_stop' WHERE status='active'");
      }
      await q("UPDATE flows SET status='revoked',tokens=NULL,kid=NULL,code=NULL,verifier=NULL,reason='stop',updated=now() WHERE status<>'revoked'");
      await q('UPDATE panel_sessions SET revoked=true WHERE NOT revoked');
      await q("INSERT INTO journal(category,generation,reason) VALUES('stop',$1,'owner_stop')", [res[0]?.generation ?? 1]);
    } else if (backup) {
      const instRows = await q('SELECT * FROM installation');
      check(instRows.length === 1 && isRecognizedChecksum(instRows[0].checksum));
      const i = instRows[0];
      check(i.marker === b.marker || i.marker === ringMarker(b.ring, b.pkce, b.id));
      const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
      const dumpTables = hasAw ? v4Tables : getTablesForChecksum(i.checksum);
      const dump = {};
      for (const table of dumpTables) dump[table] = await q('SELECT * FROM ' + table);
      process.stdout.write(
        seal(input.key, 'commercial-backup-v1', {
          format: 2,
          manifest: {
            format: 2,
            backup_version: 2,
            schema_checksum: i.checksum,
            client_deferred: Boolean(b.client_deferred),
            mode: i.mode,
            generation: i.generation,
            stopped: Boolean(i.stopped),
            app: i.app,
            lab: Boolean(i.lab),
            tables: dumpTables,
          },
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
      const dumpTables = getTablesForChecksum(i.checksum, dump);

      if (verifying) {
        await q('REVOKE ALL ON DATABASE ' + database + ' FROM PUBLIC');
        await q('REVOKE ALL ON SCHEMA public FROM PUBLIC');
        await q('GRANT CONNECT ON DATABASE ' + database + ' TO panel,oauth,intake,audit,archive');
        await q('GRANT USAGE ON SCHEMA public TO panel,oauth,intake,audit,archive');
        const ddl = schema.slice(schema.indexOf('CREATE TABLE installation'), schema.indexOf('CREATE FUNCTION record_change'));
        await q(ddl);
        await q(guard.slice(guard.indexOf('CREATE TABLE permissions'), guard.indexOf('GRANT INSERT')));
        if (dumpTables.includes('auth_windows')) {
          await q(guardV3.slice(guardV3.indexOf('CREATE TABLE IF NOT EXISTS auth_windows'), guardV3.indexOf('ALTER TABLE auth_windows')));
          await q('ALTER TABLE journal DROP CONSTRAINT IF EXISTS journal_category_check');
          await q("ALTER TABLE journal ADD CONSTRAINT journal_category_check CHECK(category IN ('pending','returned','exchanging','held','rejected','uncertain','revoked','stop','rekey','mode_blocked','auth_opened','auth_closed','grant_revoked'))");
        }
      } else {
        // Rehydrate onto a fresh database instance that already created roles via migrate.
        const hasAw = (await q("SELECT to_regclass('public.auth_windows') IS NOT NULL AS ok"))[0]?.ok;
        if (hasAw) {
          await q('TRUNCATE TABLE auth_windows, api_audit, panel_sessions, journal, notices, permissions, flows, installation CASCADE');
        } else {
          await q('TRUNCATE TABLE api_audit, panel_sessions, journal, notices, permissions, flows, installation CASCADE');
        }
        await q(guardV2);
        if (dumpTables.includes('auth_windows')) {
          if (typeof b.egress_mediator === 'string' && /^[\w-]{43}$/.test(b.egress_mediator)) {
            const roleExists = (await q("SELECT 1 FROM pg_roles WHERE rolname='egress_mediator'")).length === 1;
            if (!roleExists) await q("CREATE ROLE egress_mediator LOGIN PASSWORD '" + b.egress_mediator + "'");
            else await q("ALTER ROLE egress_mediator WITH LOGIN PASSWORD '" + b.egress_mediator + "'");
          }
          await q(guardV3.slice(guardV3.indexOf('ALTER TABLE journal'), guardV3.indexOf('ALTER TABLE auth_windows')));
        }
      }

      if (rehydrating) await q('ALTER TABLE public.flows DISABLE TRIGGER changes');
      for (const table of dumpTables) {
        check(Array.isArray(dump[table]));
        await q(
          'INSERT INTO ' + recovery + '.' + table + ' SELECT * FROM json_populate_recordset(NULL::public.' + table + ',$1)',
          [JSON.stringify(dump[table])],
        );
      }
      if (rehydrating) await q('ALTER TABLE public.flows ENABLE TRIGGER changes');
      if (dumpTables.includes('api_audit')) {
        await q("SELECT setval(pg_get_serial_sequence('public.api_audit','id'), GREATEST(COALESCE((SELECT MAX(id) FROM public.api_audit), 1), 1))");
      }

      if (verifying) {
        const fnStart = schema.indexOf('CREATE FUNCTION record_change');
        const fnEnd = schema.indexOf('REVOKE EXECUTE');
        await q(schema.slice(fnStart, fnEnd));
        if (!dumpTables.includes('auth_windows') && dumpTables !== tables) await q(guardV2);
        else {
          await q(guard.slice(guard.indexOf('GRANT INSERT')));
        }
        if (dumpTables.includes('auth_windows')) {
          const hasEgressRole = (await q("SELECT 1 FROM pg_roles WHERE rolname='egress_mediator'")).length === 1;
          if (hasEgressRole) await q(guardV3);
        }
      } else {
        if (dumpTables.includes('auth_windows')) {
          const hasEgressRole = (await q("SELECT 1 FROM pg_roles WHERE rolname='egress_mediator'")).length === 1;
          if (hasEgressRole) await q(guardV3);
        }
      }

      const rows = await q('SELECT * FROM ' + recovery + ".flows WHERE status='held'");
      for (const row of rows) {
        const aad = [i.id, i.seller, i.app, i.lab, 'https://api.lumaes.store/auth/mercadolibre/callback', row.generation].join('|');
        const unlocked = openKey(ring, aad + row.state, row.tokens, row.kid);
        const marker = 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED';
        if (unlocked.policy || row.scope === marker) {
          check(unlocked.policy === marker && row.scope === marker &&
            Array.isArray(unlocked.capabilities) && unlocked.capabilities.length === 0 &&
            unlocked.evidence?.version === 'scopes-3c-v1' && unlocked.evidence.ml > 0);
        }
        check(
          unlocked &&
            typeof unlocked.access === 'string' &&
            unlocked.access.length > 0 &&
            typeof unlocked.refresh === 'string' &&
            unlocked.refresh.length > 0 &&
            Number.isFinite(unlocked.expires) &&
            row.identity_id === i.seller,
        );
      }
      const nextChecksum = dumpTables.includes('auth_windows') ? KNOWN_V4_GUARDED : CURRENT_CHECKSUM;
      await q("UPDATE installation SET stopped=true, mode='DESHABILITADO', checksum=$1", [nextChecksum]);
      await q('UPDATE panel_sessions SET revoked=true');
      const deferredFlag = restored.manifest ? Boolean(restored.manifest.client_deferred) : Boolean(b.client_deferred);
      console.log(
        verifying ? 'restored' : 'rehydrated',
        database,
        rows.length,
        dump.notices.length,
        'format=' + (restored.format || 2),
        'schema=' + String(i.checksum).slice(0, 12),
        'mode=' + i.mode,
        'gen=' + i.generation,
        'deferred=' + deferredFlag,
      );
    }
    await q('COMMIT');
    } finally {
      if (con) con.release();
      await pool.end();
    }
  } finally {
    if (verifying && createdTempDb) {
      const pgDrop = db('postgres', b.postgres);
      try {
        await pgDrop.query('DROP DATABASE IF EXISTS ' + database);
      } finally {
        await pgDrop.end();
      }
    }
  }
}

module.exports = admin;