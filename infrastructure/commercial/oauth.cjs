'use strict';
const { hash, random, check, seal, open, sealKey, parseStrictJson } = require('./common.cjs');
const { createMediator, classifyAndValidate } = require('./egress.cjs');

const states = Object.freeze([
  'DESHABILITADO',
  'PREPARACION',
  'AUTORIZACION_PUNTUAL',
  'LECTURA_CONTROLADA',
  'MONITOREO',
  'OBSERVACION',
  'MENSAJERIA',
  'AUTOMATIZACION',
]);

const prepareRoute = 'https://api.lumaes.store/auth/mercadolibre/prepare';
const callback = 'https://api.lumaes.store/auth/mercadolibre/callback';
const continueRoute = 'https://manager.lumaes.store/integracion/mercadolibre/continue';
const auth = 'https://auth.mercadolibre.com.mx/authorization';
const origin = 'https://api.mercadolibre.com';

// Escalonamiento acotado de vigencias:
// - prepare: salto automatico manager -> api (30 s)
// - auth: consentimiento humano + MFA en Mercado Libre (300 s)
// - confirm: ventana posterior al callback en manager (120 s)
const PREPARE_TTL_SEC = 30;
const AUTH_TTL_SEC = 300;
const CONFIRM_TTL_SEC = 120;

const { identityScope, validateOAuthScopes, summary, inventory, getPolicyDescriptor } = require('./scope-policy.cjs');

function policy(method, url, bodyParams = null) {
  const opts =
    method === 'POST'
      ? {
          body:
            bodyParams ||
            new URLSearchParams({
              grant_type: 'authorization_code',
              client_id: '7007',
              client_secret: 'policy-check',
              code: 'policy-code',
              code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
              redirect_uri: callback,
            }),
        }
      : { headers: { authorization: 'Bearer policy-check' } };
  classifyAndValidate(method, url, opts, states[2]);
}

