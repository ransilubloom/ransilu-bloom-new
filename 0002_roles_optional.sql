-- OPTIONAL: least-privilege reader for the public website. Some managed hosts restrict CREATE ROLE
-- (Blueprint finding F-14) — if this fails on your provider, use the provider's role UI and grant the same SELECTs.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'rbn_public_reader') THEN CREATE ROLE rbn_public_reader NOLOGIN; END IF;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM rbn_public_reader;
GRANT SELECT ON public_products, public_wrap_options, public_site_settings TO rbn_public_reader;
