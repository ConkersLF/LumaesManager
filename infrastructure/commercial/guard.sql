-- Additive commercial guard v2. Only the bootstrap job may install it.
CREATE ROLE commercial_ddl NOLOGIN NOCREATEDB NOCREATEROLE;
CREATE TABLE permissions (
  ticket text PRIMARY KEY,
  session_hash text NOT NULL,
  generation int NOT NULL,
  expires timestamptz NOT NULL,
  consumed timestamptz NOT NULL DEFAULT now(),
  state text UNIQUE NOT NULL REFERENCES flows(state)
);
GRANT INSERT,SELECT ON permissions TO oauth;
GRANT SELECT ON permissions TO archive;
ALTER TABLE installation OWNER TO commercial_ddl;
ALTER TABLE notices OWNER TO commercial_ddl;
ALTER TABLE permissions OWNER TO commercial_ddl;
ALTER TABLE flows OWNER TO commercial_ddl;
ALTER TABLE journal OWNER TO commercial_ddl;
ALTER TABLE panel_sessions OWNER TO commercial_ddl;
ALTER TABLE api_audit OWNER TO commercial_ddl;
ALTER SEQUENCE api_audit_id_seq OWNER TO commercial_ddl;
GRANT USAGE,CREATE ON SCHEMA public TO commercial_ddl;
ALTER FUNCTION preserve(int,text,text,text,text,text,text,text,int,text) OWNER TO commercial_ddl;
ALTER FUNCTION record_change() OWNER TO commercial_ddl;
REVOKE ALL ON DATABASE postgres FROM PUBLIC;
REVOKE ALL ON DATABASE template1 FROM PUBLIC;