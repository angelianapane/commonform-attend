SET search_path TO attend,pg_catalog;
CREATE TABLE leave_allowance(tenant uuid NOT NULL,person uuid NOT NULL,category uuid NOT NULL,year integer NOT NULL CHECK(year BETWEEN 1970 AND 2200),days integer NOT NULL CHECK(days BETWEEN 0 AND 366),PRIMARY KEY(tenant,person,category,year),FOREIGN KEY(tenant,person) REFERENCES member,FOREIGN KEY(tenant,category) REFERENCES leave_category);
ALTER TABLE leave_allowance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_allowance FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON leave_allowance USING(tenant=nullif(current_setting('attend.tenant',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE,DELETE ON leave_allowance TO attend_runtime;
