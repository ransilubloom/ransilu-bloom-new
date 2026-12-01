-- Default wrapping/extras choices for the bouquet inquiry (labels only; NO prices - the owner sets prices in the admin panel).
-- Idempotent: safe if the dev seed (which inserts the same rows) ran first. Migrations 0001-0005 are NOT touched.
BEGIN;
INSERT INTO wrap_options (slug, label_si, label_en, sort_order) VALUES
  ('simple',  'සරල ඔතනය',                    'Simple wrap',         1),
  ('premium', 'විශේෂ ඔතනය',                  'Premium wrap',        2),
  ('ribbon',  'රිබන්',                        'Ribbon',              3),
  ('card',    'සුබ පැතුම් පත',                'Greeting card',       4),
  ('discuss', 'WhatsApp හරහා සාකච්ඡා කරමු',   'Discuss on WhatsApp', 5)
ON CONFLICT (slug) DO NOTHING;
COMMIT;
