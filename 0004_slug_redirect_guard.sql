-- A slug that was used before (and now redirects) cannot be taken by a DIFFERENT product; the same product may go back to it.
BEGIN;
CREATE FUNCTION products_slug_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM slug_redirects r WHERE r.old_slug = NEW.slug AND r.product_id <> NEW.id) THEN
    RAISE EXCEPTION 'slug % is reserved as a redirect for another product', NEW.slug USING ERRCODE = '23505';
  END IF;
  DELETE FROM slug_redirects WHERE old_slug = NEW.slug AND product_id = NEW.id;   -- returning to an old slug removes its redirect
  RETURN NEW;
END $$;
CREATE TRIGGER products_slug_guard_ins BEFORE INSERT ON products FOR EACH ROW EXECUTE FUNCTION products_slug_guard();
CREATE TRIGGER products_slug_guard_upd BEFORE UPDATE OF slug ON products FOR EACH ROW WHEN (NEW.slug IS DISTINCT FROM OLD.slug) EXECUTE FUNCTION products_slug_guard();
COMMIT;
