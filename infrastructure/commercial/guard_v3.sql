-- Idempotent additive upgrade v3: explicit punctual authorization windows and least-privilege egress mediator role.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'egress_mediator') THEN
    RAISE EXCEPTION 'egress_mediator role must be created before applying guard_v3.sql';
  END IF;
END $$;

ALTER ROLE egress_mediator NOCREATEDB NOCREATEROLE NOSUPERUSER NOREPLICATION NOBYPASSRLS;

ALTER TABLE journal DROP CONSTRAINT IF EXISTS journal_category_check;
ALTER TABLE journal ADD CONSTRAINT journal_category_check CHECK(
  category IN ('pending','returned','exchanging','held','rejected','uncertain','revoked','stop','rekey','mode_blocked','auth_opened','auth_closed','grant_revoked')
);

CREATE TABLE IF NOT EXISTS auth_windows (
  window_id uuid PRIMARY KEY,
  generation int NOT NULL,
  seller text NOT NULL,
  allowed_ops text[] NOT NULL CHECK(allowed_ops = ARRAY['oauth_exchange','users_me']),
  token_calls int NOT NULL DEFAULT 0 CHECK(token_calls >= 0 AND token_calls <= 1),
  me_calls int NOT NULL DEFAULT 0 CHECK(me_calls >= 0 AND me_calls <= 1),
  opened_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  closed_at timestamptz,
  status text NOT NULL CHECK(status IN ('active','consumed','closed','expired','revoked')),
  close_reason text
);
ALTER TABLE auth_windows OWNER TO commercial_ddl;

CREATE OR REPLACE FUNCTION consume_egress_call(wid uuid, op text, inst_id uuid, cur_gen int, exp_seller text)
RETURNS TABLE(allowed boolean, block_reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE inst RECORD; win RECORD;
BEGIN
  PERFORM pg_advisory_xact_lock(22141);
  SELECT stopped, mode, generation, seller INTO inst FROM public.installation WHERE id = inst_id FOR SHARE;
  IF NOT FOUND THEN RETURN QUERY SELECT false, 'installation_missing'::text; RETURN; END IF;
  IF inst.stopped THEN RETURN QUERY SELECT false, 'stop_active'::text; RETURN; END IF;
  IF inst.mode <> 'AUTORIZACION_PUNTUAL' THEN RETURN QUERY SELECT false, 'mode_blocked'::text; RETURN; END IF;
  IF inst.generation <> cur_gen OR inst.seller <> exp_seller THEN RETURN QUERY SELECT false, 'grant_invalid'::text; RETURN; END IF;

  SELECT * INTO win FROM public.auth_windows WHERE window_id = wid FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT false, 'window_missing'::text; RETURN; END IF;
  IF win.status <> 'active' THEN RETURN QUERY SELECT false, 'window_inactive'::text; RETURN; END IF;
  IF win.generation <> inst.generation OR win.seller <> inst.seller THEN RETURN QUERY SELECT false, 'grant_invalid'::text; RETURN; END IF;
  IF win.expires_at <= now() THEN
    UPDATE public.auth_windows SET status='expired', closed_at=now(), close_reason='ttl_expired' WHERE window_id=wid AND status='active';
    RETURN QUERY SELECT false, 'grant_expired'::text;
    RETURN;
  END IF;
  IF NOT (op = ANY(win.allowed_ops)) THEN RETURN QUERY SELECT false, 'op_denied'::text; RETURN; END IF;

  IF op = 'oauth_exchange' THEN
    IF win.token_calls >= 1 THEN RETURN QUERY SELECT false, 'window_call_limit'::text; RETURN; END IF;
    UPDATE public.auth_windows SET token_calls = token_calls + 1 WHERE window_id = wid;
    RETURN QUERY SELECT true, NULL::text;
    RETURN;
  ELSIF op = 'users_me' THEN
    IF win.me_calls >= 1 OR win.token_calls <> 1 THEN RETURN QUERY SELECT false, 'window_call_limit'::text; RETURN; END IF;
    UPDATE public.auth_windows SET me_calls = me_calls + 1 WHERE window_id = wid;
    RETURN QUERY SELECT true, NULL::text;
    RETURN;
  END IF;
  RETURN QUERY SELECT false, 'op_denied'::text;
END $$;
ALTER FUNCTION consume_egress_call(uuid, text, uuid, int, text) OWNER TO commercial_ddl;

REVOKE ALL ON TABLE auth_windows FROM PUBLIC, panel, oauth, intake, audit, archive, egress_mediator;
GRANT SELECT ON TABLE auth_windows TO panel, oauth, archive, audit, egress_mediator;
GRANT UPDATE(closed_at, status, close_reason) ON TABLE auth_windows TO oauth;

REVOKE ALL ON TABLE installation FROM egress_mediator;
GRANT SELECT(id,version,generation,stopped,app,seller,lab,mode,vault_kid) ON installation TO egress_mediator;
REVOKE ALL ON TABLE api_audit FROM egress_mediator;
GRANT INSERT ON api_audit TO egress_mediator;
GRANT USAGE, SELECT ON SEQUENCE api_audit_id_seq TO egress_mediator;
REVOKE EXECUTE ON FUNCTION consume_egress_call(uuid, text, uuid, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consume_egress_call(uuid, text, uuid, int, text) TO egress_mediator;
GRANT CONNECT ON DATABASE quarantine TO egress_mediator;
GRANT USAGE ON SCHEMA public TO egress_mediator;
