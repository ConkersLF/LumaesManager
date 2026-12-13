CREATE TABLE "SalesNotice" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "connectionId" uuid NOT NULL,
 "generation" uuid NOT NULL,
 "businessId" uuid NOT NULL,
 "application" text NOT NULL,
 "seller" text NOT NULL,
 "site" text NOT NULL,
 "environment" text NOT NULL,
 "topic" text NOT NULL,
 "event" text,
 "resource" text NOT NULL,
 "reported" timestamptz(3),
 "received" timestamptz(3) NOT NULL,
 "duplicates" integer NOT NULL,
 "collision" boolean NOT NULL,
 "status" text NOT NULL,
 "owner" uuid,
 "attempts" integer NOT NULL,
 "due" timestamptz(3) NOT NULL,
 "error" text,
 "finished" timestamptz(3),
 UNIQUE("scope","topic","event"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 FOREIGN KEY ("connectionId") REFERENCES "MarketConnection"(id),
 CHECK(environment='testing' AND site='MLM' AND status IN ('PENDING','LEASED','DONE','FAILED','STALE','REVIEW'))
);
GRANT SELECT, INSERT, UPDATE ("reported","received","duplicates","collision","status","owner","attempts","due","error","finished") ON "SalesNotice" TO lumaes_app;
CREATE TABLE "SalesOrder" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "external" text NOT NULL,
 "updated" timestamptz(3),
 "observed" timestamptz(3) NOT NULL,
 "synced" timestamptz(3) NOT NULL,
 "status" text NOT NULL,
 "currency" text,
 "total" numeric(60,20),
 "paid" numeric(60,20),
 "pack" text,
 "shipment" text,
 "cancellation" jsonb NOT NULL,
 "payments" jsonb NOT NULL,
 "quality" text NOT NULL,
 "reasons" text[] NOT NULL,
 "reconcile" boolean NOT NULL,
 "revision" text NOT NULL,
 "automationAllowed" boolean NOT NULL,
 UNIQUE("scope","external"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 CHECK(NOT "automationAllowed")
);
GRANT SELECT, INSERT, UPDATE ("updated","observed","synced","status","currency","total","paid","pack","shipment","cancellation","payments","quality","reasons","reconcile","revision","automationAllowed") ON "SalesOrder" TO lumaes_app;
CREATE TABLE "SalesLine" (
 "id" uuid PRIMARY KEY,
 "orderId" uuid NOT NULL,
 "identity" text NOT NULL,
 "item" text NOT NULL,
 "variation" text,
 "sku" text,
 "quantity" numeric(30,0) NOT NULL,
 "price" numeric(60,20),
 "currency" text,
 "classification" text NOT NULL,
 "rule" text,
 "quality" text NOT NULL,
 "active" boolean NOT NULL,
 UNIQUE("orderId","identity"),
 FOREIGN KEY ("orderId") REFERENCES "SalesOrder"(id),
 CHECK(quantity>0)
);
GRANT SELECT, INSERT, UPDATE ("item","variation","sku","quantity","price","currency","classification","rule","quality","active") ON "SalesLine" TO lumaes_app;
CREATE TABLE "SalesEffect" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "resource" text NOT NULL,
 "purpose" text NOT NULL,
 "revision" text NOT NULL,
 "created" timestamptz(3) NOT NULL,
 UNIQUE("scope","resource","purpose","revision"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$')
);
GRANT SELECT, INSERT ON "SalesEffect" TO lumaes_app;
CREATE TABLE "SalesCursor" (
 "id" uuid PRIMARY KEY,
 "scope" text NOT NULL,
 "mode" text NOT NULL,
 "topic" text NOT NULL,
 "start" timestamptz(3) NOT NULL,
 "end" timestamptz(3) NOT NULL,
 "offset" integer NOT NULL,
 "lastPage" integer NOT NULL,
 "total" integer,
 "signatures" text[] NOT NULL,
 "gap" boolean NOT NULL,
 "error" text,
 "updated" timestamptz(3) NOT NULL,
 "complete" boolean NOT NULL,
 "version" integer NOT NULL,
 UNIQUE("scope","mode","topic"),
 CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$')
);
GRANT SELECT, INSERT, UPDATE ("start","end","offset","lastPage","total","signatures","gap","error","updated","complete","version") ON "SalesCursor" TO lumaes_app;
CREATE INDEX "SalesNotice_scope_status_due_idx" ON "SalesNotice"(scope,status,due);
CREATE TABLE "SalesShipment" (
 id uuid PRIMARY KEY, scope text NOT NULL CHECK(scope ~ '^contract:testing:[a-f0-9]{64}$'),
 external text NOT NULL, updated timestamptz(3), observed timestamptz(3) NOT NULL,
 revision text NOT NULL, status text NOT NULL, substatus text, mode text, "logisticType" text,
 reconcile boolean NOT NULL, UNIQUE(scope,external)
);
GRANT SELECT, INSERT, UPDATE(updated,observed,revision,status,substatus,mode,"logisticType",reconcile)
 ON "SalesShipment" TO lumaes_app;
