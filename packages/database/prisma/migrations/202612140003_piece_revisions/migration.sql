BEGIN;
CREATE TABLE "PieceRevision" (
 id uuid PRIMARY KEY, scope text NOT NULL CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 sale uuid NOT NULL REFERENCES "SalesOrder"(id), line uuid NOT NULL REFERENCES "SalesLine"(id),
 revision text NOT NULL, item text NOT NULL, variation text, quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 10000),
 evaluation uuid NOT NULL REFERENCES "CatalogEvaluation"(id), rule uuid NOT NULL REFERENCES "CatalogRule"(id),
 "ruleVersion" integer NOT NULL CHECK("ruleVersion">0), version integer NOT NULL CHECK(version>0),
 previous integer, assigned integer NOT NULL CHECK(assigned BETWEEN 0 AND quantity),
 sealed text NOT NULL CHECK(sealed ~ '^content-v[12][.][A-Za-z0-9+/=]+$'),
 actor uuid NOT NULL REFERENCES "User"(id), created timestamptz(3) NOT NULL,
 UNIQUE(line,version), FOREIGN KEY(line,previous) REFERENCES "PieceRevision"(line,version),
 CHECK((version=1 AND previous IS NULL) OR (previous IS NOT NULL AND previous=version-1))
);
CREATE INDEX piece_sale ON "PieceRevision"(scope,sale);
CREATE TABLE "PieceSource" (
 revision uuid NOT NULL REFERENCES "PieceRevision"(id), notice uuid NOT NULL REFERENCES "ReplySource"(notice),
 PRIMARY KEY(revision,notice)
);
CREATE TABLE "PieceAudit" (
 id uuid PRIMARY KEY, scope text NOT NULL, actor uuid NOT NULL REFERENCES "User"(id),
 event text NOT NULL CHECK(event IN ('pieceList','pieceRead','pieceHistory','pieceSave','piecePreview','replyContent','replyFiles')),
 target uuid NOT NULL, at timestamptz(3) NOT NULL, outcome text NOT NULL CHECK(outcome IN ('OK','UNAVAILABLE','DAMAGED'))
);
REVOKE ALL ON "PieceRevision","PieceSource","PieceAudit" FROM lumaes_app;
GRANT SELECT,INSERT ON "PieceRevision","PieceSource","PieceAudit" TO lumaes_app;
COMMIT;
