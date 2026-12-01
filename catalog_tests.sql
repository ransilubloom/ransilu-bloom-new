-- Migration 0005: catalogue structure. Run after migrations + seed (needs the seed's 'roses'/'bouquets' categories).
\set ON_ERROR_STOP on
\o /dev/null
CREATE FUNCTION pg_temp.expect_fail(stmt TEXT, label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN RETURN; END; RAISE EXCEPTION 'EXPECTED FAILURE DID NOT HAPPEN: %', label; END $$;

-- reference data approved by the owner
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM categories WHERE slug IN ('flower-bouquets','flower-arrangements','single-flowers-bunches','wedding-event-flowers','sympathy-condolence','gift-sets-hampers','garlands-traditional','seasonal-special','custom-orders')) = 9, 'nine main categories';
  ASSERT (SELECT count(*) FROM categories WHERE slug ~ 'plant') = 0, 'no Flower Plants category';
  ASSERT (SELECT count(*) FROM occasions) = 12, 'twelve occasions';
  ASSERT (SELECT count(*) FROM flower_types) = 8, 'eight flower types';
  ASSERT (SELECT count(*) FROM colors) = 8, 'eight colours';
  ASSERT (SELECT count(*) FROM products WHERE category_id IN (SELECT id FROM categories WHERE slug IN ('flower-bouquets','custom-orders'))) = 0, 'the migration creates no products';
END $$;

-- one product record, many places
DO $$ DECLARE pid BIGINT; BEGIN
  INSERT INTO products (code_prefix, slug, name_si, name_en, category_id) VALUES ('BOU','cat-multi','ටෙස්ට්','Multi',(SELECT id FROM categories WHERE slug='flower-bouquets')) RETURNING id INTO pid;
  INSERT INTO product_categories (product_id, category_id) SELECT pid, id FROM categories WHERE slug IN ('flower-arrangements','seasonal-special');
  INSERT INTO product_occasions (product_id, occasion_id) SELECT pid, id FROM occasions WHERE slug IN ('birthday','anniversary','love-romance');
  INSERT INTO product_flower_types (product_id, flower_type_id) SELECT pid, id FROM flower_types WHERE slug IN ('roses','mixed-flowers');
  INSERT INTO product_colors (product_id, color_id) SELECT pid, id FROM colors WHERE slug IN ('red','pink');
  ASSERT (SELECT count(*) FROM products WHERE slug = 'cat-multi') = 1, 'still one record';
  ASSERT (SELECT count(*) FROM product_occasions WHERE product_id = pid) = 3 AND (SELECT count(*) FROM product_colors WHERE product_id = pid) = 2, 'tags stored';
  BEGIN INSERT INTO product_colors (product_id, color_id) SELECT pid, id FROM colors WHERE slug = 'red'; RAISE EXCEPTION 'duplicate tag allowed'; EXCEPTION WHEN unique_violation THEN NULL; END;
  PERFORM pg_temp.expect_fail(format('INSERT INTO product_categories (product_id, category_id) SELECT %s, id FROM categories WHERE slug = %L', pid, 'flower-bouquets'), 'extra category equal to the main category');
  PERFORM pg_temp.expect_fail(format('UPDATE product_categories SET category_id = (SELECT id FROM categories WHERE slug = %L) WHERE product_id = %s', 'flower-bouquets', pid), 'update an extra category into the main one');
  -- sizes: own price/availability, up to 3, unknown price is NULL never 0
  INSERT INTO product_sizes (product_id, size, price_mode, price_lkr) VALUES (pid, 'small', 'PRICE_SET', 3500), (pid, 'medium', 'ASK_FOR_PRICE', NULL), (pid, 'large', 'PRICE_SET', 9500);
  ASSERT (SELECT count(*) FROM product_sizes WHERE product_id = pid) = 3, 'three sizes';
  PERFORM pg_temp.expect_fail(format('INSERT INTO product_sizes (product_id, size) VALUES (%s, %L)', pid, 'small'), 'same size twice');
  PERFORM pg_temp.expect_fail(format('INSERT INTO product_sizes (product_id, size) VALUES (%s, %L)', pid, 'premium'), 'only small/medium/large');
  PERFORM pg_temp.expect_fail(format('UPDATE product_sizes SET price_lkr = 0 WHERE product_id = %s AND size = %L', pid, 'small'), 'price 0');
  PERFORM pg_temp.expect_fail(format('UPDATE product_sizes SET price_lkr = NULL WHERE product_id = %s AND size = %L', pid, 'small'), 'PRICE_SET needs a price');
  PERFORM pg_temp.expect_fail(format('UPDATE product_sizes SET price_lkr = 100 WHERE product_id = %s AND size = %L', pid, 'medium'), 'ASK_FOR_PRICE cannot hold a price');
  PERFORM pg_temp.expect_fail(format('UPDATE product_sizes SET availability = %L WHERE product_id = %s', 'ASK_FOR_PRICE', pid), 'availability is not a price mode');
  PERFORM pg_temp.expect_fail(format('UPDATE products SET photo_size = %L WHERE id = %s', 'huge', pid), 'photo size must be a real size');
  UPDATE products SET photo_size = 'medium', is_featured = TRUE WHERE id = pid;
  -- the code is unchanged by all of this, and the product still cannot be deleted
  ASSERT (SELECT code FROM products WHERE id = pid) ~ '^RBN-BOU-[0-9]{4}$', 'code unchanged';
  PERFORM pg_temp.expect_fail(format('DELETE FROM products WHERE id = %s', pid), 'products are never deleted');
  -- referenced reference data cannot be removed
  PERFORM pg_temp.expect_fail($q$DELETE FROM occasions WHERE slug = 'birthday'$q$, 'occasion in use');
  PERFORM pg_temp.expect_fail($q$DELETE FROM colors WHERE slug = 'red'$q$, 'colour in use');
  -- a new draft product is never public, whatever its tags
  ASSERT (SELECT count(*) FROM public_products WHERE slug = 'cat-multi') = 0, 'draft stays out of the public view';
END $$;
-- reference-data slugs must stay clean
SELECT pg_temp.expect_fail($$INSERT INTO occasions (slug, name_si, name_en) VALUES ('Bad Slug','x','x')$$, 'occasion slug format');
SELECT pg_temp.expect_fail($$INSERT INTO colors (slug, name_si, name_en) VALUES ('ok-slug','  ','x')$$, 'blank colour name');
\o
\echo CATALOG TESTS PASSED
