CREATE TABLE "MarketConnection" (
 id uuid PRIMARY KEY,
 "businessId" uuid NOT NULL REFERENCES "Business"(id),
 "actorId" uuid NOT NULL REFERENCES "User"(id),
 provider text NOT NULL CHECK(provider='mercadolibre'),
 site text NOT NULL CHECK(site='MLM'),
 environment text NOT NULL, kind text NOT NULL,
 application text NOT NULL CHECK(application ~ '^[1-9][0-9]{0,29}$'),
 seller text NOT NULL CHECK(seller ~ '^[1-9][0-9]{0,29}$'),
 status text NOT NULL CHECK(status IN ('CONNECTED','REFRESHING','UNCERTAIN','REAUTHORIZE','DISCONNECTED','REVOKED')),
 permissions text[] NOT NULL, scopes text[] NOT NULL,
 version integer NOT NULL CHECK(version>0), generation uuid NOT NULL,
 kid text, access text, refresh text,
 "authorizedAt" timestamptz(3) NOT NULL, "expiresAt" timestamptz(3) NOT NULL,
 "reviewAt" timestamptz(3) NOT NULL, "renewedAt" timestamptz(3), "endedAt" timestamptz(3),
 attempt uuid, "startedAt" timestamptz(3), error text,
 UNIQUE("businessId",provider,environment,application,site,seller),
 CONSTRAINT market_realm CHECK((kind='contract' AND environment='testing') OR (kind='commercial' AND environment='production')),
 CONSTRAINT market_disabled CHECK(kind='contract'),
 CHECK((status='REFRESHING' AND attempt IS NOT NULL AND "startedAt" IS NOT NULL) OR
       (status<>'REFRESHING' AND attempt IS NULL AND "startedAt" IS NULL)),
 CHECK(CASE WHEN status IN ('DISCONNECTED','REVOKED') THEN access IS NULL AND refresh IS NULL AND kid IS NULL
       ELSE access IS NOT NULL AND refresh IS NOT NULL AND kid IS NOT NULL AND access LIKE 'm1.%' AND refresh LIKE 'm1.%' END)
);
CREATE INDEX "MarketConnection_status_reviewAt_idx" ON "MarketConnection"(status,"reviewAt");
CREATE TABLE "MarketAudit" (
 id uuid PRIMARY KEY, "connectionId" uuid NOT NULL REFERENCES "MarketConnection"(id),
 "actorId" uuid NOT NULL, version integer NOT NULL, event text NOT NULL, attempt uuid,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
GRANT SELECT, INSERT ON "MarketConnection","MarketAudit" TO lumaes_app;
GRANT UPDATE ("actorId",status,permissions,scopes,version,generation,kid,access,refresh,"authorizedAt","expiresAt","reviewAt","renewedAt","endedAt",attempt,"startedAt",error) ON "MarketConnection" TO lumaes_app;
