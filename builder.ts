import type { Lang, Product, Selection, SizeKey, WrapOption } from './types';
import { waLink } from './site';
import { BRAND } from './brand';
import { CATALOG } from './catalog-data';
import { charCount, cleanMessageText, cleanOneLine, cutChars } from './text';

// The rules come from the owner's builder settings (admin -> published with the catalogue). Without settings the values are the ones that were fixed in the code before T5.
export const BUILDER = CATALOG.builder;
export const MAX_QTY_PER_ITEM = BUILDER.maxPerItem;
export const MAX_TOTAL_ITEMS = BUILDER.maxItems;
export const MAX_NOTE_LENGTH = BUILDER.noteMaxLength;
export const MIN_TOTAL_ITEMS = BUILDER.minItems;
export const CARD_ENABLED = BUILDER.cardMessageEnabled;
export const MAX_CARD_LENGTH = BUILDER.cardMessageMaxLength;
/** Enough items to send the inquiry? (the owner's minimum; an empty bouquet can never be sent) */
export const meetsMinimum = (sel: Selection) => totalItems(sel) >= Math.max(1, MIN_TOTAL_ITEMS);

export const money = (n: number) => 'LKR ' + Math.round(n).toLocaleString('en-LK');

// A "unit" is the thing that is actually picked: a product with no sizes, or ONE size of a product with sizes.
export type Unit = { key: string; product: Product; size: SizeKey | null; priceMode: Product['priceMode']; priceLkr: number | null; availability: Product['availability'] };
export const unitKey = (p: Product, size?: SizeKey | null) => (size ? `${p.code}:${size}` : p.code);
export function unitsOf(p: Product): Unit[] {
  if (p.sizes.length === 0) return [{ key: p.code, product: p, size: null, priceMode: p.priceMode, priceLkr: p.priceLkr, availability: p.availability }];
  return p.sizes.map(s => ({ key: unitKey(p, s.size), product: p, size: s.size, priceMode: s.priceMode, priceLkr: s.priceLkr, availability: s.availability }));
}
export const isUnitSelectable = (u: Unit) => u.product.visibility === 'published' && u.product.builderEligible && u.availability === 'AVAILABLE';
/** Can anything of this product go into the bouquet idea right now? */
export const isSelectable = (p: Product) => unitsOf(p).some(isUnitSelectable);
export const totalItems = (s: Selection) => Object.values(s).reduce((a, b) => a + b, 0);

/** Set the quantity of one unit. For a product with sizes the size MUST be given (otherwise nothing changes). */
export function setQty(sel: Selection, p: Product, next: number, size?: SizeKey | null): Selection {
  const u = unitsOf(p).find(x => x.key === unitKey(p, p.sizes.length ? size : null));
  if (!u || !isUnitSelectable(u)) return sel;
  const others = totalItems(sel) - (sel[u.key] || 0);
  const q = Math.max(0, Math.min(MAX_QTY_PER_ITEM, MAX_TOTAL_ITEMS - others, Math.floor(next) || 0));
  const copy = { ...sel };
  if (q === 0) delete copy[u.key]; else copy[u.key] = q;
  return copy;
}

// Drop unknown / hidden / unavailable keys (client is NOT authoritative).
export function sanitizeSelection(sel: Selection, products: Product[]): Selection {
  const out: Selection = {};
  for (const p of products) for (const u of unitsOf(p)) if (isUnitSelectable(u) && sel[u.key] > 0) out[u.key] = Math.min(sel[u.key], MAX_QTY_PER_ITEM);
  return out;
}
const chosenUnits = (clean: Selection, products: Product[]) => products.flatMap(unitsOf).filter(u => clean[u.key] > 0);

export type Estimate =
  | { kind: 'empty' }
  | { kind: 'complete'; total: number }
  | { kind: 'incomplete'; knownSubtotal: number; unknownCount: number };

