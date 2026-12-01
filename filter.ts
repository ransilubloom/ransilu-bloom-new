import type { Lang, Product, SizeKey } from './types';
import { normalizeText } from './text';

export { normalizeText };   // P9: the one search normal form lives in lib/text.ts

// Pure browse/filter logic (no React) so it can be tested. All the "unknown price is never 0" rules live here.
export type Criteria = {
  q: string;
  category: string | null; occasion: string | null; flowerType: string | null; color: string | null;
  size: SizeKey | null; minPrice: number | null; maxPrice: number | null;
  availableOnly: boolean; featuredOnly: boolean;
};
export const NO_FILTER: Criteria = { q: '', category: null, occasion: null, flowerType: null, color: null, size: null, minPrice: null, maxPrice: null, availableOnly: false, featuredOnly: false };
export type Sort = 'featured' | 'priceAsc' | 'priceDesc' | 'name';

/** Every known (PRICE_SET) price the product is sold at: its size prices, or the single price. Unknown prices are simply absent. */
// With a size chosen (`size`), everything below looks at THAT size only: choosing "Large" and "up to 5,000" must not match a bouquet whose
// Small is 3,500 but whose Large is 9,500. Without a size, any of the product's options counts.
const optionsFor = (p: Product, size: SizeKey | null) => (size ? p.sizes.filter(s => s.size === size) : p.sizes.length ? p.sizes : [p]);
export function knownPrices(p: Product, size: SizeKey | null = null): number[] {
  return optionsFor(p, size).filter(x => x.priceMode === 'PRICE_SET' && x.priceLkr != null).map(x => x.priceLkr as number);
}
export const fromPrice = (p: Product, size: SizeKey | null = null): number | null => { const k = knownPrices(p, size); return k.length ? Math.min(...k) : null; };
/** True when at least one size (or the single item) can be had right now; with `size`, only that size counts. */
export const isAvailable = (p: Product, size: SizeKey | null = null): boolean => optionsFor(p, size).some(x => x.availability === 'AVAILABLE');
export const inCategory = (p: Product, slug: string) => p.categorySlug === slug || p.extraCategorySlugs.includes(slug);

export function searchText(p: Product, categoryNames: string[] = []): string {
  return normalizeText([p.name.en, p.name.si, p.description.en, p.description.si, p.category.en, p.category.si, p.code, ...categoryNames, ...p.sizes.flatMap(s => [s.note.en, s.note.si])].join(' '));
}

export function matches(p: Product, c: Criteria): boolean {
  if (c.category && !inCategory(p, c.category)) return false;
  if (c.occasion && !p.occasionSlugs.includes(c.occasion)) return false;
  if (c.flowerType && !p.flowerTypeSlugs.includes(c.flowerType)) return false;
  if (c.color && !p.colorSlugs.includes(c.color)) return false;
  if (c.size && !p.sizes.some(s => s.size === c.size)) return false;
  if (c.availableOnly && !isAvailable(p, c.size)) return false;
  if (c.featuredOnly && !p.featured) return false;
  if (c.minPrice != null || c.maxPrice != null) {          // a product with no known price can never match a price range
    const ok = knownPrices(p, c.size).some(x => (c.minPrice == null || x >= c.minPrice) && (c.maxPrice == null || x <= c.maxPrice));
    if (!ok) return false;
  }
  const tokens = normalizeText(c.q).split(' ').filter(Boolean);
  if (tokens.length) { const hay = searchText(p); if (!tokens.every(t => hay.includes(t))) return false; }
  return true;
}
export const filterProducts = (products: Product[], c: Criteria): Product[] => products.filter(p => matches(p, c));

export function sortProducts(products: Product[], sort: Sort, lang: Lang, size: SizeKey | null = null): Product[] {
  const list = [...products], name = (p: Product) => p.name[lang].toLowerCase();
  const cmpName = (a: Product, b: Product) => name(a).localeCompare(name(b), lang === 'si' ? 'si' : 'en') || a.code.localeCompare(b.code);
  if (sort === 'name') return list.sort(cmpName);
  if (sort === 'priceAsc' || sort === 'priceDesc') {   // products without a known price always go last
    return list.sort((a, b) => {
      const x = fromPrice(a, size), y = fromPrice(b, size);
      if (x == null && y == null) return cmpName(a, b);
      if (x == null) return 1; if (y == null) return -1;
      return (sort === 'priceAsc' ? x - y : y - x) || cmpName(a, b);
    });
  }
  return list.sort((a, b) => Number(b.featured) - Number(a.featured) || cmpName(a, b));
}

export function countBy(products: Product[], kind: 'category' | 'occasion' | 'flowerType' | 'color', slug: string): number {
  return products.filter(p => kind === 'category' ? inCategory(p, slug) : kind === 'occasion' ? p.occasionSlugs.includes(slug) : kind === 'flowerType' ? p.flowerTypeSlugs.includes(slug) : p.colorSlugs.includes(slug)).length;
}

/** "3,500", "3500", "Rs. 3 500" -> 3500; anything else -> null (ignored, never a surprise 0). */
export function parseBudget(text: string): number | null {
  const digits = normalizeText(text).replace(/[,\s]|rs\.?|lkr/gi, '');
  if (!/^[0-9]{1,8}$/.test(digits)) return null;
  const n = Number(digits);
  return n > 0 ? n : null;
}

/** Price range shown on a product: single price, "from" price, or nothing when unknown. */
export type PriceView = { kind: 'single'; price: number } | { kind: 'from'; price: number } | { kind: 'ask' } | { kind: 'mayChange' };
export function priceView(p: Product, size: SizeKey | null = null): PriceView {
  const chosen = size ? p.sizes.find(s => s.size === size) : undefined;   // one size picked in the filters: show exactly that size's price
  if (chosen) return chosen.priceMode === 'PRICE_SET' && chosen.priceLkr != null ? { kind: 'single', price: chosen.priceLkr } : chosen.priceMode === 'PRICE_MAY_CHANGE' ? { kind: 'mayChange' } : { kind: 'ask' };
  const known = knownPrices(p);
  if (p.sizes.length) {
    if (!known.length) return p.sizes.some(s => s.priceMode === 'PRICE_MAY_CHANGE') ? { kind: 'mayChange' } : { kind: 'ask' };
    const unknownToo = known.length < p.sizes.length || known.some(x => x !== known[0]);
    return unknownToo ? { kind: 'from', price: Math.min(...known) } : { kind: 'single', price: known[0] };
  }
  if (p.priceMode === 'PRICE_SET' && p.priceLkr != null) return { kind: 'single', price: p.priceLkr };
  return p.priceMode === 'PRICE_MAY_CHANGE' ? { kind: 'mayChange' } : { kind: 'ask' };
}
