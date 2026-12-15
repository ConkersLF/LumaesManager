BEGIN;
CREATE TABLE "PieceRequirement" (
 id uuid PRIMARY KEY, scope text NOT NULL CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 rule uuid NOT NULL REFERENCES "CatalogRule"(id), version integer NOT NULL CHECK(version>0),
 alternatives jsonb NOT NULL CHECK(jsonb_typeof(alternatives)='array' AND jsonb_array_length(alternatives) BETWEEN 1 AND 4),
 exclusions jsonb NOT NULL CHECK(jsonb_typeof(exclusions)='array' AND jsonb_array_length(exclusions)<=12),
 actor uuid NOT NULL REFERENCES "User"(id), created timestamptz(3) NOT NULL,
 UNIQUE(scope,rule,version)
);
CREATE TABLE "PieceAssessment" (
 id uuid PRIMARY KEY, scope text NOT NULL CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 sale uuid NOT NULL REFERENCES "SalesOrder"(id), fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 actor uuid NOT NULL REFERENCES "User"(id), created timestamptz(3) NOT NULL,
 UNIQUE(scope,sale,fingerprint)
);
CREATE INDEX assessment_history ON "PieceAssessment"(scope,sale,created DESC);
REVOKE ALL ON "PieceRequirement","PieceAssessment" FROM lumaes_app;
GRANT SELECT,INSERT ON "PieceRequirement","PieceAssessment" TO lumaes_app;
COMMIT;
