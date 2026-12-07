SET search_path TO attend,pg_catalog;
ALTER TABLE attendance ADD COLUMN zone text;
UPDATE attendance a SET zone=o.zone FROM organisation o WHERE o.tenant=a.tenant;
ALTER TABLE attendance ALTER COLUMN zone SET NOT NULL;
ALTER TABLE attendance ALTER COLUMN zone SET DEFAULT 'UTC';
ALTER TABLE audit ADD COLUMN changes jsonb;
