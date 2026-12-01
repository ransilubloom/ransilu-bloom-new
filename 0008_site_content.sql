-- 0008: owner-editable site content (T5): social links, optional business details, home page content, bouquet-builder rules.
-- Migrations 0001-0007 are NOT touched. Everything here is OPTIONAL: no invented address, hours, links or prices. An empty value is NULL.
-- Rules enforced here AND in the admin API AND in the public snapshot parser (same limits, see lib/limits.ts):
--   * every link is https and has no spaces or quote/angle characters; * a text that exists in one language must exist in the other (pairs);
--   * no control characters in text; * builder limits are whole numbers in sane ranges with min <= max.
BEGIN;

-- ---------- 1. site_settings: social links + optional business details ----------
ALTER TABLE site_settings
  ADD COLUMN instagram_url       TEXT,
  ADD COLUMN tiktok_url          TEXT,
  ADD COLUMN youtube_url         TEXT,
  ADD COLUMN telegram_url        TEXT,
  ADD COLUMN x_url               TEXT,
  ADD COLUMN linkedin_url        TEXT,
  ADD COLUMN pinterest_url       TEXT,
  ADD COLUMN google_business_url TEXT,
  ADD COLUMN map_url             TEXT,
  ADD COLUMN address_si          TEXT,
  ADD COLUMN address_en          TEXT,
  ADD COLUMN opening_hours_si    TEXT,
  ADD COLUMN opening_hours_en    TEXT,
  ADD COLUMN delivery_areas_si   TEXT,
  ADD COLUMN delivery_areas_en   TEXT,
  ADD CONSTRAINT site_settings_links_chk CHECK (
    (instagram_url IS NULL OR (instagram_url ~ '^https://[^[:space:]"''<>]+$' AND length(instagram_url) <= 500)) AND
    (tiktok_url IS NULL OR (tiktok_url ~ '^https://[^[:space:]"''<>]+$' AND length(tiktok_url) <= 500)) AND
    (youtube_url IS NULL OR (youtube_url ~ '^https://[^[:space:]"''<>]+$' AND length(youtube_url) <= 500)) AND
    (telegram_url IS NULL OR (telegram_url ~ '^https://[^[:space:]"''<>]+$' AND length(telegram_url) <= 500)) AND
    (x_url IS NULL OR (x_url ~ '^https://[^[:space:]"''<>]+$' AND length(x_url) <= 500)) AND
    (linkedin_url IS NULL OR (linkedin_url ~ '^https://[^[:space:]"''<>]+$' AND length(linkedin_url) <= 500)) AND
    (pinterest_url IS NULL OR (pinterest_url ~ '^https://[^[:space:]"''<>]+$' AND length(pinterest_url) <= 500)) AND
    (google_business_url IS NULL OR (google_business_url ~ '^https://[^[:space:]"''<>]+$' AND length(google_business_url) <= 500)) AND
    (map_url IS NULL OR (map_url ~ '^https://[^[:space:]"''<>]+$' AND length(map_url) <= 500)) AND
    (facebook_url IS NULL OR (facebook_url ~ '^https://[^[:space:]"''<>]+$' AND length(facebook_url) <= 500))),   -- tightens the 0001 check (which only required "https://")
  ADD CONSTRAINT site_settings_business_chk CHECK (
    ((address_si IS NULL) = (address_en IS NULL)) AND ((opening_hours_si IS NULL) = (opening_hours_en IS NULL)) AND ((delivery_areas_si IS NULL) = (delivery_areas_en IS NULL)) AND
    (address_si IS NULL OR (length(btrim(address_si)) > 0 AND length(btrim(address_en)) > 0 AND length(address_si) <= 300 AND length(address_en) <= 300)) AND
    (opening_hours_si IS NULL OR (length(btrim(opening_hours_si)) > 0 AND length(btrim(opening_hours_en)) > 0 AND length(opening_hours_si) <= 300 AND length(opening_hours_en) <= 300)) AND
    (delivery_areas_si IS NULL OR (length(btrim(delivery_areas_si)) > 0 AND length(btrim(delivery_areas_en)) > 0 AND length(delivery_areas_si) <= 500 AND length(delivery_areas_en) <= 500)) AND
    (concat(address_si, address_en, opening_hours_si, opening_hours_en, delivery_areas_si, delivery_areas_en) !~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]'));

-- The public read surface gets the new columns (appended at the end, as CREATE OR REPLACE VIEW requires).
CREATE OR REPLACE VIEW public_site_settings AS
SELECT whatsapp_digits, hotline, email, facebook_url,
       instagram_url, tiktok_url, youtube_url, telegram_url, x_url, linkedin_url, pinterest_url, google_business_url, map_url,
       address_si, address_en, opening_hours_si, opening_hours_en, delivery_areas_si, delivery_areas_en
FROM site_settings;

-- ---------- 2. home_content: exactly one row. NULL text = the website's built-in text is used ----------
CREATE TABLE home_content (
  id                SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hero_eyebrow_si   TEXT, hero_eyebrow_en   TEXT,
  hero_title_si     TEXT, hero_title_en     TEXT,
  hero_highlight_si TEXT, hero_highlight_en TEXT,
  hero_text_si      TEXT, hero_text_en      TEXT,
  banner_text_si    TEXT, banner_text_en    TEXT,
  featured_heading_si TEXT, featured_heading_en TEXT,
  featured_count    SMALLINT NOT NULL DEFAULT 8 CHECK (featured_count BETWEEN 0 AND 12),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT home_content_pairs_chk CHECK (
    ((hero_eyebrow_si IS NULL) = (hero_eyebrow_en IS NULL)) AND ((hero_title_si IS NULL) = (hero_title_en IS NULL)) AND ((hero_highlight_si IS NULL) = (hero_highlight_en IS NULL)) AND
    ((hero_text_si IS NULL) = (hero_text_en IS NULL)) AND ((banner_text_si IS NULL) = (banner_text_en IS NULL)) AND ((featured_heading_si IS NULL) = (featured_heading_en IS NULL))),
  CONSTRAINT home_content_text_chk CHECK (
    (hero_eyebrow_si IS NULL OR (length(btrim(hero_eyebrow_si)) > 0 AND length(btrim(hero_eyebrow_en)) > 0 AND length(hero_eyebrow_si) <= 60 AND length(hero_eyebrow_en) <= 60)) AND
    (hero_title_si IS NULL OR (length(btrim(hero_title_si)) > 0 AND length(btrim(hero_title_en)) > 0 AND length(hero_title_si) <= 80 AND length(hero_title_en) <= 80)) AND
    (hero_highlight_si IS NULL OR (length(btrim(hero_highlight_si)) > 0 AND length(btrim(hero_highlight_en)) > 0 AND length(hero_highlight_si) <= 40 AND length(hero_highlight_en) <= 40)) AND
    (hero_text_si IS NULL OR (length(btrim(hero_text_si)) > 0 AND length(btrim(hero_text_en)) > 0 AND length(hero_text_si) <= 300 AND length(hero_text_en) <= 300)) AND
    (banner_text_si IS NULL OR (length(btrim(banner_text_si)) > 0 AND length(btrim(banner_text_en)) > 0 AND length(banner_text_si) <= 200 AND length(banner_text_en) <= 200)) AND
    (featured_heading_si IS NULL OR (length(btrim(featured_heading_si)) > 0 AND length(btrim(featured_heading_en)) > 0 AND length(featured_heading_si) <= 80 AND length(featured_heading_en) <= 80)) AND
    (concat(hero_eyebrow_si, hero_eyebrow_en, hero_title_si, hero_title_en, hero_highlight_si, hero_highlight_en, hero_text_si, hero_text_en, banner_text_si, banner_text_en, featured_heading_si, featured_heading_en) !~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]'))
);
INSERT INTO home_content (id) VALUES (1);

-- ---------- 3. builder_settings: exactly one row. Defaults = the values that used to be fixed in the website code ----------
CREATE TABLE builder_settings (
  id                      SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  min_items               SMALLINT NOT NULL DEFAULT 1  CHECK (min_items BETWEEN 1 AND 50),
  max_items               SMALLINT NOT NULL DEFAULT 50 CHECK (max_items BETWEEN 1 AND 100),
  max_per_item            SMALLINT NOT NULL DEFAULT 20 CHECK (max_per_item BETWEEN 1 AND 50),
  note_max_length         SMALLINT NOT NULL DEFAULT 300 CHECK (note_max_length BETWEEN 0 AND 500),
  card_message_enabled    BOOLEAN  NOT NULL DEFAULT FALSE,
  card_message_max_length SMALLINT NOT NULL DEFAULT 150 CHECK (card_message_max_length BETWEEN 1 AND 300),
  estimate_note_si        TEXT, estimate_note_en        TEXT,
  inquiry_disclaimer_si   TEXT, inquiry_disclaimer_en   TEXT,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT builder_limits_chk CHECK (min_items <= max_items AND max_per_item <= max_items),
  CONSTRAINT builder_texts_chk CHECK (
    ((estimate_note_si IS NULL) = (estimate_note_en IS NULL)) AND ((inquiry_disclaimer_si IS NULL) = (inquiry_disclaimer_en IS NULL)) AND
    (estimate_note_si IS NULL OR (length(btrim(estimate_note_si)) > 0 AND length(btrim(estimate_note_en)) > 0 AND length(estimate_note_si) <= 400 AND length(estimate_note_en) <= 400)) AND
    (inquiry_disclaimer_si IS NULL OR (length(btrim(inquiry_disclaimer_si)) > 0 AND length(btrim(inquiry_disclaimer_en)) > 0 AND length(inquiry_disclaimer_si) <= 400 AND length(inquiry_disclaimer_en) <= 400)) AND
    (concat(estimate_note_si, estimate_note_en, inquiry_disclaimer_si, inquiry_disclaimer_en) !~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]'))
);
INSERT INTO builder_settings (id) VALUES (1);

-- Public read surface for the two new tables (the snapshot reads these views, never the tables).
CREATE VIEW public_home_content AS
SELECT hero_eyebrow_si, hero_eyebrow_en, hero_title_si, hero_title_en, hero_highlight_si, hero_highlight_en, hero_text_si, hero_text_en,
       banner_text_si, banner_text_en, featured_heading_si, featured_heading_en, featured_count FROM home_content;
CREATE VIEW public_builder_settings AS
SELECT min_items, max_items, max_per_item, note_max_length, card_message_enabled, card_message_max_length,
       estimate_note_si, estimate_note_en, inquiry_disclaimer_si, inquiry_disclaimer_en FROM builder_settings;

-- If the optional least-privilege reader role (0002) exists, it may read the new public views too (nothing else).
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'rbn_public_reader') THEN GRANT SELECT ON public_home_content, public_builder_settings TO rbn_public_reader; END IF;
END $$;

COMMIT;
