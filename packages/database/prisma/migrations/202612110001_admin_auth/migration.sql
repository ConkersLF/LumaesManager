-- Legacy users remain unable to authenticate until explicitly provisioned.
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
CREATE TABLE "AdminSession" (
  digest CHAR(64) PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  scope TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "idleUntil" TIMESTAMPTZ(3) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "revokedAt" TIMESTAMPTZ(3)
);
CREATE INDEX "AdminSession_userId_revokedAt_idx" ON "AdminSession" ("userId", "revokedAt");
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession" ("expiresAt");
GRANT SELECT, INSERT, UPDATE ON "AdminSession" TO lumaes_app;

CREATE FUNCTION invalidate_admin_sessions() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "AdminSession" SET "revokedAt" = CURRENT_TIMESTAMP
    WHERE "userId" = OLD.id AND "revokedAt" IS NULL;
  RETURN NEW;
END;
$$;
CREATE TRIGGER invalidate_admin_sessions AFTER UPDATE OF active, "passwordHash", "businessId", login ON "User"
FOR EACH ROW EXECUTE FUNCTION invalidate_admin_sessions();
