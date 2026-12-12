CREATE TABLE "LabContactAttempt" ("key" TEXT PRIMARY KEY, "status" TEXT NOT NULL CHECK ("status" IN ('uncertain', 'accepted', 'rejected')));
GRANT SELECT, INSERT, UPDATE ON "LabContactAttempt" TO lumaes_app;
