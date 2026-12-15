BEGIN;
CREATE TABLE "BuyerReply" (
 id uuid PRIMARY KEY, tenant text NOT NULL, external text NOT NULL,
 conversation text NOT NULL, pack text NOT NULL, participant text NOT NULL,
 reported timestamptz(3) NOT NULL, observed timestamptz(3) NOT NULL,
 fingerprint text NOT NULL, sealed text NOT NULL, attachments jsonb NOT NULL,
 UNIQUE(tenant,external),
 CHECK (tenant ~ '^[a-f0-9]{64}$' AND external ~ '^[a-f0-9]{32}$'
 AND pack ~ '^[1-9][0-9]{0,29}$' AND jsonb_typeof(attachments)='array')
);
CREATE TABLE "ReplySource" (
 notice uuid PRIMARY KEY REFERENCES "SalesNotice"(id), scope text NOT NULL, tenant text NOT NULL,
 pack text NOT NULL, origin text NOT NULL, reply uuid REFERENCES "BuyerReply"(id),
 state text NOT NULL, orders text[] NOT NULL, requests uuid[] NOT NULL,
 decisions uuid[] NOT NULL, intents uuid[] NOT NULL,
 observed timestamptz(3) NOT NULL, duplicate boolean NOT NULL, conflict text,
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$' AND pack ~ '^[1-9][0-9]{0,29}$'
 AND origin IN ('created','sync','reconcile') AND
 state IN ('PENDING','CORRELATED','UNMATCHED','AMBIGUOUS','MANUAL_REVIEW','BLOCKED','STALE')),
 CHECK(state!='CORRELATED' OR (reply IS NOT NULL AND cardinality(orders)>0))
);
CREATE INDEX reply_contact ON "ReplySource"(tenant,pack);
CREATE INDEX reply_scope ON "ReplySource"(scope,observed DESC);
CREATE TABLE "ReplyAudit" (
 id uuid PRIMARY KEY, notice uuid NOT NULL REFERENCES "ReplySource"(notice),
 event text NOT NULL, actor uuid NOT NULL REFERENCES "User"(id), at timestamptz(3) NOT NULL
);
CREATE INDEX reply_history ON "ReplyAudit"(notice,at);
REVOKE ALL ON "BuyerReply","ReplySource","ReplyAudit" FROM lumaes_app;
GRANT SELECT,INSERT ON "BuyerReply","ReplySource","ReplyAudit" TO lumaes_app;
GRANT UPDATE (reply,state,orders,requests,decisions,intents,observed,duplicate,conflict) ON "ReplySource" TO lumaes_app;
COMMIT;