// Never treats an unknown price as zero (Blueprint V3 §10.3).
export function computeEstimate(sel: Selection, products: Product[], wrap?: WrapOption): Estimate {
  const clean = sanitizeSelection(sel, products);
  const items = chosenUnits(clean, products);
  if (items.length === 0) return { kind: 'empty' };
  let known = 0, unknown = 0;
  for (const u of items) {
    if (u.priceMode === 'PRICE_SET' && u.priceLkr != null) known += u.priceLkr * clean[u.key];
    else unknown += 1;
  }
  if (wrap) { if (wrap.priceLkr != null) known += wrap.priceLkr; else unknown += 1; }
  return unknown === 0 ? { kind: 'complete', total: known } : { kind: 'incomplete', knownSubtotal: known, unknownCount: unknown };
}

export const SIZE_NAME: Record<Lang, Record<SizeKey, string>> = { en: { small: 'Small', medium: 'Medium', large: 'Large' }, si: { small: 'කුඩා', medium: 'මධ්‍යම', large: 'විශාල' } };

const MSG = {   // P8: the message is written in the language of the page the visitor is on
  en: {
    hello: `Hello ${BRAND.name.en}! I'd like to ask about this bouquet idea:`,
    wrap: 'Wrapping/extras', none: 'Not selected', note: 'Note', noneNote: 'None', card: 'Greeting card message',
    est: 'Estimated total', partial: 'Estimate incomplete (some prices to be confirmed). Known part',
    disclaimer: 'This is an inquiry only, not an order. Please confirm availability and the final price.',
    more: (n: number) => `+ ${n} more ${n === 1 ? 'item' : 'items'}. Please ask me for the full list.`,
  },
  si: {
    hello: `ආයුබෝවන් ${BRAND.name.si}! මම මෙම මල් කළඹ අදහස ගැන දැනගැනීමට කැමතියි:`,
    wrap: 'ඔතනය/අමතර', none: 'තෝරා නැත', note: 'සටහන', noneNote: 'නැත', card: 'සුබ පැතුම් පතේ පණිවිඩය',
    est: 'ඇස්තමේන්තු මුළු මුදල', partial: 'ඇස්තමේන්තුව සම්පූර්ණ නොවේ (සමහර මිල තහවුරු කළ යුතුයි). දන්නා කොටස',
    disclaimer: 'මෙය විමසීමක් පමණි, ඇණවුමක් නොවේ. කරුණාකර ලබාගත හැකි බව සහ අවසාන මිල තහවුරු කරන්න.',
    more: (n: number) => `+ තවත් අයිතම ${n}ක්. සම්පූර්ණ ලැයිස්තුව ඉල්ලන්න.`,   // AI draft Sinhala, owner to review
  },
};

/** Longest WhatsApp link we build (whole address, characters). Sinhala costs 9 characters per letter once encoded (%E0%B6%..), so long Sinhala messages hit it first.
 *  OWNER DECISION to confirm: 3000 is a cautious value that is NOT proven for every phone; test a long Sinhala message on a real phone and tell us if WhatsApp cuts it. */
export const WA_MAX_URL = 3000;
const encLen = (s: string) => encodeURIComponent(s).length;
const NL = 3;   // an encoded line break (%0A)

export type Inquiry = { url: string; itemsTotal: number; itemsShown: number; noteShortened: boolean; cardShortened: boolean };

/** The WhatsApp inquiry (never an order). P8: UTF-8 safe (no lone surrogates, no half emoji), and it always fits `WA_MAX_URL`:
 *  the first lines and the closing "inquiry only" line are always kept; the item list is shortened with a line that asks the shop for the full list; card text and note are cut last. */
