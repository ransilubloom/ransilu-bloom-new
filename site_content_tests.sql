-- Migration 0008: site content (social links, business details, home content, builder settings). Run after migrations + seed.
\set ON_ERROR_STOP on
\o /dev/null
CREATE FUNCTION pg_temp.expect_fail(stmt TEXT, label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN RETURN; END; RAISE EXCEPTION 'EXPECTED FAILURE DID NOT HAPPEN: %', label; END $$;

-- defaults: nothing invented, builder rules equal the values that used to be fixed in the code
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM home_content) = 1 AND (SELECT count(*) FROM builder_settings) = 1, 'exactly one row each';
  ASSERT (SELECT instagram_url IS NULL AND tiktok_url IS NULL AND youtube_url IS NULL AND telegram_url IS NULL AND x_url IS NULL AND linkedin_url IS NULL AND pinterest_url IS NULL AND google_business_url IS NULL AND map_url IS NULL
          AND address_si IS NULL AND address_en IS NULL AND opening_hours_si IS NULL AND delivery_areas_en IS NULL FROM site_settings), 'no invented social links or business details';
  ASSERT (SELECT facebook_url FROM site_settings) = 'https://www.facebook.com/share/1E4bLoYQsp/', 'facebook link kept';
  ASSERT (SELECT hero_title_si IS NULL AND banner_text_en IS NULL AND featured_count = 8 FROM home_content), 'home defaults';
  ASSERT (SELECT min_items = 1 AND max_items = 50 AND max_per_item = 20 AND note_max_length = 300 AND NOT card_message_enabled AND card_message_max_length = 150 AND estimate_note_si IS NULL AND inquiry_disclaimer_en IS NULL FROM builder_settings), 'builder defaults';
  ASSERT (SELECT count(*) FROM public_home_content) = 1 AND (SELECT count(*) FROM public_builder_settings) = 1, 'public views';
  ASSERT (SELECT count(*) FROM public_site_settings) = 1, 'public settings view still works (0001 columns first)';
END $$;

-- single rows only
SELECT pg_temp.expect_fail($$INSERT INTO home_content (id) VALUES (2)$$, 'second home_content row');
SELECT pg_temp.expect_fail($$INSERT INTO builder_settings (id) VALUES (2)$$, 'second builder_settings row');
SELECT pg_temp.expect_fail($$DELETE FROM home_content WHERE false; UPDATE home_content SET id = 5$$, 'home_content id change');

-- links: https only, no spaces/quotes/angle brackets, length
DO $$ DECLARE c TEXT; BEGIN
  FOREACH c IN ARRAY ARRAY['instagram_url','tiktok_url','youtube_url','telegram_url','x_url','linkedin_url','pinterest_url','google_business_url','map_url','facebook_url'] LOOP
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'http://example.com/a'), c || ' http');
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'javascript:alert(1)'), c || ' javascript');
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'https://example.com/a b'), c || ' space');
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'https://example.com/"onclick='), c || ' quote');
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'https://example.com/<x>'), c || ' angle');
    PERFORM pg_temp.expect_fail(format('UPDATE site_settings SET %I = %L', c, 'https://example.com/' || repeat('a', 500)), c || ' too long');
  END LOOP;
  UPDATE site_settings SET instagram_url = 'https://www.instagram.com/example', map_url = 'https://maps.app.goo.gl/abc123', google_business_url = 'https://g.page/r/abc';
  UPDATE site_settings SET instagram_url = NULL, map_url = NULL, google_business_url = NULL;   -- empty again = hidden
END $$;

