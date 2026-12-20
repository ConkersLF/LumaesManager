BEGIN;
SET LOCAL search_path = public, pg_catalog;

DO $$
BEGIN
  IF current_database() NOT IN ('lumaes_test', 'lumaes_fresh') OR
     (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) <> 18 OR
     NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'market_disabled' AND convalidated)
  THEN
    RAISE EXCEPTION 'Requires F12/F13 testing environment with 18 migrations and market_disabled';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lumaes_audit_ro') THEN
    CREATE ROLE lumaes_audit_ro NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public."ApiUsageAudit" (
  id bigserial PRIMARY KEY,
  installation_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public."Business"(id) ON DELETE RESTRICT,
  environment text NOT NULL CHECK (environment = 'testing'),
  synthetic boolean NOT NULL CHECK (synthetic = true),
  fixture_key text UNIQUE,
  integration_mode text NOT NULL DEFAULT 'PREPARACION' CHECK (integration_mode IN ('DESHABILITADO','PREPARACION','AUTORIZACION_PUNTUAL','LECTURA_CONTROLADA')),
  at timestamptz NOT NULL DEFAULT now(),
  operation text NOT NULL CHECK (operation ~ '^[a-z0-9_.-]{1,64}$'),
  method text NOT NULL CHECK (method IN ('GET','POST')),
  normalized_path text NOT NULL CHECK (normalized_path ~ '^/[a-zA-Z0-9_/{}-]{0,127}$' AND normalized_path !~ '\?'),
  duration_ms int NOT NULL CHECK (duration_ms >= 0 AND duration_ms <= 600000),
  http_status int CHECK (http_status IS NULL OR (http_status >= 100 AND http_status <= 599)),
  block_reason text CHECK (block_reason IS NULL OR block_reason ~ '^[a-z0-9_.-]{1,64}$'),
  local_outcome text CHECK (local_outcome IS NULL OR local_outcome IN ('accepted','rejected','uncertain','blocked')),
  component text NOT NULL CHECK (component IN ('egress_mediator','oauth','oauth_internal','egress_blocked','egress_uncertain','api_audit_fallback')),
  correlation_id text NOT NULL CHECK (correlation_id ~ '^[A-Za-z0-9._:-]{4,64}$'),
  attempt int NOT NULL DEFAULT 1 CHECK (attempt >= 1 AND attempt <= 10)
);

ALTER TABLE public."ApiUsageAudit" OWNER TO lumaes_migrate;

CREATE INDEX IF NOT EXISTS api_usage_audit_scope_at_idx
  ON public."ApiUsageAudit" (business_id, installation_id, at DESC, id DESC);

CREATE INDEX IF NOT EXISTS api_usage_audit_path_method_idx
  ON public."ApiUsageAudit" (business_id, installation_id, normalized_path, method);

REVOKE ALL ON TABLE public."ApiUsageAudit" FROM PUBLIC, lumaes_app, lumaes_audit_ro;
GRANT USAGE ON SCHEMA public TO lumaes_audit_ro;
GRANT SELECT ON TABLE public."ApiUsageAudit" TO lumaes_audit_ro;
GRANT SELECT (id, "businessId", status, permissions, scopes) ON TABLE public."MarketConnection" TO lumaes_audit_ro;
GRANT lumaes_audit_ro TO lumaes_app;

-- Append-only synthetic fixture insertion for testing harnesses; no UPDATE or DELETE allowed.
GRANT SELECT, INSERT ON TABLE public."ApiUsageAudit" TO lumaes_app;
GRANT USAGE, SELECT ON SEQUENCE public."ApiUsageAudit_id_seq" TO lumaes_app;

COMMIT;
