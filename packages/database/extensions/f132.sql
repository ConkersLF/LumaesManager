ALTER TABLE "OperationalGrant" DROP CONSTRAINT "OperationalGrant_capability_check",
 ADD CONSTRAINT operational_sales_kind CHECK(capability IN ('SALES_COUNT','SALES_PIPELINE'));
CREATE TABLE "SalesPermission" (
 grant_id uuid PRIMARY KEY REFERENCES "OperationalGrant"(id),
 capabilities text[] NOT NULL CHECK(cardinality(capabilities) BETWEEN 1 AND 7 AND
 array_ndims(capabilities)=1 AND array_position(capabilities,NULL) IS NULL AND
 capabilities <@ ARRAY['RECEIPT','SALES_DISPATCH','SALES_CONSUME','SALES_READ','SALES_SYNC','SALES_RECONCILE','SALES_RECOVER'])
);
CREATE TABLE "SalesReceipt" (
 request uuid PRIMARY KEY,
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
 grant_id uuid NOT NULL REFERENCES "OperationalGrant"(id),
 version integer NOT NULL CHECK(version>0),
 instance uuid NOT NULL,
 phase text NOT NULL CHECK(phase IN ('RECEIPT','SALES_DISPATCH','SALES_CONSUME','SALES_SYNC','SALES_RECONCILE','SALES_RECOVER')),
 notice uuid REFERENCES "SalesNotice"(id),
 reservation uuid REFERENCES "OperationalReservation"(job),
 recorded timestamptz NOT NULL DEFAULT clock_timestamp(),
 result text NOT NULL CHECK(result IN ('PERSISTED','RESERVED','CONFIRMED','REVIEW','PAGE','RECOVERED')),
 CHECK(phase<>'SALES_CONSUME' OR (notice IS NOT NULL AND reservation IS NOT NULL))
);
CREATE UNIQUE INDEX sales_confirm_once ON "SalesReceipt"(notice) WHERE phase='SALES_CONSUME';
CREATE INDEX sales_receipt_scope ON "SalesReceipt"(grant_id,recorded);
CREATE TABLE "OperationalExtension" (
 version integer PRIMARY KEY CHECK(version IN (131,132)),
 checksum text NOT NULL CHECK(length(checksum)=64),
 installed timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON "SalesPermission","SalesReceipt","OperationalExtension" FROM PUBLIC,lumaes_app;
GRANT SELECT,INSERT ON "SalesPermission","SalesReceipt" TO lumaes_app;
GRANT SELECT ON "OperationalExtension" TO lumaes_app;
