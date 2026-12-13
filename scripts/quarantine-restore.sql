-- Run only in a new isolated restoration, before granting any process access.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
 IF current_database() <> 'lumaes_test' OR current_setting('lumaes.restore',true) IS DISTINCT FROM 'isolated' THEN
   RAISE EXCEPTION 'restore required';
 END IF;
END $$;
UPDATE "AdminSession" SET "revokedAt"=now() WHERE "revokedAt" IS NULL;
UPDATE "MarketConnection" SET status='DISCONNECTED',access=NULL,refresh=NULL,kid=NULL,attempt=NULL,
 "startedAt"=NULL,"endedAt"=now(),generation=gen_random_uuid(),version=version+1,error='restored';
UPDATE "FixtureConnection" SET status='DISCONNECTED',access=NULL,refresh=NULL,kid=NULL,attempt=NULL,
 "startedAt"=NULL,"endedAt"=now(),generation=gen_random_uuid(),version=version+1,error='restored';
UPDATE "SalesNotice" SET status='REVIEW',owner=NULL,error='restored',"finished"=now()
 WHERE status IN ('LEASED','PENDING');
COMMIT;
