BEGIN;
CREATE TABLE "DecisionTemplate" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "actor" uuid NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "name" text NOT NULL,
 "purpose" text NOT NULL,
 "version" int NOT NULL,
 "active" boolean NOT NULL,
 "body" text NOT NULL,
 "variables" text[] NOT NULL,
 "ceiling" int NOT NULL,
 UNIQUE("scope","version"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$' AND version>0),
 FOREIGN KEY(actor) REFERENCES "User"(id), CHECK(purpose='engraving' AND ceiling BETWEEN 1 AND 350 AND length(body) BETWEEN 1 AND 350)
);
REVOKE ALL ON "DecisionTemplate" FROM lumaes_app;
GRANT SELECT, INSERT ON "DecisionTemplate" TO lumaes_app;
CREATE TABLE "DecisionEvidence" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "subject" text NOT NULL,
 "version" int NOT NULL,
 "observed" timestamptz(3) NOT NULL,
 "pack" text,
 "conversation" text,
 "orders" text[] NOT NULL,
 "proof" jsonb NOT NULL,
 UNIQUE("scope","subject","version"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$' AND version>0),
 CHECK(cardinality(orders) BETWEEN 1 AND 50)
);
REVOKE ALL ON "DecisionEvidence" FROM lumaes_app;
GRANT SELECT, INSERT ON "DecisionEvidence" TO lumaes_app;
CREATE TABLE "DecisionRecord" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "actor" uuid NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "expires" timestamptz(3) NOT NULL,
 "invalidated" timestamptz(3),
 "connectionId" uuid NOT NULL,
 "ownerKey" text NOT NULL,
 "subject" text NOT NULL,
 "conversation" text,
 "orders" text[] NOT NULL,
 "items" text[] NOT NULL,
 "evaluation" uuid NOT NULL,
 "evidence" uuid,
 "template" uuid,
 "version" int NOT NULL,
 "state" text NOT NULL,
 "reason" text NOT NULL,
 "snapshot" jsonb NOT NULL,
 "draft" text,
 "fingerprint" text NOT NULL,
 "automationAllowed" boolean NOT NULL,
 UNIQUE("ownerKey","subject","version"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$' AND version>0),
 FOREIGN KEY(actor) REFERENCES "User"(id), FOREIGN KEY("connectionId") REFERENCES "MarketConnection"(id),
 FOREIGN KEY(evaluation) REFERENCES "CatalogEvaluation"(id), FOREIGN KEY(template) REFERENCES "DecisionTemplate"(id),
 FOREIGN KEY(evidence) REFERENCES "DecisionEvidence"(id),
 CHECK(NOT "automationAllowed" AND expires>created AND cardinality(orders) BETWEEN 1 AND 50),
 CHECK(state IN ('WAITING_PAYMENT','CANCELLED','NOT_REQUIRED','WAITING_DATA','WAITING_CONVERSATION','MANUAL_REVIEW','ALREADY_REQUESTED','ALREADY_PROVIDED','DRAFT_READY','BLOCKED','STALE')),
 CHECK((draft IS NOT NULL)=(state='DRAFT_READY')),
 CHECK(draft IS NULL OR (length(draft) BETWEEN 1 AND 350 AND template IS NOT NULL AND conversation IS NOT NULL AND evidence IS NOT NULL))
);
REVOKE ALL ON "DecisionRecord" FROM lumaes_app;
GRANT SELECT, INSERT ON "DecisionRecord" TO lumaes_app;
GRANT UPDATE(invalidated) ON "DecisionRecord" TO lumaes_app;
CREATE UNIQUE INDEX decision_current ON "DecisionRecord"(scope,subject) WHERE invalidated IS NULL;
CREATE UNIQUE INDEX decision_conversation ON "DecisionRecord"("ownerKey",conversation)
 WHERE invalidated IS NULL AND draft IS NOT NULL;
CREATE UNIQUE INDEX decision_subject ON "DecisionRecord"("ownerKey",subject)
 WHERE invalidated IS NULL AND draft IS NOT NULL;
CREATE FUNCTION invalidate_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='SalesOrder' THEN
   UPDATE "DecisionRecord" SET invalidated=clock_timestamp() WHERE invalidated IS NULL AND scope=NEW.scope
     AND (NEW.external=ANY(orders) OR subject='pack:'||NEW.pack);
 ELSIF TG_TABLE_NAME='SalesLine' THEN
   UPDATE "DecisionRecord" d SET invalidated=clock_timestamp() FROM "SalesOrder" o
    WHERE o.id=NEW."orderId" AND d.invalidated IS NULL AND d.scope=o.scope AND o.external=ANY(d.orders);
 ELSIF TG_TABLE_NAME='MarketConnection' THEN
   UPDATE "DecisionRecord" SET invalidated=clock_timestamp() WHERE invalidated IS NULL AND "connectionId"=NEW.id;
 ELSIF TG_TABLE_NAME='CatalogRule' THEN
   UPDATE "DecisionRecord" d SET invalidated=clock_timestamp() FROM "CatalogProduct" p
    WHERE p.id=NEW.product AND d.scope=NEW.scope AND d.invalidated IS NULL AND p.item=ANY(d.items);
 ELSIF TG_TABLE_NAME='DecisionEvidence' THEN
   UPDATE "DecisionRecord" SET invalidated=clock_timestamp() WHERE invalidated IS NULL AND scope=NEW.scope
    AND (subject=NEW.subject OR conversation=NEW.conversation OR orders && NEW.orders);
 ELSE
   UPDATE "DecisionRecord" SET invalidated=clock_timestamp() WHERE invalidated IS NULL AND scope=NEW.scope;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER decision_order AFTER INSERT OR UPDATE OF revision,status,pack,paid,total,currency,payments,cancellation,quality,reconcile ON "SalesOrder" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
CREATE TRIGGER decision_line AFTER INSERT OR UPDATE ON "SalesLine" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
CREATE TRIGGER decision_connection AFTER UPDATE OF generation,status,permissions,scopes,"expiresAt" ON "MarketConnection" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
CREATE TRIGGER decision_rule AFTER INSERT ON "CatalogRule" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
CREATE TRIGGER decision_history AFTER INSERT ON "DecisionEvidence" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
CREATE TRIGGER decision_template AFTER INSERT ON "DecisionTemplate" FOR EACH ROW EXECUTE FUNCTION invalidate_decision();
COMMIT;
