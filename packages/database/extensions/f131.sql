BEGIN;
SET LOCAL search_path = public, pg_catalog;
DO $$
BEGIN
 IF current_database() NOT IN ('lumaes_test','lumaes_fresh') OR
    (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) <> 18 OR
    NOT EXISTS (SELECT FROM pg_constraint WHERE conname='market_disabled' AND convalidated)
 THEN RAISE EXCEPTION 'Requires F12 testing'; END IF;
END $$;
CREATE TABLE "OperationalPrincipal" (
 id text PRIMARY KEY CHECK(id='sales-reader'),
 revision integer NOT NULL CHECK(revision>0),
 verifier text NOT NULL CHECK(length(verifier)=59),
 registered_by uuid NOT NULL REFERENCES "User"(id),
 registered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE "OperationalGrant" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 principal text NOT NULL REFERENCES "OperationalPrincipal"(id),
 version integer NOT NULL CHECK(version>0),
 business uuid NOT NULL REFERENCES "Business"(id),
 seller text NOT NULL,
 connection uuid NOT NULL REFERENCES "MarketConnection"(id),
 generation uuid NOT NULL,
 environment text NOT NULL CHECK(environment='testing'),
 scope text NOT NULL CHECK(scope LIKE 'contract:testing:%'),
 epoch uuid NOT NULL,
 capability text NOT NULL CHECK(capability='SALES_COUNT'),
 issued_by uuid NOT NULL REFERENCES "User"(id),
 issued timestamptz NOT NULL,
 expires timestamptz NOT NULL,
 reason text NOT NULL CHECK(reason='PRIVATE_REVIEW'),
 revoked timestamptz, revoked_by uuid REFERENCES "User"(id), revocation text,
 UNIQUE(principal,version),
 CHECK(expires>issued AND expires<=issued+interval '1 hour'),
 CHECK((revoked IS NULL AND revoked_by IS NULL AND revocation IS NULL) OR
 (revoked IS NOT NULL AND revoked_by IS NOT NULL AND revocation IS NOT NULL AND revocation IN ('OWNER_STOP','REPLACED')))
);
CREATE UNIQUE INDEX operational_one ON "OperationalGrant"(principal) WHERE revoked IS NULL;
CREATE TABLE "OperationalReservation" (
 job uuid PRIMARY KEY,
 grant_id uuid NOT NULL REFERENCES "OperationalGrant"(id),
 instance uuid NOT NULL,
 until_at timestamptz NOT NULL,
 completed timestamptz,
 CHECK(completed IS NULL OR completed<until_at)
);
CREATE TABLE "OperationalAudit" (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor uuid REFERENCES "User"(id), instance uuid,
 version integer NOT NULL, job uuid,
 event text NOT NULL CHECK(event ~ '^[A-Z_]{2,32}$'),
 bucket bigint,
 UNIQUE(event,version,bucket)
);
REVOKE ALL ON "OperationalPrincipal","OperationalGrant","OperationalReservation","OperationalAudit" FROM PUBLIC,lumaes_app;
GRANT SELECT,INSERT ON "OperationalPrincipal","OperationalGrant","OperationalReservation","OperationalAudit" TO lumaes_app;
GRANT UPDATE(revision,verifier,registered_by,registered_at) ON "OperationalPrincipal" TO lumaes_app;
GRANT UPDATE(revoked,revoked_by,revocation) ON "OperationalGrant" TO lumaes_app;
GRANT UPDATE(completed,instance,until_at) ON "OperationalReservation" TO lumaes_app;
COMMIT;
