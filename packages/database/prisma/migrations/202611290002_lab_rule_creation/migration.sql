CREATE TABLE "LabGuide" ("id" TEXT PRIMARY KEY, "png" BYTEA NOT NULL);
CREATE TABLE "LabListingRule" ("id" TEXT PRIMARY KEY, "rule" JSONB NOT NULL);
GRANT SELECT, INSERT ON "LabGuide", "LabListingRule" TO lumaes_app;