function coordinator(db, b, client, transport, grant, redis = null, options = {}) {
  check(typeof client === 'string' && /^[!-~]+$/.test(client), 'closed');
  const ring = b.ring || { active: b.vault_kid || 'k1', keys: { [b.vault_kid || 'k1']: b.vault } };
  const expectedApp = b.lab ? '7007' : '1932960715884204';
  const authBaseUrl = b.lab && options.authUrl ? options.authUrl : auth;
  const aad = [b.id, b.seller, b.app, b.lab, callback, grant.generation].join('|');
  const mediator = createMediator({
    db,
    installationId: b.id,
    expectedSeller: b.seller,
    expectedClientId: b.app,
    expectedRedirectUri: callback,
    getGrant: () => grant,
    transport,
    resolver: options.resolver,
    component: 'oauth_internal',
  });

  async function gate() {
    check(
      typeof b.lab === 'boolean' &&
        b.app === expectedApp &&
        grant.mode === states[2] &&
        grant.expires > Date.now() &&
        grant.seller === b.seller &&
        (b.lab ? grant.lab === undefined || grant.lab === b.lab : grant.lab === false),
    );
    const r = await db.query(
      'SELECT generation,mode FROM installation WHERE id=$1 AND NOT stopped AND lab=$2 AND app=$3 AND seller=$4',
      [b.id, b.lab, b.app, b.seller],
    );
    const row = r.rows[0];
    check(row && row.generation === grant.generation);
    check(row.mode === states[2] || b.lab === true);
    if (!b.lab) {
      check(typeof grant.windowId === 'string' && /^[0-9a-f-]{36}$/i.test(grant.windowId));
      const wr = await db.query(
        "SELECT generation,seller,status,expires_at FROM auth_windows WHERE window_id=$1 AND status='active' AND expires_at > now()",
        [grant.windowId],
      );
      const win = wr.rows[0];
      check(win && win.generation === grant.generation && win.seller === b.seller);
    }
  }

  async function change(where, args) {
    await gate();
    const result = await db.query(
      where +
        ' AND EXISTS(SELECT FROM permissions p WHERE p.state=flows.state AND p.ticket=$' +
        (args.length + 1) +
        ' AND p.expires>now()) AND expires>now() AND generation=(SELECT generation FROM installation WHERE NOT stopped) RETURNING *',
      [...args, hash(grant.ticket)],
    );
    check(result.rowCount === 1);
    return result.rows[0];
  }

  async function begin(actor) {
    check(
      actor.owner === true &&
        actor.session === grant.session &&
        actor.origin === 'https://manager.lumaes.store' &&
        actor.site === 'same-origin' &&
        actor.csrf === grant.csrf &&
        grant.csrf &&
        actor.session,
    );
    await gate();
    const desc = getPolicyDescriptor();
    check(desc.rawReviewValid, 'policy_config_invalid');
    if (typeof options.verifyPolicySymmetry === 'function') {
      await options.verifyPolicySymmetry(desc);
    }
    const state = random();
    const prepareNonce = random();
    const verifier = random();
    const key = hash(state);
    check(typeof grant.ticket === 'string' && /^[\w-]{43}$/.test(grant.ticket));
    const expires = new Date(Math.min(Date.now() + AUTH_TTL_SEC * 1000, grant.expires));

    if (redis) {
      const ok = await redis.set(
        'prepare:' + key,
        JSON.stringify({ prepare: hash(prepareNonce), session: hash(actor.session), generation: grant.generation }),
        'EX',
        PREPARE_TTL_SEC,
        'NX',
      );
      check(ok === 'OK');
    }

    await db.query(
      "WITH created AS (INSERT INTO flows(state,session_hash,browser_hash,generation,expires,verifier,status) VALUES($1,$2,$3,$4,$5,$6,'pending') RETURNING state,session_hash,generation,expires) INSERT INTO permissions(ticket,state,session_hash,generation,expires) SELECT $7,state,session_hash,generation,expires FROM created",
      [
        key,
        hash(actor.session),
        'pending:' + hash(prepareNonce),
        grant.generation,
        expires,
        seal(b.pkce, aad + key, verifier),
        hash(grant.ticket),
      ],
    );
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: b.app,
      redirect_uri: callback,
      state,
      code_challenge: hash(verifier),
      code_challenge_method: 'S256',
    });
    return {
      state,
      key,
      prepareUrl: prepareRoute + '?state=' + state,
      preparePath: '/auth/mercadolibre/prepare?state=' + state,
      url: authBaseUrl + '?' + query.toString(),
      query,
      ttl: { prepare: PREPARE_TTL_SEC, auth: AUTH_TTL_SEC, confirm: CONFIRM_TTL_SEC },
    };
  }

  async function prepare(params) {
    await gate();
    const state = params.get('state');
    check(params.size === 1 && params.getAll('state').length === 1 && /^[\w-]{43}$/.test(state));
    const key = hash(state);
    const browser = random();
    const browserHash = hash(browser);

    if (redis) {
      const raw = await redis.get('prepare:' + key);
      check(typeof raw === 'string');
      const rec = JSON.parse(raw);
      check(rec.generation === grant.generation);
      check((await redis.del('prepare:' + key)) === 1);
      const ok = await redis.set(
        'flow:' + key,
        JSON.stringify({ session: rec.session, browser: browserHash, generation: grant.generation }),
        'EX',
        AUTH_TTL_SEC,
        'NX',
      );
      check(ok === 'OK');
    }

    const row = await change(
      "UPDATE flows SET browser_hash=$2,updated=now() WHERE state=$1 AND status='pending' AND browser_hash LIKE 'pending:%'",
      [key, browserHash],
    );
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: b.app,
      redirect_uri: callback,
      state,
      code_challenge: hash(open(b.pkce, aad + key, row.verifier)),
      code_challenge_method: 'S256',
    });
    return {
      key,
      browser,
      cookie: '__Host-flow=' + browser + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + AUTH_TTL_SEC,
      location: authBaseUrl + '?' + query.toString(),
      query,
    };
  }

  async function returned(params, browser) {
    const state = params.get('state');
    const code = params.get('code');
    const errorVal = params.get('error');
    const errorDesc = params.get('error_description');
    check(
      params.getAll('state').length === 1 &&
        /^[\w-]{43}$/.test(state) &&
        typeof browser === 'string' &&
        /^[\w-]{43}$/.test(browser),
    );
    const denied = params.has('error');
    if (denied) {
      const allowedSize = params.has('error_description') ? 3 : 2;
      check(
        params.size === allowedSize &&
          params.getAll('error').length === 1 &&
          !params.has('code') &&
          /^[a-z0-9_.-]{1,64}$/i.test(errorVal),
      );
      if (params.has('error_description')) {
        check(
          params.getAll('error_description').length === 1 &&
            typeof errorDesc === 'string' &&
            errorDesc.length <= 256 &&
            /^[\x20-\x7e]*$/.test(errorDesc),
        );
      }
    } else {
      check(
        params.size === 2 &&
          params.getAll('code').length === 1 &&
          !params.has('error') &&
          code &&
          /^[\w.-]{1,2048}$/.test(code),
      );
    }
    const key = hash(state);
    const browserHash = hash(browser);

    if (redis) {
      const raw = await redis.get('flow:' + key);
      check(typeof raw === 'string');
      const rec = JSON.parse(raw);
      check(rec.browser === browserHash && rec.generation === grant.generation);
      check((await redis.del('flow:' + key)) === 1);
    }

    const reason = denied ? (errorVal === 'access_denied' ? 'access_denied' : 'provider_error') : null;
    await change(
      "UPDATE flows SET code=$3,status=$4,reason=$5,updated=now() WHERE state=$1 AND browser_hash=$2 AND browser_hash NOT LIKE 'pending:%' AND status='pending'",
      [key, browserHash, denied ? null : seal(b.pkce, aad + key, code), denied ? 'rejected' : 'returned', reason],
    );
    return { key, status: denied ? 'rejected' : 'returned', location: continueRoute };
  }

  async function finish(key, session) {
    check(session === grant.session);
    const row = await change(
      (b.lab ? '' : `WITH claim AS (
         UPDATE auth_windows SET close_reason='flow:'||$1
         WHERE window_id=$3 AND status='active' AND close_reason IS NULL
           AND generation=(SELECT generation FROM installation WHERE NOT stopped AND mode='AUTORIZACION_PUNTUAL')
           AND token_calls=0 AND expires_at>now()
           AND EXISTS (SELECT 1 FROM flows WHERE state=$1 AND session_hash=$2 AND status='returned')
         RETURNING generation) `) +
      "UPDATE flows SET status='exchanging',updated=now() WHERE state=$1 AND session_hash=$2 AND status='returned' AND updated > now() - interval '120 seconds'" +
        (b.lab ? '' : ' AND generation=(SELECT generation FROM claim)'),
      b.lab ? [key, hash(session)] : [key, hash(session), grant.windowId],
    );
    let diagnostic = null;
    let outcome = 'uncertain';
    let reason = 'uncertain';
    let receivedToken = null;
    let form = null;
    const trySealDiagnostic = tokenObj => {
      if (!tokenObj || typeof tokenObj !== 'object' || tokenObj.scope === undefined) return null;
      try {
        const excluded = [client, tokenObj.access_token, tokenObj.refresh_token];
        if (form) excluded.push(form.get('code'), form.get('code_verifier'));
        return inventory(
          tokenObj.scope,
          ring,
          [b.id, b.app, b.seller, grant.generation, key].join('|'),
          excluded,
        );
      } catch {
        console.warn(JSON.stringify({ event: 'scope_inventory_unavailable' }));
        return null;
      }
    };

    try {
      form = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: b.app,
        client_secret: client,
        code: open(b.pkce, aad + key, row.code),
        code_verifier: open(b.pkce, aad + key, row.verifier),
        redirect_uri: callback,
      });



      const desc = getPolicyDescriptor();
      if (!desc.rawReviewValid) {
        throw Object.assign(Error('policy_config_invalid'), {
          deterministicOutcome: 'rejected',
          deterministicReason: 'policy_config_invalid',
        });
      }
      if (typeof options.verifyPolicySymmetry === 'function') {
        try {
          await options.verifyPolicySymmetry(desc);
        } catch (err) {
          const symReason =
            err?.blockReason || (err?.message === 'policy_mismatch' ? 'policy_mismatch' : 'policy_sync_required');
          throw Object.assign(Error(symReason), {
            deterministicOutcome: 'rejected',
            deterministicReason: symReason,
          });
        }
      }

      async function mediatedJson(method, path, opts) {
        const callDesc = getPolicyDescriptor();
        check(callDesc.rawReviewValid, 'policy_config_invalid');
        const res = await mediator.mediate(method, origin + path, opts, {
          correlationId: key.slice(0, 24),
          attempt: 1,
          windowId: grant.windowId,
          apiPolicyMode: callDesc.policyMode,
          apiScopePolicyVersion: callDesc.scopePolicyVersion,
          apiReviewValid: callDesc.rawReviewValid,
        });
        check(res.status === 200 && !res.redirected && /^application\/json\b/.test(res.headers.get('content-type') || ''));
        const text = await res.text();
        check(text.length < 32768);
        try {
          return parseStrictJson(text, ['user_id', 'id']);
        } catch (err) {
          throw Object.assign(Error('response_invalid'), {
            deterministicOutcome: 'rejected',
            deterministicReason: 'response_invalid',
            cause: err,
          });
        }
      }

      const requestStart = Date.now();
      const token = await mediatedJson('POST', '/oauth/token', { body: form });
      if (!token || typeof token !== 'object' || Array.isArray(token)) {
        outcome = 'rejected';
        reason = 'response_invalid';
      } else {
        receivedToken = token;
        const scopeCheck = identityScope(token.scope);
        if (!scopeCheck.ok || scopeCheck.duplicate) {
          console.warn(
            JSON.stringify({
              event: 'oauth_scope',
              reason: scopeCheck.reason || 'scope_duplicate',
              ...summary(token.scope),
            }),
          );
        }
        if (!scopeCheck.ok) {
          outcome = 'rejected';
          reason = scopeCheck.reason;
          if (reason === 'scope_unexpected' || reason === 'scope_missing') {
            diagnostic = trySealDiagnostic(token);
          }
        } else if (typeof token.refresh_token !== 'string' || !/^[!-~]{1,4096}$/.test(token.refresh_token)) {
          outcome = 'rejected';
          reason = 'refresh_token_missing';
          diagnostic = trySealDiagnostic(token);
        } else if (
          typeof token.access_token !== 'string' ||
          !/^[!-~]{1,4096}$/.test(token.access_token) ||
          token.access_token === token.refresh_token ||
          token.token_type?.toLowerCase() !== 'bearer' ||
          !Number.isSafeInteger(token.expires_in) ||
          token.expires_in <= 0 ||
          token.expires_in > 86400
        ) {
          outcome = 'rejected';
          reason = 'token_invalid';
          diagnostic = trySealDiagnostic(token);
        } else if (typeof token.user_id !== 'string' || !/^[1-9]\d{0,19}$/.test(token.user_id)) {
          outcome = 'rejected';
          reason = 'identity_missing';
          diagnostic = trySealDiagnostic(token);
        } else if (token.user_id !== b.seller) {
          outcome = 'rejected';
          reason = 'identity_mismatch';
          diagnostic = trySealDiagnostic(token);
        } else {
          const expires = requestStart + token.expires_in * 1000;
          if (Date.now() >= expires) {
            outcome = 'rejected';
            reason = 'token_expired';
            diagnostic = trySealDiagnostic(token);
          } else {
            const me = await mediatedJson('GET', '/users/me', { headers: { authorization: 'Bearer ' + token.access_token } });
            if (Date.now() >= expires) {
              outcome = 'rejected';
              reason = 'token_expired';
              diagnostic = trySealDiagnostic(token);
            } else if (!me || typeof me !== 'object' || Array.isArray(me)) {
              outcome = 'rejected';
              reason = 'response_invalid';
              diagnostic = trySealDiagnostic(token);
            } else if (typeof me.id !== 'string' || !/^[1-9]\d{0,19}$/.test(me.id)) {
              outcome = 'rejected';
              reason = 'identity_missing';
              diagnostic = trySealDiagnostic(token);
            } else if (me.id !== b.seller) {
              outcome = 'rejected';
              reason = 'identity_mismatch';
              diagnostic = trySealDiagnostic(token);
            } else {
              const restriction = scopeCheck.restricted
                ? {
                    policy: scopeCheck.canonical,
                    capabilities: [],
                    evidence: summary(token.scope),
                    inventory: inventory(token.scope, ring, [b.id, b.app, b.seller, grant.generation, key].join('|'), [
                      client,
                      token.access_token,
                      token.refresh_token,
                      form.get('code'),
                      form.get('code_verifier'),
                    ]),
                  }
                : {};
              const { kid, box } = sealKey(ring, aad + key, {
                ...restriction,
                access: token.access_token,
                refresh: token.refresh_token,
                expires,
              });
              // Once exchange and identity validation succeed, persist custody even if window TTL elapsed mid-flight,
              // while still honoring EmergencyStop (stopped=false and current generation).
              const heldRes = await db.query(
                "UPDATE flows SET tokens=$2,kid=$3,scope=$4,identity_id=$5,status='held',code=NULL,verifier=NULL,reason=NULL,updated=now() WHERE state=$1 AND status='exchanging' AND generation=(SELECT generation FROM installation WHERE NOT stopped) RETURNING state",
                [key, box, kid, scopeCheck.canonical, me.id],
              );
              check(heldRes.rowCount === 1);
              if (!b.lab && grant.windowId) {
                await db
                  .query(
                    "UPDATE auth_windows SET status='consumed',closed_at=now(),close_reason=COALESCE(close_reason,'exchange_held') WHERE window_id=$1 AND status='active'",
                    [grant.windowId],
                  )
                  .catch(() => {});
              }
              return 'held';
            }
          }
        }
      }
    } catch (err) {
      if (err && err.deterministicOutcome === 'rejected' && err.deterministicReason) {
        outcome = 'rejected';
        reason = err.deterministicReason;
        if (receivedToken && diagnostic === null) {
          diagnostic = trySealDiagnostic(receivedToken);
        }
      } else if (
        err &&
        ['policy_mismatch', 'policy_config_invalid', 'policy_sync_required'].includes(err.blockReason || err.message)
      ) {
        outcome = 'rejected';
        reason = err.blockReason || err.message;
      }
      /* Never retry ambiguous exchange. */
    }
    try {
      await db.query(
        "UPDATE flows SET status=$2,reason=$3,code=NULL,verifier=NULL,scope=$4,updated=now() WHERE state=$1 AND status='exchanging'",
        [key, outcome, reason, diagnostic],
      );
      if (!b.lab && grant.windowId) {
        await db.query(
          "UPDATE auth_windows SET status='consumed',closed_at=now(),close_reason=COALESCE(close_reason,$2) WHERE window_id=$1 AND status='active'",
          [grant.windowId, 'exchange_' + reason],
        ).catch(() => {});
      }
    } catch {
      console.error(JSON.stringify({ event: 'oauth_custody_fallback', outcome, reason, statePrefix: String(key).slice(0, 12) }));
    }
    return outcome;
  }

  async function revoke(key, session) {
    check(session === grant.session);
    check(
      typeof b.lab === 'boolean' &&
        b.app === expectedApp &&
        grant.mode === states[2] &&
        grant.seller === b.seller &&
        (b.lab ? grant.lab === undefined || grant.lab === b.lab : grant.lab === false),
    );
    const instRow = (
      await db.query(
        'SELECT generation,mode FROM installation WHERE id=$1 AND NOT stopped AND lab=$2 AND app=$3 AND seller=$4',
        [b.id, b.lab, b.app, b.seller],
      )
    ).rows[0];
    check(instRow && instRow.generation === grant.generation && (instRow.mode === states[2] || b.lab === true));
    const res = await db.query(
      "UPDATE flows SET status='revoked',tokens=NULL,kid=NULL,code=NULL,verifier=NULL,reason='owner_revoked',updated=now() WHERE state=$1 AND session_hash=$2 AND generation=$3 AND (status IN ('pending','returned','held','uncertain','rejected') OR (status='exchanging' AND updated < now() - interval '30 seconds')) RETURNING state",
      [key, hash(session), grant.generation],
    );
    check(res.rowCount === 1);
    return 'revoked';
  }

  return { begin, prepare, returned, finish, revoke, aad, mediator };
}

