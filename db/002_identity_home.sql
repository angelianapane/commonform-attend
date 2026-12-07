ALTER TABLE attend.identity ADD COLUMN home uuid NOT NULL REFERENCES attend.organisation(tenant);