export function buildInquiry(sel: Selection, products: Product[], wrap: WrapOption | undefined, note: string, lang: Lang, cardText = ''): Inquiry {
  const m = MSG[lang];
  const clean = sanitizeSelection(sel, products);
  const units = chosenUnits(clean, products);
  const itemLines = units.map(u => `- ${cleanOneLine(u.product.name[lang])} (${u.product.code}${u.size ? ', ' + SIZE_NAME[lang][u.size] : ''}) x ${clean[u.key]}`);
  const est = computeEstimate(sel, products, wrap);
  const estLine = est.kind === 'complete' ? `${m.est}: ${money(est.total)}` : est.kind === 'incomplete' ? `${m.partial}: ${money(est.knownSubtotal)}` : '';
  const wrapLine = `${m.wrap}: ${wrap ? cleanOneLine(wrap.label[lang]) : m.none}`;
  const disclaimer = cleanMessageText(BUILDER.inquiryDisclaimer?.[lang] ?? m.disclaimer);
  const noteText = cutChars(cleanMessageText(note), MAX_NOTE_LENGTH), cardRaw = CARD_ENABLED ? cutChars(cleanMessageText(cardText), MAX_CARD_LENGTH) : '';
  const budget = WA_MAX_URL - (waLink('').length + '?text='.length);
  const cost = (line: string) => (line ? encLen(line) + NL : 0);

  // Priority when the message is too long (Sinhala costs 9 characters per letter): 1) first line, wrapping line and the closing inquiry-only line, 2) the items,
  // 3) card text and note (shortened), 4) the estimate line (dropped when there is no room; the shop can add the items up itself).
  let left = budget - cost(m.hello) - cost(disclaimer) - cost(wrapLine);
  // a line (label + text) cut to `room` encoded characters, ending with an ellipsis; '' when not even one character fits
  const fitLine = (label: string, text: string, room: number): { line: string; cut: boolean } => {
    const whole = `${label}: ${text}`;
    if (!text) return { line: '', cut: false };
    if (cost(whole) <= room) return { line: whole, cut: false };
    let lo = 0, hi = charCount(text);
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (cost(`${label}: ${cutChars(text, mid)}\u2026`) <= room) lo = mid; else hi = mid - 1; }
    return lo > 0 ? { line: `${label}: ${cutChars(text, lo)}\u2026`, cut: true } : { line: '', cut: true };
  };
  const noteShown = noteText || m.noneNote, cardLineFull = cardRaw ? `${m.card}: ${cardRaw}` : '';
  const allItems = itemLines.reduce((a, l) => a + cost(l), 0), wholeRest = cost(`${m.note}: ${noteShown}`) + cost(cardLineFull) + cost(estLine);
  let shown = itemLines.length;
  if (allItems + wholeRest > left) {   // does not all fit: the items get everything except a small reserve for card text and note
    const reserve = Math.min(300, cost(`${m.note}: ${noteShown}`) + cost(cardLineFull)), moreCost = cost(m.more(itemLines.length));
    const forItems = left - reserve;
    if (allItems <= forItems) shown = itemLines.length;
    else { shown = 0; let used = 0; for (const l of itemLines) { if (used + cost(l) + moreCost > forItems) break; used += cost(l); shown++; } }
  }
  const hidden = itemLines.length - shown, itemPart = itemLines.slice(0, shown);
  if (hidden > 0) itemPart.push(m.more(hidden));
  left -= itemPart.reduce((a, l) => a + cost(l), 0);
  const card = cardRaw ? fitLine(m.card, cardRaw, noteText ? Math.floor(left / 2) : left) : { line: '', cut: false }; left -= cost(card.line);
  const noteL = fitLine(m.note, noteShown, left); left -= cost(noteL.line);
  const estOut = cost(estLine) <= left ? estLine : '';
  const text = [m.hello, ...itemPart, wrapLine, noteL.line, card.line, estOut, disclaimer].filter(Boolean).join('\n');
  return { url: waLink(text), itemsTotal: itemLines.length, itemsShown: shown, noteShortened: noteL.cut, cardShortened: card.cut };
}

export function buildWhatsAppUrl(sel: Selection, products: Product[], wrap: WrapOption | undefined, note: string, lang: Lang, cardText = ''): string {
  return buildInquiry(sel, products, wrap, note, lang, cardText).url;
}

/** "Ask about this on WhatsApp" for one product (and the size the visitor is looking at). An inquiry, never an order. */
export function askAboutUrl(p: Product, size: SizeKey | null, lang: Lang): string {
  const name = { si: cleanOneLine(p.name.si), en: cleanOneLine(p.name.en) };
  const sz = size ? `, ${lang === 'si' ? 'ප්‍රමාණය' : 'size'}: ${SIZE_NAME[lang][size]}` : '';
  return waLink(lang === 'si'
    ? `ආයුබෝවන් ${BRAND.name.si}! මට ${name.si} (${p.code}${sz}) ගැන දැනගැනීමට අවශ්‍යයි. ලබාගත හැකි බව සහ මිල කරුණාකර දන්වන්න.`
    : `Hello ${BRAND.name.en}! I'd like to ask about ${name.en} (${p.code}${sz}). Please confirm availability and price.`);
}
