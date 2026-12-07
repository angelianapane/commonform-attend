CREATE SCHEMA attend;
CREATE ROLE attend_runtime NOLOGIN NOBYPASSRLS;
REVOKE ALL ON SCHEMA attend FROM PUBLIC;
GRANT USAGE ON SCHEMA attend TO attend_runtime;
SET search_path TO attend, pg_catalog;

-- Opaque account identifiers are independent of the workforce directory.
CREATE TABLE identity (id uuid PRIMARY KEY, email text UNIQUE NOT NULL, password text, invite_digest text UNIQUE, invite_until timestamptz);
CREATE TABLE session (digest text PRIMARY KEY, subject uuid NOT NULL REFERENCES identity ON DELETE CASCADE, tenant uuid NOT NULL, expires timestamptz NOT NULL);
CREATE INDEX session_expiry ON session(expires);
CREATE TABLE throttle (key text PRIMARY KEY, hits integer NOT NULL, until_ts timestamptz NOT NULL);
CREATE INDEX throttle_expiry ON throttle(until_ts);

CREATE TABLE organisation (tenant uuid PRIMARY KEY, name text NOT NULL, zone text NOT NULL, locale text NOT NULL CHECK(locale IN ('en','id')), start_time time NOT NULL DEFAULT '09:00', end_time time NOT NULL DEFAULT '17:00', grace integer NOT NULL DEFAULT 5 CHECK(grace BETWEEN 0 AND 120), break_minutes integer NOT NULL DEFAULT 0 CHECK(break_minutes BETWEEN 0 AND 240), flexible boolean NOT NULL DEFAULT false);
CREATE TABLE department (tenant uuid REFERENCES organisation, id uuid NOT NULL, name text NOT NULL, PRIMARY KEY(tenant,id), UNIQUE(tenant,name));
CREATE TABLE office (tenant uuid REFERENCES organisation, id uuid NOT NULL, name text NOT NULL, PRIMARY KEY(tenant,id), UNIQUE(tenant,name));
CREATE TABLE member (tenant uuid REFERENCES organisation, id uuid REFERENCES identity, name text NOT NULL, role text NOT NULL CHECK(role IN ('owner','admin','hr','supervisor','employee','auditor')), department uuid, active boolean NOT NULL DEFAULT true, PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,department) REFERENCES department);
CREATE TABLE attendance (tenant uuid NOT NULL, id uuid NOT NULL, person uuid NOT NULL, work_date date NOT NULL, entered timestamptz NOT NULL, departed timestamptz, start_mode text NOT NULL CHECK(start_mode IN ('office','remote','field')), end_mode text CHECK(end_mode IN ('office','remote','field')), start_office uuid, end_office uuid, planned_start timestamptz, planned_end timestamptz, grace integer NOT NULL, break_minutes integer NOT NULL, PRIMARY KEY(tenant,id), UNIQUE(tenant,person,work_date), FOREIGN KEY(tenant,person) REFERENCES member, FOREIGN KEY(tenant,start_office) REFERENCES office, FOREIGN KEY(tenant,end_office) REFERENCES office, CHECK(departed >= entered));
CREATE UNIQUE INDEX one_open_shift ON attendance(tenant,person) WHERE departed IS NULL;
CREATE INDEX attendance_period ON attendance(tenant,work_date);
CREATE TABLE audit (tenant uuid NOT NULL REFERENCES organisation, id bigint GENERATED ALWAYS AS IDENTITY, actor uuid NOT NULL, action text NOT NULL, target uuid, at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(tenant,id));
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['organisation','department','office','member','attendance','audit'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant = nullif(current_setting(''attend.tenant'',true),'''')::uuid) WITH CHECK (tenant = nullif(current_setting(''attend.tenant'',true),'''')::uuid)',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT,UPDATE ON identity,throttle,organisation,member,attendance TO attend_runtime;
GRANT DELETE ON throttle TO attend_runtime;
GRANT SELECT,INSERT,DELETE ON session TO attend_runtime;
GRANT SELECT,INSERT ON department,office,audit TO attend_runtime;
