\set ON_ERROR_STOP on
\getenv migrate_password MIGRATION_PASSWORD
\getenv app_password APP_DB_PASSWORD
CREATE ROLE lumaes_migrate LOGIN PASSWORD :'migrate_password';
CREATE ROLE lumaes_app LOGIN PASSWORD :'app_password';
REVOKE ALL ON DATABASE lumaes FROM PUBLIC;
GRANT CONNECT ON DATABASE lumaes TO lumaes_migrate, lumaes_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO lumaes_migrate;
GRANT USAGE ON SCHEMA public TO lumaes_app;
