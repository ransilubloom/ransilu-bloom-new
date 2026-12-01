-- Catalogue structure (owner decisions 2026-11-21): 9 main categories, occasions, flower types, colours,
-- extra categories per product (one product record, many places), up to 3 sizes (Small/Medium/Large) each with its own price/stock,
-- featured flag, and which size the product photo shows. Money stays integer LKR. Migrations 0001-0004 are NOT touched.
-- Sinhala names below are DRAFTS for the owner to review/edit in the admin panel.
BEGIN;

ALTER TABLE flower_types ADD COLUMN sort_order INT NOT NULL DEFAULT 0;

CREATE TABLE occasions (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_si    TEXT NOT NULL CHECK (length(btrim(name_si)) > 0),
  name_en    TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  sort_order INT NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE colors (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_si    TEXT NOT NULL CHECK (length(btrim(name_si)) > 0),
  name_en    TEXT NOT NULL CHECK (length(btrim(name_en)) > 0),
  sort_order INT NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE products ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN photo_size TEXT CHECK (photo_size IS NULL OR photo_size IN ('small','medium','large'));

-- Many-to-many: the same product record appears in every relevant place (no duplicate records).
CREATE TABLE product_categories (            -- ADDITIONAL categories; the main one stays products.category_id
  product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, category_id)
);
CREATE TABLE product_occasions (
  product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  occasion_id BIGINT NOT NULL REFERENCES occasions(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, occasion_id)
);
CREATE TABLE product_flower_types (          -- replaces the single products.flower_type_id (column kept, no longer used)
  product_id     BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  flower_type_id BIGINT NOT NULL REFERENCES flower_types(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, flower_type_id)
);
CREATE TABLE product_colors (
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id   BIGINT NOT NULL REFERENCES colors(id) ON DELETE RESTRICT,
  PRIMARY KEY (product_id, color_id)
);
CREATE INDEX product_categories_cat_idx ON product_categories (category_id);
CREATE INDEX product_occasions_occ_idx ON product_occasions (occasion_id);
CREATE INDEX product_flower_types_ft_idx ON product_flower_types (flower_type_id);
CREATE INDEX product_colors_color_idx ON product_colors (color_id);

INSERT INTO product_flower_types (product_id, flower_type_id)
SELECT id, flower_type_id FROM products WHERE flower_type_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- An additional category may not repeat the product's main category.
CREATE FUNCTION product_categories_not_main() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM products p WHERE p.id = NEW.product_id AND p.category_id = NEW.category_id) THEN
    RAISE EXCEPTION 'an additional category cannot be the main category' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER product_categories_bi BEFORE INSERT OR UPDATE ON product_categories FOR EACH ROW EXECUTE FUNCTION product_categories_not_main();

-- Size options: one product, one code, up to 3 sizes, each with its own price (NULL = unknown, never 0) and availability.
CREATE TABLE product_sizes (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id   BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size         TEXT NOT NULL CHECK (size IN ('small','medium','large')),
  price_mode   TEXT NOT NULL DEFAULT 'ASK_FOR_PRICE' CHECK (price_mode IN ('PRICE_SET','ASK_FOR_PRICE','PRICE_MAY_CHANGE')),
  price_lkr    BIGINT CHECK (price_lkr IS NULL OR price_lkr > 0),
  availability TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (availability IN ('AVAILABLE','OUT_OF_STOCK')),
  note_si      TEXT NOT NULL DEFAULT '',
  note_en      TEXT NOT NULL DEFAULT '',
  UNIQUE (product_id, size),
  CONSTRAINT product_sizes_price_consistent CHECK (
    (price_mode = 'PRICE_SET' AND price_lkr IS NOT NULL) OR (price_mode <> 'PRICE_SET' AND price_lkr IS NULL))
);

-- ---------- Reference data approved by the owner (idempotent) ----------
INSERT INTO categories (slug, name_si, name_en, sort_order) VALUES
  ('flower-bouquets',        'මල් බොකේ',                          'Flower Bouquets',                10),
  ('flower-arrangements',    'මල් සැකසුම්',                       'Flower Arrangements',            20),
  ('single-flowers-bunches', 'තනි මල් සහ මල් මිටි',                'Single Flowers & Bunches',       30),
  ('wedding-event-flowers',  'මංගල සහ උත්සව මල්',                 'Wedding & Event Flowers',        40),
  ('sympathy-condolence',    'ශෝක අවස්ථා සඳහා මල්',               'Sympathy & Condolence',          50),
  ('gift-sets-hampers',      'මල් තෑගි කට්ටල',                    'Flower Gift Sets & Hampers',     60),
  ('garlands-traditional',   'මල් මාලා සහ සාම්ප්‍රදායික මල්',      'Garlands & Traditional Flowers', 70),
  ('seasonal-special',       'විශේෂ දින සහ උත්සව එකතු',           'Seasonal & Special Collections', 80),
  ('custom-orders',          'පාරිභෝගික ඉල්ලීම අනුව සකස් කරන මල්', 'Custom Orders',                  90)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO occasions (slug, name_si, name_en, sort_order) VALUES
  ('birthday',            'උපන්දිනය',                    'Birthday',                    10),
  ('anniversary',         'සංවත්සරය',                    'Anniversary',                 20),
  ('graduation',          'උපාධි ප්‍රදානය',               'Graduation',                  30),
  ('love-romance',        'ආදරය සහ රොමැන්ස්',            'Love & Romance',              40),
  ('congratulations',     'සුබ පැතුම්',                   'Congratulations',             50),
  ('thank-you',           'ස්තූතියි',                     'Thank You',                   60),
  ('get-well-soon',       'ඉක්මන් සුවයක් ප්‍රාර්ථනා',     'Get Well Soon',               70),
  ('new-baby',            'අලුත උපන් බිළිඳා',             'New Baby',                    80),
  ('sympathy',            'ශෝක අවස්ථා',                   'Sympathy',                    90),
  ('wedding',             'මංගල උත්සව',                   'Wedding',                    100),
  ('housewarming',        'ගෙවල් ඇතුල්වීම',               'Housewarming',               110),
  ('religious-cultural',  'ආගමික සහ සංස්කෘතික උත්සව',     'Religious & Cultural Events', 120)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO flower_types (slug, name_si, name_en, sort_order) VALUES
  ('roses',          'රෝස',        'Roses',          10),
  ('lilies',         'ලිලී',       'Lilies',         20),
  ('gerbera',        'ජර්බෙරා',    'Gerbera',        30),
  ('chrysanthemums', 'ක්‍රිසැන්තමම්', 'Chrysanthemums', 40),
  ('carnations',     'කානේෂන්',    'Carnations',     50),
  ('orchids',        'ඕකිඩ්',      'Orchids',        60),
  ('tulips',         'ටියුලිප්',   'Tulips',         70),
  ('mixed-flowers',  'මිශ්‍ර මල්',  'Mixed Flowers',  80)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO colors (slug, name_si, name_en, sort_order) VALUES
  ('red',    'රතු',      'Red',    10),
  ('pink',   'රෝස',      'Pink',   20),
  ('white',  'සුදු',     'White',  30),
  ('yellow', 'කහ',       'Yellow', 40),
  ('peach',  'පීච්',     'Peach',  50),
  ('orange', 'තැඹිලි',   'Orange', 60),
  ('purple', 'දම්',      'Purple', 70),
  ('cream',  'ක්‍රීම්',   'Cream',  80)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
