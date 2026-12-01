-- Each block raises an exception on failure. Run after migrations + seed.
\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null

-- helper: expect a statement to fail
CREATE FUNCTION pg_temp.expect_fail(stmt TEXT, label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN RETURN; END;
  RAISE EXCEPTION 'EXPECTED FAILURE DID NOT HAPPEN: %', label;
END $$;

-- 1 seed shape + generated codes
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM products) = 6, 'six seed products';
  ASSERT (SELECT code FROM products WHERE slug='classic-red-roses') = 'RBN-ROS-0001', 'code generated';
END $$;

-- 2 caller-supplied code is ignored
DO $$ DECLARE c TEXT; BEGIN
  INSERT INTO products (code_prefix, code, slug, name_si, name_en, category_id)
  VALUES ('ROS','RBN-ROS-9999','t-roses-2','ටෙස්ට්','T2',(SELECT id FROM categories WHERE slug='roses')) RETURNING code INTO c;
  ASSERT c = 'RBN-ROS-0002', 'code comes from the sequence, not the caller';
END $$;

-- 3 code immutable, product delete blocked
SELECT pg_temp.expect_fail($$UPDATE products SET code='RBN-ROS-7777' WHERE slug='t-roses-2'$$, 'code immutable');
SELECT pg_temp.expect_fail($$UPDATE products SET code_prefix='LIL' WHERE slug='t-roses-2'$$, 'prefix immutable');
SELECT pg_temp.expect_fail($$DELETE FROM products WHERE slug='t-roses-2'$$, 'delete blocked');

-- 4 archived codes are never reissued
DO $$ BEGIN
  UPDATE products SET visibility='archived' WHERE slug='t-roses-2';
  INSERT INTO products (code_prefix, slug, name_si, name_en, category_id) VALUES ('ROS','t-roses-3','ටෙස්ට්','T3',(SELECT id FROM categories WHERE slug='roses'));
  ASSERT (SELECT code FROM products WHERE slug='t-roses-3') = 'RBN-ROS-0003', 'no reuse';
END $$;

-- 5 price integrity: unknown price never 0; PRICE_SET needs a price
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,price_mode,price_lkr) VALUES ('ROS','bad1','x','x',(SELECT id FROM categories LIMIT 1),'ASK_FOR_PRICE',0)$$, 'ask+0');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,price_mode,price_lkr) VALUES ('ROS','bad2','x','x',(SELECT id FROM categories LIMIT 1),'PRICE_SET',NULL)$$, 'set without price');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,price_mode,price_lkr) VALUES ('ROS','bad3','x','x',(SELECT id FROM categories LIMIT 1),'PRICE_SET',-5)$$, 'negative price');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,price_mode,price_lkr) VALUES ('ROS','bad4','x','x',(SELECT id FROM categories LIMIT 1),'PRICE_MAY_CHANGE',1500)$$, 'may-change with price');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,availability) VALUES ('ROS','bad5','x','x',(SELECT id FROM categories LIMIT 1),'ASK_FOR_PRICE')$$, 'price mode in availability field');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id) VALUES ('ROS','Bad Slug','x','x',(SELECT id FROM categories LIMIT 1))$$, 'bad slug');
SELECT pg_temp.expect_fail($$INSERT INTO products (code_prefix,slug,name_si,name_en,category_id,visibility) VALUES ('ROS','bad6','x','x',(SELECT id FROM categories LIMIT 1),'public')$$, 'bad visibility');

-- 6 slug change creates a redirect
DO $$ BEGIN
  UPDATE products SET slug='white-lily-new' WHERE slug='white-lily';
  ASSERT (SELECT count(*) FROM slug_redirects WHERE old_slug='white-lily') = 1, 'redirect created';
  ASSERT (SELECT code FROM products WHERE slug='white-lily-new') = 'RBN-LIL-0001', 'code unchanged';
END $$;

-- 7 category/type cannot be deleted while products use them
SELECT pg_temp.expect_fail($$DELETE FROM categories WHERE slug='roses'$$, 'category restrict');