-- business details: Sinhala and English together or not at all; not blank; length; no control characters
SELECT pg_temp.expect_fail($$UPDATE site_settings SET address_si = 'කොළඹ'$$, 'address in one language only');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET opening_hours_en = '9-5'$$, 'hours in one language only');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET delivery_areas_si = 'x'$$, 'delivery areas in one language only');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET address_si = '  ', address_en = 'x'$$, 'blank address');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET address_si = repeat('a', 301), address_en = 'x'$$, 'address too long');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET delivery_areas_si = repeat('a', 501), delivery_areas_en = 'x'$$, 'delivery areas too long');
SELECT pg_temp.expect_fail($$UPDATE site_settings SET opening_hours_si = E'a\x07b', opening_hours_en = 'x'$$, 'control character in hours');
DO $$ BEGIN
  UPDATE site_settings SET address_si = E'කොළඹ 07\nශ්‍රී ලංකාව', address_en = E'Colombo 07\nSri Lanka', opening_hours_si = '9-5', opening_hours_en = '9am-5pm', delivery_areas_si = 'කොළඹ', delivery_areas_en = 'Colombo';
  ASSERT (SELECT address_en FROM public_site_settings) LIKE 'Colombo 07%', 'visible in the public view';
  UPDATE site_settings SET address_si = NULL, address_en = NULL, opening_hours_si = NULL, opening_hours_en = NULL, delivery_areas_si = NULL, delivery_areas_en = NULL;
END $$;

-- home content
SELECT pg_temp.expect_fail($$UPDATE home_content SET hero_title_si = 'x'$$, 'hero title in one language only');
SELECT pg_temp.expect_fail($$UPDATE home_content SET banner_text_en = 'x'$$, 'banner in one language only');
SELECT pg_temp.expect_fail($$UPDATE home_content SET banner_text_si = ' ', banner_text_en = 'x'$$, 'blank banner');
SELECT pg_temp.expect_fail($$UPDATE home_content SET banner_text_si = repeat('a', 201), banner_text_en = 'x'$$, 'banner too long');
SELECT pg_temp.expect_fail($$UPDATE home_content SET hero_highlight_si = repeat('a', 41), hero_highlight_en = 'x'$$, 'highlight too long');
SELECT pg_temp.expect_fail($$UPDATE home_content SET hero_text_si = repeat('a', 301), hero_text_en = 'x'$$, 'hero text too long');
SELECT pg_temp.expect_fail($$UPDATE home_content SET hero_eyebrow_si = E'a\x01', hero_eyebrow_en = 'x'$$, 'control character');
SELECT pg_temp.expect_fail($$UPDATE home_content SET featured_count = 13$$, 'featured count above 12');
SELECT pg_temp.expect_fail($$UPDATE home_content SET featured_count = -1$$, 'featured count negative');
DO $$ BEGIN
  UPDATE home_content SET banner_text_si = 'නිවාඩු දිනවල වසා ඇත', banner_text_en = 'Closed on holidays', featured_count = 0;
  ASSERT (SELECT banner_text_en FROM public_home_content) = 'Closed on holidays' AND (SELECT featured_count FROM public_home_content) = 0, 'public home view';
  UPDATE home_content SET banner_text_si = NULL, banner_text_en = NULL, featured_count = 8;
END $$;

-- builder settings
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET min_items = 0$$, 'min 0');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET max_items = 101$$, 'max above 100');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET min_items = 10, max_items = 5, max_per_item = 5$$, 'min above max');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET max_items = 10, max_per_item = 11$$, 'per item above max');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET max_per_item = 0$$, 'per item 0');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET note_max_length = 501$$, 'note above 500');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET card_message_max_length = 0$$, 'card length 0');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET estimate_note_si = 'x'$$, 'estimate note in one language only');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET inquiry_disclaimer_en = 'x'$$, 'disclaimer in one language only');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET inquiry_disclaimer_si = repeat('a', 401), inquiry_disclaimer_en = 'x'$$, 'disclaimer too long');
SELECT pg_temp.expect_fail($$UPDATE builder_settings SET estimate_note_si = E'a\x1f', estimate_note_en = 'x'$$, 'control character');
DO $$ BEGIN
  UPDATE builder_settings SET min_items = 2, max_items = 30, max_per_item = 10, note_max_length = 0, card_message_enabled = TRUE, card_message_max_length = 100, estimate_note_si = 'ඇස්තමේන්තුවකි', estimate_note_en = 'An estimate only';
  ASSERT (SELECT min_items = 2 AND max_items = 30 AND card_message_enabled AND estimate_note_en = 'An estimate only' FROM public_builder_settings), 'public builder view';
  UPDATE builder_settings SET min_items = 1, max_items = 50, max_per_item = 20, note_max_length = 300, card_message_enabled = FALSE, card_message_max_length = 150, estimate_note_si = NULL, estimate_note_en = NULL;
END $$;

\o
\echo SITE CONTENT TESTS PASSED
