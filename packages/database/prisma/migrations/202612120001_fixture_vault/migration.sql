CREATE TABLE "FixtureConnection" (
 id UUID PRIMARY KEY,
 "businessId" UUID NOT NULL REFERENCES "Business"(id),
 "actorId" UUID NOT NULL REFERENCES "User"(id),
 provider TEXT NOT NULL CHECK(provider='oauthfake'),
 environment TEXT NOT NULL CHECK(environment='testing'),
 application TEXT NOT NULL CHECK(application='fixture-f05'),
 seller INTEGER NOT NULL CHECK(seller=101),
 kind TEXT NOT NULL CHECK(kind='fixture'),
 status TEXT NOT NULL CHECK(status IN ('CONNECTED','REFRESHING','REFRESH_UNCERTAIN','REAUTHORIZATION_REQUIRED','REVOKED','DISCONNECTED','ERROR','DISABLED')),
 version INTEGER NOT NULL CHECK(version>0),
 generation UUID NOT NULL,
 access TEXT, refresh TEXT, kid TEXT,
 "tokenType" TEXT NOT NULL CHECK("tokenType"='bearer'),
 scope TEXT NOT NULL CHECK(scope='read'),
 "authorizedAt" TIMESTAMPTZ(3) NOT NULL,
 "expiresAt" TIMESTAMPTZ(3) NOT NULL,
 "reviewAt" TIMESTAMPTZ(3) NOT NULL,
 "renewedAt" TIMESTAMPTZ(3),
 "endedAt" TIMESTAMPTZ(3),
 attempt UUID, "startedAt" TIMESTAMPTZ(3), error TEXT,
 UNIQUE ("businessId",environment,provider,application,seller),
 CHECK ((status='REFRESHING')=(attempt IS NOT NULL AND "startedAt" IS NOT NULL)),
 CHECK (CASE WHEN status IN ('DISCONNECTED','REVOKED') THEN access IS NULL AND refresh IS NULL AND kid IS NULL
 ELSE access IS NOT NULL AND refresh IS NOT NULL AND kid IS NOT NULL AND access LIKE 'v1.%' AND refresh LIKE 'v1.%' END)
);
CREATE INDEX "FixtureConnection_status_reviewAt_idx" ON "FixtureConnection"(status,"reviewAt");
CREATE TABLE "FixtureAudit" (
 id UUID PRIMARY KEY, "connectionId" UUID, "actorId" UUID, event TEXT NOT NULL,
 version INTEGER, attempt UUID, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
GRANT SELECT, INSERT, UPDATE ON "FixtureConnection" TO lumaes_app;
GRANT SELECT, INSERT ON "FixtureAudit" TO lumaes_app;