-- 8 images: one primary, safe keys (since 0007 a picture row must point at an existing image_assets row; keys are 32 hex + .webp)
INSERT INTO image_assets (storage_key, data, byte_size, width, height) SELECT repeat(c, 32) || '.webp', '\x00'::bytea, 1, 1000, 1000 FROM (VALUES ('a'), ('b'), ('c')) v(c);
DO $$ DECLARE pid BIGINT; BEGIN
  SELECT id INTO pid FROM products WHERE slug='classic-red-roses';
  INSERT INTO product_images (product_id, storage_key, alt_si, alt_en, is_primary) VALUES (pid, repeat('a',32) || '.webp','රෝස','Red roses',TRUE);
END $$;
SELECT pg_temp.expect_fail($$INSERT INTO product_images (product_id, storage_key, alt_si, alt_en, is_primary) VALUES ((SELECT id FROM products WHERE slug='classic-red-roses'),repeat('b',32) || '.webp','x','x',TRUE)$$, 'second primary');
SELECT pg_temp.expect_fail($$INSERT INTO product_images (product_id, storage_key, alt_si, alt_en) VALUES ((SELECT id FROM products WHERE slug='classic-red-roses'),'../etc/passwd','x','x')$$, 'path traversal key');
SELECT pg_temp.expect_fail($$INSERT INTO product_images (product_id, storage_key, alt_si, alt_en) VALUES ((SELECT id FROM products WHERE slug='classic-red-roses'),repeat('d',32) || '.webp','x','x')$$, 'picture row without an image_assets row');
SELECT pg_temp.expect_fail($$INSERT INTO product_images (product_id, storage_key, alt_si, alt_en) VALUES ((SELECT id FROM products WHERE slug='classic-red-roses'),repeat('c',32) || '.webp','','x')$$, 'empty alt');

-- 9 public view: published only, drafts/hidden/archived never visible
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public_products WHERE slug IN ('draft-sample','t-roses-2','t-roses-3')) = 0, 'non-published hidden';
  ASSERT (SELECT count(*) FROM public_products) = 5, 'five published';
  UPDATE products SET visibility='hidden' WHERE slug='orchid-stem';
  ASSERT (SELECT count(*) FROM public_products WHERE slug='orchid-stem') = 0, 'hidden removed from public view';
  UPDATE products SET visibility='published' WHERE slug='orchid-stem';
  ASSERT (SELECT json_array_length(images) FROM public_products WHERE slug='classic-red-roses') = 1, 'images aggregated';
  ASSERT (SELECT json_array_length(images) FROM public_products WHERE slug='white-lily-new') = 0, 'no images => []';
END $$;

-- 10 settings: single row, validated
SELECT pg_temp.expect_fail($$INSERT INTO site_settings (id, whatsapp_digits) VALUES (2,'94761005744')$$, 'second settings row');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET whatsapp_digits='0761005744'$$, 'local-format whatsapp');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET facebook_url='javascript:alert(1)'$$, 'unsafe url');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET email='not-an-email'$$, 'bad email');
DO $$ BEGIN ASSERT (SELECT whatsapp_digits FROM public_site_settings) = '94761005744' AND (SELECT hotline FROM public_site_settings) = '0769734153', 'contact settings'; END $$;

-- 11 audit log append-only
DO $$ BEGIN INSERT INTO audit_logs (actor, action, entity, entity_id) VALUES ('owner','product.create','products','1'); END $$;
SELECT pg_temp.expect_fail($$UPDATE audit_logs SET action='x'$$, 'audit update');
SELECT pg_temp.expect_fail($$DELETE FROM audit_logs$$, 'audit delete');
SELECT pg_temp.expect_fail($$TRUNCATE audit_logs$$, 'audit truncate');

-- 12 wrap options never zero-by-default
DO $$ BEGIN ASSERT (SELECT count(*) FROM public_wrap_options) = 5 AND (SELECT count(*) FROM public_wrap_options WHERE price_lkr IS NOT NULL) = 0, 'wrap options priced NULL'; END $$;

-- 13 least-privilege role (only if 0002 applied)
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='rbn_public_reader') THEN
    SET LOCAL ROLE rbn_public_reader;
    PERFORM count(*) FROM public_products;
    BEGIN PERFORM count(*) FROM products; RAISE EXCEPTION 'reader could read base table'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN PERFORM count(*) FROM audit_logs; RAISE EXCEPTION 'reader could read audit'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN INSERT INTO products (code_prefix,slug,name_si,name_en,category_id) VALUES ('ROS','x','x','x',1); RAISE EXCEPTION 'reader could write'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    RESET ROLE;
  END IF;
END $$;

\o
\echo SCHEMA TESTS PASSED
