\set ON_ERROR_STOP on
\o /dev/null
CREATE FUNCTION pg_temp.expect_fail(stmt TEXT, label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN RETURN; END; RAISE EXCEPTION 'EXPECTED FAILURE DID NOT HAPPEN: %', label; END $$;
DO $$ BEGIN
  INSERT INTO products (code_prefix, slug, name_si, name_en, category_id) VALUES ('ROS','slug-a','x','A',(SELECT id FROM categories LIMIT 1));
  UPDATE products SET slug = 'slug-b' WHERE slug = 'slug-a';
  ASSERT (SELECT count(*) FROM slug_redirects WHERE old_slug = 'slug-a') = 1, 'redirect exists';
END $$;
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix, slug, name_si, name_en, category_id) VALUES ('ROS','slug-a','x','Other',(SELECT id FROM categories LIMIT 1))$$, 'other product takes redirected slug');
DO $$ BEGIN
  UPDATE products SET slug = 'slug-a' WHERE slug = 'slug-b';   -- same product goes back
  ASSERT (SELECT count(*) FROM slug_redirects WHERE old_slug = 'slug-a') = 0, 'own old slug released';
  ASSERT (SELECT count(*) FROM slug_redirects WHERE old_slug = 'slug-b') = 1, 'new redirect created';
END $$;
\o
\echo SLUG TESTS PASSED
