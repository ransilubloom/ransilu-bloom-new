-- 0007: image storage inside the database (owner choice A) + category images.
-- Migrations 0001-0006 are NOT touched. Images are already processed by the admin server (verified by content,
-- metadata stripped, square WebP) before they get here; this migration only stores them and enforces the rules again.
BEGIN;

CREATE TABLE image_assets (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  storage_key  TEXT NOT NULL UNIQUE CHECK (storage_key ~ '^[a-f0-9]{32}\.webp$'),   -- random, server generated, no user text
  content_type TEXT NOT NULL DEFAULT 'image/webp' CHECK (content_type = 'image/webp'),
  data         BYTEA NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 2000000),
  byte_size    INT NOT NULL CHECK (byte_size = octet_length(data)),
  width        INT NOT NULL CHECK (width BETWEEN 200 AND 4000),
  height       INT NOT NULL CHECK (height BETWEEN 200 AND 4000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- product_images (0001) is still empty at this point (no upload existed before Phase 5), so the link can be added safely.
-- The old storage_key check allowed other shapes; the new link to image_assets makes only server-created keys possible.
ALTER TABLE product_images
  ADD CONSTRAINT product_images_asset_fk FOREIGN KEY (storage_key) REFERENCES image_assets(storage_key);

-- At most 3 photos per product, enforced by the database even if the API is bypassed. The product row is locked first so two
-- simultaneous uploads cannot both pass the count.
CREATE FUNCTION product_images_limit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM products WHERE id = NEW.product_id FOR UPDATE;
  IF (SELECT count(*) FROM product_images WHERE product_id = NEW.product_id) >= 3 THEN
    RAISE EXCEPTION 'a product can have at most 3 photos' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER product_images_bi BEFORE INSERT ON product_images FOR EACH ROW EXECUTE FUNCTION product_images_limit();

-- One optional image per main category (extra categories are not touched). NULL = the website shows the branded colour card.
ALTER TABLE categories
  ADD COLUMN image_key    TEXT REFERENCES image_assets(storage_key),
  ADD COLUMN image_alt_si TEXT,
  ADD COLUMN image_alt_en TEXT,
  ADD CONSTRAINT categories_image_alt_chk CHECK (
    (image_key IS NULL AND image_alt_si IS NULL AND image_alt_en IS NULL)
    OR (image_key IS NOT NULL AND length(btrim(image_alt_si)) > 0 AND length(btrim(image_alt_en)) > 0));

COMMIT;
