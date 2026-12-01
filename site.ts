import { CATALOG } from './catalog-data';
import { BRAND } from './brand';

// Contact details come from the owner's admin settings (published with the catalogue); defaults apply before the first publish.
const s = CATALOG.settings;
const d = s.whatsappDigits;   // 94761005744 -> 076 100 5744
export const SITE = {
  name: BRAND.name.en,
  whatsappDigits: d,
  whatsappDisplay: `0${d.slice(2, 4)} ${d.slice(4, 7)} ${d.slice(7)}`,
  hotline: s.hotline,        // string | null
  email: s.email,            // string | null
  facebook: s.facebookUrl,   // string | null
};
export const waLink = (text?: string) =>
  `https://wa.me/${SITE.whatsappDigits}` + (text ? `?text=${encodeURIComponent(text)}` : '');

/** Hotline as shown to people: 0769734153 -> 076 973 4153 (other lengths are shown as they are). */
export const hotlineDisplay = (h: string) => h.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
