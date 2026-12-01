-- SAMPLE DATA ONLY (mirrors lib/products.ts). Owner replaces with real products/prices. Do NOT load into production as-is.
BEGIN;
INSERT INTO categories (slug, name_si, name_en, sort_order) VALUES
 ('roses','රෝස','Roses',1),('bouquets','මල් කළඹ','Bouquets',2),('lilies','ලිලී','Lilies',3),
 ('mixed-flowers','මිශ්‍ර මල්','Mixed Flowers',4),('orchids','ඕකිඩ්','Orchids',5);

INSERT INTO products (code_prefix, slug, name_si, name_en, description_si, description_en, category_id, price_mode, price_lkr, availability, builder_eligible, visibility)
SELECT v.prefix, v.slug, v.name_si, v.name_en, v.desc_si, v.desc_en, c.id, v.mode, v.price, v.avail, TRUE, v.vis
FROM (VALUES
 ('ROS','classic-red-roses','සම්භාව්‍ය රතු රෝස','Classic Red Roses','රතු රෝස මල් වලින් සැදුණු සදාකාලික තේරීමක්.','A timeless selection of red roses.','roses','PRICE_SET',1500,'AVAILABLE','published'),
 ('BOQ','soft-pink-bouquet','ලා රෝස මල් කළඹ','Soft Pink Bouquet','සිතුවිලි සහිත තෑග්ගක් සඳහා මෘදු රෝස වර්ණ.','Gentle pink tones for a thoughtful gift.','bouquets','PRICE_SET',4500,'AVAILABLE','published'),
 ('LIL','white-lily','සුදු ලිලී','White Lily','අලංකාර සුදු ලිලී මල්.','Elegant white lilies.','lilies','PRICE_SET',1800,'AVAILABLE','published'),
 ('MIX','seasonal-mix','කාලීන මිශ්‍ර මල්','Seasonal Mix','ලබාගත හැකි බව සහ මිල කාලයෙන් කාලයට වෙනස් වේ.','Availability and price vary by season.','mixed-flowers','PRICE_MAY_CHANGE',NULL,'AVAILABLE','published'),
 ('ORC','orchid-stem','ඕකිඩ් දණ්ඩ','Orchid Stem','අද මිල සඳහා අප අමතන්න.','Please ask us for today’s price.','orchids','ASK_FOR_PRICE',NULL,'OUT_OF_STOCK','published'),
 ('DRF','draft-sample','කෙටුම්පත් නිදර්ශකය','Draft Sample','කෙටුම්පත් අයිතමය.','Draft item.','roses','ASK_FOR_PRICE',NULL,'AVAILABLE','draft')
) AS v(prefix,slug,name_si,name_en,desc_si,desc_en,cat,mode,price,avail,vis)
JOIN categories c ON c.slug = v.cat;

INSERT INTO wrap_options (slug,label_si,label_en,sort_order) VALUES
 ('simple','සරල ඔතනය','Simple wrap',1),('premium','විශේෂ ඔතනය','Premium wrap',2),('ribbon','රිබන්','Ribbon',3),
 ('card','සුබ පැතුම් පත','Greeting card',4),('discuss','WhatsApp හරහා සාකච්ඡා කරමු','Discuss on WhatsApp',5)
 ON CONFLICT (slug) DO NOTHING;   -- migration 0006 already creates these defaults
COMMIT;
