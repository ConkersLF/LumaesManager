BEGIN;
ALTER TABLE "DecisionTemplate" ADD COLUMN series uuid, ADD COLUMN reason text,
 ADD COLUMN action text CHECK(action IN ('create','revise','activate','deactivate'));
CREATE INDEX template_series ON "DecisionTemplate"(scope,series,version DESC);
CREATE INDEX intent_timeline ON "SendIntent"(scope,created DESC,id DESC);
CREATE INDEX evaluation_orders ON "CatalogEvaluation" USING gin(orders);
COMMIT;
