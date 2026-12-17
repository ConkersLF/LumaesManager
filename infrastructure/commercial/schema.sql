REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON DATABASE quarantine FROM PUBLIC;
GRANT CONNECT ON DATABASE quarantine TO panel,oauth,intake,audit,archive;
GRANT USAGE ON SCHEMA public TO panel,oauth,intake,audit,archive;

CREATE TABLE installation (
  singleton boolean PRIMARY KEY CHECK(singleton),
  version int CHECK(version=1),
  id uuid NOT NULL,
  app text NOT NULL,
  seller text NOT NULL,
  marker text NOT NULL,
  generation int NOT NULL DEFAULT 1,
  stopped boolean NOT NULL DEFAULT false,
  lab boolean NOT NULL,
  mode text NOT NULL DEFAULT 'PREPARACION' CHECK(mode IN ('DESHABILITADO','PREPARACION','AUTORIZACION_PUNTUAL','LECTURA_CONTROLADA','MONITOREO','OBSERVACION')),
  vault_kid text NOT NULL DEFAULT 'k1',
  checksum text NOT NULL
);

CREATE TABLE flows (
  state text PRIMARY KEY,
  session_hash text NOT NULL,
  browser_hash text NOT NULL,
  generation int NOT NULL,
  expires timestamptz NOT NULL,
  verifier text,
  code text,
  tokens text,
  kid text,
  scope text,
  identity_id text,
  status text NOT NULL CHECK(status IN ('pending','returned','exchanging','held','rejected','uncertain','revoked')),
  reason text,
  created timestamptz DEFAULT now(),
  updated timestamptz DEFAULT now()
);

CREATE TABLE notices (
  generation int,
  topic text,
  resource text,
  event text,
  action text,
  scope text NOT NULL DEFAULT 'commercial:quarantine',
  reported text,
  attempts int NOT NULL DEFAULT 1 CHECK(attempts > 0),
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  sent text,
  duplicates bigint NOT NULL DEFAULT 0,
  reason text NOT NULL,
  status text DEFAULT 'hold' CHECK(status='hold'),
  PRIMARY KEY(generation,topic,resource,event,action)
);
CREATE INDEX notices_reason_abuse_idx ON notices(reason) WHERE reason IN ('missing-id','variant');

CREATE TABLE journal (
  at timestamptz DEFAULT now(),
  category text NOT NULL CHECK(category IN ('pending','returned','exchanging','held','rejected','uncertain','revoked','stop','rekey','mode_blocked')),
  generation int,
  reason text
);

CREATE TABLE panel_sessions (
  digest text PRIMARY KEY,
  csrf text NOT NULL,
  generation int NOT NULL,
  expires timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  created timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_audit (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  operation text NOT NULL,
  method text NOT NULL CHECK(method IN ('GET','POST')),
  normalized_path text NOT NULL,
  duration_ms int NOT NULL CHECK(duration_ms >= 0),
  http_status int,
  block_reason text,
  component text NOT NULL,
  correlation_id text NOT NULL,
  attempt int NOT NULL DEFAULT 1 CHECK(attempt >= 1)
);

CREATE FUNCTION record_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
  INSERT INTO public.journal(category, generation, reason) VALUES(NEW.status, NEW.generation, NEW.reason);
  RETURN NEW;
END $$;

CREATE TRIGGER changes AFTER INSERT OR UPDATE ON flows FOR EACH ROW EXECUTE FUNCTION record_change();

CREATE FUNCTION preserve(
  g int, t text, r text, e text, a text, s text, m text,
  rp text DEFAULT NULL, att int DEFAULT 1, sc text DEFAULT 'commercial:quarantine'
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE d bigint; known boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(22140);
  IF NOT EXISTS(SELECT FROM public.installation WHERE generation=g)
     OR length(r)>180 OR length(e)>128 OR length(a)>40 OR length(s)>60 OR length(m)>40
     OR (rp IS NOT NULL AND length(rp)>60)
     OR att<1 OR att>9999
     OR length(sc)>64
     OR t NOT IN ('messages','orders_v2','payments') THEN
    RAISE EXCEPTION 'scope';
  END IF;
  -- Duplicates of an already preserved notice never grow the table and are always absorbed.
  SELECT EXISTS(SELECT 1 FROM public.notices WHERE generation=g AND topic=t AND resource=r AND event=e AND action=a) INTO known;
  IF NOT known THEN
    -- Global ceiling: 256 MiB including indexes (pg_total_relation_size).
    IF pg_total_relation_size('public.notices')>=268435456 THEN
      RAISE EXCEPTION 'capacity';
    END IF;
    -- Independent per-class ROW ceilings. They do not depend on the total table size, so legitimate
    -- canonical growth can never starve the classes below, and fabricated rows of one class can never
    -- consume the budget of another. Worst-case bytes are measured by scripts/commercial-quota-test.ps1.
    IF m='missing-id' AND (SELECT count(*) FROM public.notices WHERE reason='missing-id')>=20000 THEN
      RAISE EXCEPTION 'capacity_unverified';
    END IF;
    IF m='variant' AND (SELECT count(*) FROM public.notices WHERE reason='variant')>=45000 THEN
      RAISE EXCEPTION 'capacity_variant';
    END IF;
  END IF;
  INSERT INTO public.notices(generation,topic,resource,event,action,scope,reported,attempts,sent,reason)
  VALUES(g,t,r,e,a,sc,rp,att,s,m)
  ON CONFLICT(generation,topic,resource,event,action) DO UPDATE
    SET duplicates=notices.duplicates+1,
        last_at=now(),
        attempts=GREATEST(notices.attempts, EXCLUDED.attempts)
  RETURNING duplicates INTO d;
  RETURN d>0;
END $$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION preserve(int,text,text,text,text,text,text,text,int,text) TO intake;
GRANT SELECT(id,version,generation,stopped,app,seller,lab,mode,vault_kid) ON installation TO oauth,intake,panel,audit;
GRANT SELECT(marker) ON installation TO oauth;
GRANT SELECT,INSERT,UPDATE(browser_hash,verifier,code,tokens,kid,scope,identity_id,status,reason,updated) ON flows TO oauth;
GRANT SELECT(status,reason,identity_id,created,updated,session_hash) ON flows TO panel;
GRANT SELECT,INSERT,UPDATE ON panel_sessions TO panel;
GRANT INSERT ON api_audit TO oauth;
GRANT USAGE,SELECT ON SEQUENCE api_audit_id_seq TO oauth;
GRANT SELECT ON api_audit TO audit,panel,archive;
GRANT SELECT ON journal TO audit;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO archive;