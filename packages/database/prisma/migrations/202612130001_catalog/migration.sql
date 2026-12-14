BEGIN;
CREATE TABLE "CatalogProduct" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "businessId" uuid NOT NULL,
 "provider" text NOT NULL,
 "application" text NOT NULL,
 "seller" text NOT NULL,
 "site" text NOT NULL,
 "environment" text NOT NULL,
 "kind" text NOT NULL,
 "connectionId" uuid NOT NULL,
 "generation" uuid NOT NULL,
 "item" text NOT NULL,
 "variation" text NOT NULL,
 "sku" text,
 "name" text NOT NULL,
 "version" int NOT NULL,
 "actor" uuid NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "updated" timestamptz(3) NOT NULL,
 UNIQUE("scope","item","variation"),
 UNIQUE("scope","id"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 FOREIGN KEY(actor) REFERENCES "User"(id),
 CHECK(environment='testing' AND kind='contract' AND site='MLM' AND provider='mercadolibre' AND version=1),
 CHECK(item ~ '^MLM[0-9]{1,30}$' AND variation ~ '^[0-9]{0,30}$'),
 FOREIGN KEY ("connectionId") REFERENCES "MarketConnection"(id)
);
REVOKE ALL ON "CatalogProduct" FROM lumaes_app;
GRANT SELECT, INSERT ON "CatalogProduct" TO lumaes_app;
CREATE TABLE "CatalogRule" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "product" uuid NOT NULL,
 "slot" int NOT NULL,
 "version" int NOT NULL,
 "kind" text NOT NULL,
 "active" boolean NOT NULL,
 "fallback" boolean NOT NULL,
 "unknownVariants" boolean NOT NULL,
 "design" text,
 "instructions" text,
 "additional" boolean NOT NULL,
 "template" text,
 "actor" uuid NOT NULL,
 "reason" text NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "effective" timestamptz(3) NOT NULL,
 "request" uuid NOT NULL,
 UNIQUE("scope","product","slot","version"),
 UNIQUE("scope","request"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 FOREIGN KEY(actor) REFERENCES "User"(id),
 FOREIGN KEY(scope,product) REFERENCES "CatalogProduct"(scope,id),
 CHECK(slot IN (1,2) AND version>0 AND kind IN ('standard','engraving')),
 CHECK(NOT "unknownVariants" OR fallback),
 CHECK(length(reason) BETWEEN 1 AND 120),
 CHECK((kind='standard' AND design IS NULL AND NOT additional AND instructions IS NULL AND template IS NULL)
 OR (kind='engraving' AND design IS NOT NULL AND design IN ('name','text','logo','design')))
);
REVOKE ALL ON "CatalogRule" FROM lumaes_app;
GRANT SELECT, INSERT ON "CatalogRule" TO lumaes_app;
CREATE TABLE "CatalogEvaluation" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "actor" uuid NOT NULL,
 "request" uuid NOT NULL,
 "created" timestamptz(3) NOT NULL,
 "orders" text[] NOT NULL,
 "result" jsonb NOT NULL,
 UNIQUE("scope","request"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 FOREIGN KEY(actor) REFERENCES "User"(id),
 CHECK(cardinality(orders) BETWEEN 1 AND 50 AND result->>'automationAllowed'='false')
);
REVOKE ALL ON "CatalogEvaluation" FROM lumaes_app;
GRANT SELECT, INSERT ON "CatalogEvaluation" TO lumaes_app;
COMMIT;
