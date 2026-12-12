CREATE TABLE "FixtureInbox" (
 id uuid PRIMARY KEY, provider text NOT NULL CHECK(provider='marketplace-fixture'),
 environment text NOT NULL CHECK(environment='testing'), synthetic boolean NOT NULL CHECK(synthetic),
 application integer NOT NULL CHECK(application=7007), seller integer NOT NULL CHECK(seller=101),
 event text NOT NULL, topic text NOT NULL CHECK(topic IN ('orders_v2','messages','shipments','payments')),
 resource text NOT NULL, action text NOT NULL,
 sent timestamptz(3) NOT NULL, reported timestamptz(3) NOT NULL, delivery integer NOT NULL,
 received timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 duplicates integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'PENDING'
 CHECK(status IN ('PENDING','LEASED','QUEUED','DONE','FAILED')),
 attempts integer NOT NULL DEFAULT 0, failures integer NOT NULL DEFAULT 0,
 due timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, owner uuid,
 error text, finished timestamptz(3),
 UNIQUE(provider,environment,application,seller,topic,event,resource,action)
);
CREATE INDEX "FixtureInbox_status_due_idx" ON "FixtureInbox"(status,due);
CREATE TABLE "FixtureEffect" (
 id uuid PRIMARY KEY REFERENCES "FixtureInbox"(id),
 applied timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
GRANT SELECT, INSERT, UPDATE ON "FixtureInbox" TO lumaes_app;
GRANT SELECT, INSERT ON "FixtureEffect" TO lumaes_app;
