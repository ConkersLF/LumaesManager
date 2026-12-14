BEGIN;
CREATE TABLE "SendIntent" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "ownerKey" text NOT NULL,
 "subject" text NOT NULL,
 "conversation" text NOT NULL,
 "orders" text[] NOT NULL,
 "decision" uuid NOT NULL,
 "request" uuid NOT NULL,
 "connectionId" uuid NOT NULL,
 "generation" uuid NOT NULL,
 "actor" uuid NOT NULL,
 "policy" jsonb NOT NULL,
 "routeHash" text NOT NULL,
 "contentHash" text NOT NULL,
 "draftVersion" int NOT NULL,
 "templateVersion" int NOT NULL,
 "state" text NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "updated" timestamptz(3) NOT NULL,
 "lease" timestamptz(3),
 "ticket" uuid,
 "attempts" int NOT NULL,
 "duplicates" int NOT NULL,
 "receipt" text,
 "error" text,
 FOREIGN KEY(decision) REFERENCES "DecisionRecord"(id), FOREIGN KEY(actor) REFERENCES "User"(id),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$' AND attempts BETWEEN 0 AND 1 AND duplicates>=0),
 CHECK(state IN ('PREPARED','QUEUED','RESERVED','VALIDATING','SENDING','ACCEPTED','CONFIRMED','REJECTED','UNCERTAIN','BLOCKED','CANCELLED','STALE','MANUAL_REVIEW')),
 CHECK(state NOT IN ('SENDING','ACCEPTED','CONFIRMED','UNCERTAIN','REJECTED') OR attempts=1),
 CHECK(state NOT IN ('ACCEPTED','CONFIRMED') OR receipt IS NOT NULL)
);
REVOKE ALL ON "SendIntent" FROM lumaes_app;
GRANT SELECT, INSERT ON "SendIntent" TO lumaes_app;
CREATE TABLE "SendKey" (
 "key" text PRIMARY KEY,
 "intent" uuid NOT NULL,
 FOREIGN KEY(intent) REFERENCES "SendIntent"(id)
);
REVOKE ALL ON "SendKey" FROM lumaes_app;
GRANT SELECT, INSERT ON "SendKey" TO lumaes_app;
CREATE TABLE "SendAudit" (
 "id" uuid PRIMARY KEY,
 "intent" uuid NOT NULL,
 "state" text NOT NULL,
 "reason" text,
 "at" timestamptz(3) NOT NULL,
 FOREIGN KEY(intent) REFERENCES "SendIntent"(id)
);
REVOKE ALL ON "SendAudit" FROM lumaes_app;
GRANT SELECT, INSERT ON "SendAudit" TO lumaes_app;
CREATE INDEX send_ready ON "SendIntent"(scope,state,lease);
CREATE INDEX send_history ON "SendAudit"(intent,at);
GRANT UPDATE(state,updated,lease,ticket,attempts,duplicates,receipt,error) ON "SendIntent" TO lumaes_app;
CREATE FUNCTION audit_local_send() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
   IF NEW.attempts<OLD.attempts OR (OLD.attempts=1 AND NEW.state IS DISTINCT FROM OLD.state AND NOT (
       (OLD.state='SENDING' AND NEW.state IN ('ACCEPTED','CONFIRMED','REJECTED','UNCERTAIN')) OR
       (OLD.state IN ('ACCEPTED','UNCERTAIN') AND NEW.state='CONFIRMED'))) THEN
     RAISE EXCEPTION 'unsafe transition';
   END IF;
   IF NEW.state=OLD.state THEN RETURN NEW; END IF;
 END IF;
 INSERT INTO "SendAudit" VALUES(gen_random_uuid(),NEW.id,NEW.state,NEW.error,clock_timestamp());
 RETURN NEW;
END $$;
CREATE TRIGGER audit_send AFTER INSERT OR UPDATE ON "SendIntent" FOR EACH ROW EXECUTE FUNCTION audit_local_send();
COMMIT;
