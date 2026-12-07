SET search_path TO attend,pg_catalog;
ALTER TABLE organisation ADD COLUMN geo boolean NOT NULL DEFAULT false, ADD COLUMN photo boolean NOT NULL DEFAULT false, ADD COLUMN justification text NOT NULL DEFAULT '', ADD COLUMN accuracy integer NOT NULL DEFAULT 100 CHECK(accuracy BETWEEN 5 AND 2000), ADD COLUMN evidence_days integer NOT NULL DEFAULT 7 CHECK(evidence_days BETWEEN 1 AND 90), ADD COLUMN attendance_days integer NOT NULL DEFAULT 730 CHECK(attendance_days BETWEEN 30 AND 3650), ADD COLUMN weekdays integer[] NOT NULL DEFAULT '{1,2,3,4,5}';
ALTER TABLE office ADD COLUMN latitude double precision CHECK(latitude BETWEEN -90 AND 90), ADD COLUMN longitude double precision CHECK(longitude BETWEEN -180 AND 180), ADD COLUMN radius integer CHECK(radius BETWEEN 10 AND 5000);
ALTER TABLE member ADD COLUMN exempt boolean NOT NULL DEFAULT false;
CREATE TABLE shift(tenant uuid REFERENCES organisation,id uuid NOT NULL,name text NOT NULL,starts time NOT NULL,ends time NOT NULL,CHECK(starts<>ends),PRIMARY KEY(tenant,id));
ALTER TABLE member ADD COLUMN shift_id uuid, ADD FOREIGN KEY(tenant,shift_id) REFERENCES shift;
CREATE TABLE holiday(tenant uuid REFERENCES organisation,day date NOT NULL,name text NOT NULL,PRIMARY KEY(tenant,day));
CREATE TABLE verification(tenant uuid NOT NULL,id uuid NOT NULL,entry uuid NOT NULL,direction text NOT NULL CHECK(direction IN ('in','out')),state text NOT NULL CHECK(state IN ('verified','manual','accepted','flagged')),photo bytea,expires timestamptz NOT NULL,PRIMARY KEY(tenant,id),UNIQUE(tenant,entry,direction),FOREIGN KEY(tenant,entry) REFERENCES attendance ON DELETE CASCADE);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['shift','holiday','verification'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_scope ON %I USING(tenant=nullif(current_setting(''attend.tenant'',true),'''')::uuid)',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON shift,holiday TO attend_runtime;
GRANT SELECT,INSERT,UPDATE ON verification TO attend_runtime;
GRANT UPDATE ON office TO attend_runtime;
ALTER TABLE request DROP CONSTRAINT request_tenant_entry_fkey, ADD FOREIGN KEY(tenant,entry) REFERENCES attendance ON DELETE CASCADE;
