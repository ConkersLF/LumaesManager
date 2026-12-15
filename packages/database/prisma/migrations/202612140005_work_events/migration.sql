BEGIN;
CREATE TABLE "WorkEvent" (
 id uuid PRIMARY KEY, scope text NOT NULL CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 sale uuid NOT NULL REFERENCES "SalesOrder"(id), version integer NOT NULL CHECK(version>0),
 request uuid NOT NULL, digest text NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 assessment uuid REFERENCES "PieceAssessment"(id), actor uuid NOT NULL REFERENCES "User"(id),
 created timestamptz(3) NOT NULL, action text NOT NULL, reason text NOT NULL,
 details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 UNIQUE(scope,sale,version), UNIQUE(scope,request),
 CHECK(action IN ('REVIEW','APPROVE','REJECT','CORRECT','RELEASE','SUSPEND','PREPARE','START','ENGRAVE','INCIDENT','REPLACE','VERIFY','FAIL','FINISH')),
 CHECK(action NOT IN ('APPROVE','RELEASE','PREPARE','START','ENGRAVE','VERIFY','FINISH','REPLACE') OR assessment IS NOT NULL),
 CHECK(reason ~ '^[A-Z_]{2,32}$')
);
REVOKE ALL ON "WorkEvent" FROM lumaes_app;
GRANT SELECT,INSERT ON "WorkEvent" TO lumaes_app;
COMMIT;
