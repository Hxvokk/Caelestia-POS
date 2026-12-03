-- Apply once to a database where database/schema.sql (without logo_url) has already been executed.
-- Adds an optional public logo URL to each brand. Safe to re-run: no data changes.

BEGIN;

ALTER TABLE public.marcas
    ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500);

COMMIT;