async function prepareRequest(req, service) {
  if (!service) return { status: 403 };
  try {
    const uri = new URL(req.url, 'https://api.lumaes.store');
    check(req.method === 'GET' && uri.origin + uri.pathname === prepareRoute);
    const result = await service.prepare(uri.searchParams);
    return {
      status: 303,
      headers: {
        location: result.location,
        'set-cookie': result.cookie,
      },
    };
  } catch {
    return { status: 400 };
  }
}

async function callbackRequest(req, service) {
  if (!service) return { status: 403 };
  try {
    const cookies = [...(req.headers.cookie || '').matchAll(/(?:^|; *)__Host-flow=([\w-]{43})(?:$|(?=;))/g)];
    check(cookies.length === 1);
    const uri = new URL(req.url, 'https://api.lumaes.store');
    check(req.method === 'GET' && uri.origin + uri.pathname === callback);
    const result = await service.returned(uri.searchParams, cookies[0][1]);
    return {
      status: 303,
      headers: {
        location: result.location,
        'set-cookie': '__Host-flow=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax',
      },
    };
  } catch {
    return { status: 400 };
  }
}

module.exports = {
  prepareRequest,
  callbackRequest,
  coordinator,
  policy,
  validateOAuthScopes,
  states,
  prepareRoute,
  callback,
  continueRoute,
  auth,
  PREPARE_TTL_SEC,
  AUTH_TTL_SEC,
  CONFIRM_TTL_SEC,
};