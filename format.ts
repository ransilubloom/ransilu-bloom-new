import type { Dict } from './i18n';
import type { Product, SizeKey } from './types';
import { money } from './builder';
import { priceView } from './filter';

// Never shows 0 as a price for unknown-price products. Products with sizes show "from <lowest known price>".
export function priceText(p: Product, t: Dict, size: SizeKey | null = null) {
  const v = priceView(p, size);
  if (v.kind === 'single') return money(v.price);
  if (v.kind === 'from') return t.fromPrice.replace('{price}', money(v.price));
  return v.kind === 'mayChange' ? t.mayChange : t.ask;
}

/** Price text for one picked option (a size, or the single item): same rules, never 0 for unknown prices. */
export function optionPriceText(mode: Product['priceMode'], price: number | null, t: Dict) {
  if (mode === 'PRICE_SET' && price != null) return money(price);
  return mode === 'PRICE_MAY_CHANGE' ? t.mayChange : t.ask;
}
