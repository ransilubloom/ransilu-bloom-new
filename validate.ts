import type { BuilderSettingsRecord, CategoryInput, CategoryPatch, HomeContentRecord, ProductInput, ProductPatch, ProductRecord, ProductSize, SettingsRecord, SizeKey, WrapOptionPatch } from './types.ts';
import type { BiOrNull, SocialLinks } from '../lib/types.ts';
import { LIMITS, SOCIAL_KEYS, isHttpsUrl } from '../lib/limits.ts';

export type Fields = Record<string, string>;
export type V<T> = { ok: true; value: T } | { ok: false; fields: Fields };

export const MAX_PRICE_LKR = 10_000_000;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PRICE_MODES = ['PRICE_SET', 'ASK_FOR_PRICE', 'PRICE_MAY_CHANGE'];
const AVAILABILITY = ['AVAILABLE', 'OUT_OF_STOCK'];
const VISIBILITY = ['draft', 'published', 'hidden', 'archived'];

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
export const clean = (s: string) => s.normalize('NFC').replace(CONTROL, '').trim();

type Obj = Record<string, unknown>;
export const isObj = (b: unknown): b is Obj => typeof b === 'object' && b !== null && !Array.isArray(b);

function rejectUnknown(o: Obj, allowed: string[], f: Fields) {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) f[k] = 'unknown_field';   // blocks mass assignment (e.g. code, id, visibility tricks)
}
function str(o: Obj, k: string, f: Fields, { min = 0, max = 200 } = {}): string | undefined {
  if (!(k in o)) return undefined;
  if (typeof o[k] !== 'string') { f[k] = 'must_be_text'; return undefined; }
  const v = clean(o[k] as string);
  if (v.length < min) f[k] = 'required'; else if (v.length > max) f[k] = 'too_long';
  return v;
}
function oneOf(o: Obj, k: string, list: string[], f: Fields): string | undefined {
  if (!(k in o)) return undefined;
  if (typeof o[k] !== 'string' || !list.includes(o[k] as string)) { f[k] = 'invalid_value'; return undefined; }
  return o[k] as string;
}
function bool(o: Obj, k: string, f: Fields): boolean | undefined {
  if (!(k in o)) return undefined;
  if (typeof o[k] !== 'boolean') { f[k] = 'must_be_true_or_false'; return undefined; }
  return o[k] as boolean;
}
function intIn(o: Obj, k: string, f: Fields, min: number, max: number, nullable = false): number | null | undefined {
  if (!(k in o)) return undefined;
  const v = o[k];
  if (v === null && nullable) return null;
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) { f[k] = 'invalid_number'; return undefined; }
  return v;
}
const fail = (fields: Fields): V<never> => ({ ok: false, fields });
export const parseId = (s: string): number | null => (/^[1-9][0-9]{0,15}$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : null);

export function validateEmail(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? e : null;
}


// ---- relations (extra categories / occasions / flower types / colours / sizes) ----
export const SIZE_KEYS: SizeKey[] = ['small', 'medium', 'large'];
function slugList(o: Obj, k: string, f: Fields): string[] | undefined {
  if (!(k in o)) return undefined;
  const v = o[k];
  if (!Array.isArray(v)) { f[k] = 'must_be_a_list'; return undefined; }
  if (v.length > 30) { f[k] = 'too_many'; return undefined; }
  const out: string[] = [];
  for (const x of v) { if (typeof x !== 'string' || !SLUG.test(x) || x.length > 80) { f[k] = 'invalid_slug'; return undefined; } if (!out.includes(x)) out.push(x); }
  return out;
}
function sizeList(o: Obj, f: Fields): ProductSize[] | undefined {
  if (!('sizes' in o)) return undefined;
  const v = o.sizes;
  if (!Array.isArray(v)) { f.sizes = 'must_be_a_list'; return undefined; }
  if (v.length > 3) { f.sizes = 'too_many'; return undefined; }
  const out: ProductSize[] = [], seen = new Set<string>();
  for (const raw of v) {
    if (!isObj(raw)) { f.sizes = 'invalid_value'; return undefined; }
    const sf: Fields = {};
    rejectUnknown(raw, ['size', 'priceMode', 'priceLkr', 'availability', 'noteSi', 'noteEn'], sf);
    const size = oneOf(raw, 'size', SIZE_KEYS, sf) as SizeKey | undefined;
    const priceMode = oneOf(raw, 'priceMode', PRICE_MODES, sf) ?? 'ASK_FOR_PRICE';
    const priceLkr = intIn(raw, 'priceLkr', sf, 1, MAX_PRICE_LKR, true) ?? null;
    const availability = oneOf(raw, 'availability', AVAILABILITY, sf) ?? 'AVAILABLE';
    const noteSi = str(raw, 'noteSi', sf, { max: 120 }) ?? '', noteEn = str(raw, 'noteEn', sf, { max: 120 }) ?? '';
    if (!size) sf.size = sf.size ?? 'required';
    priceRules(priceMode, priceLkr, sf);
    if (Object.keys(sf).length) { f.sizes = 'invalid_size_option:' + Object.entries(sf).map(([a, b]) => `${a}=${b}`).join(','); return undefined; }
    if (seen.has(size!)) { f.sizes = 'duplicate_size'; return undefined; }
    seen.add(size!); out.push({ size: size!, priceMode, priceLkr, availability, noteSi, noteEn });
  }
  return out.sort((a, b) => SIZE_KEYS.indexOf(a.size) - SIZE_KEYS.indexOf(b.size));
}

// ---- products ----
const PRODUCT_KEYS = ['slug', 'nameSi', 'nameEn', 'descriptionSi', 'descriptionEn', 'categorySlug', 'priceMode', 'priceLkr', 'availability', 'builderEligible', 'visibility',
  'additionalCategorySlugs', 'occasionSlugs', 'flowerTypeSlugs', 'colorSlugs', 'sizes', 'photoSize', 'isFeatured'];

function priceRules(mode: string | undefined, price: number | null | undefined, f: Fields) {
  if (mode === 'PRICE_SET') { if (price == null) f.priceLkr = 'price_required'; }
  else if (mode && price != null) f.priceLkr = 'price_not_allowed';   // an unknown price is never stored as a number/0
}

/** Sizes and the single product price are alternatives; the photo can only show a size that is offered. */
function relationRules(mode: string, price: number | null, sizes: ProductSize[], photoSize: SizeKey | null, f: Fields) {
  if (sizes.length > 0 && (mode !== 'ASK_FOR_PRICE' || price != null)) f.priceMode = 'sizes_have_own_prices';
  if (photoSize && !sizes.some(x => x.size === photoSize)) f.photoSize = 'photo_size_not_offered';
}

export function validateProductCreate(b: unknown): V<ProductInput> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {};
  rejectUnknown(b, ['codePrefix', ...PRODUCT_KEYS], f);
  const codePrefix = typeof b.codePrefix === 'string' && /^[A-Z]{3}$/.test(b.codePrefix) ? b.codePrefix : (f.codePrefix = 'three_capital_letters', '');
  const slug = str(b, 'slug', f, { min: 1, max: 80 });
  if (slug && !SLUG.test(slug)) f.slug = 'invalid_slug';
  const nameSi = str(b, 'nameSi', f, { min: 1, max: 120 }), nameEn = str(b, 'nameEn', f, { min: 1, max: 120 });
  const descriptionSi = str(b, 'descriptionSi', f, { max: 1000 }) ?? '', descriptionEn = str(b, 'descriptionEn', f, { max: 1000 }) ?? '';
  const categorySlug = str(b, 'categorySlug', f, { min: 1, max: 80 });
  const priceMode = oneOf(b, 'priceMode', PRICE_MODES, f) ?? 'ASK_FOR_PRICE';
  const priceLkr = intIn(b, 'priceLkr', f, 1, MAX_PRICE_LKR, true) ?? null;
  const availability = oneOf(b, 'availability', AVAILABILITY, f) ?? 'AVAILABLE';
  const builderEligible = bool(b, 'builderEligible', f) ?? false;
  const visibility = oneOf(b, 'visibility', VISIBILITY, f) ?? 'draft';
  for (const k of ['slug', 'nameSi', 'nameEn', 'categorySlug']) if (!(k in b)) f[k] = 'required';
  priceRules(priceMode, priceLkr, f);
  const additionalCategorySlugs = slugList(b, 'additionalCategorySlugs', f) ?? [], occasionSlugs = slugList(b, 'occasionSlugs', f) ?? [];
  const flowerTypeSlugs = slugList(b, 'flowerTypeSlugs', f) ?? [], colorSlugs = slugList(b, 'colorSlugs', f) ?? [];
  const sizes = sizeList(b, f) ?? [];
  const photoSize = 'photoSize' in b ? (b.photoSize === null ? null : (oneOf(b, 'photoSize', SIZE_KEYS, f) as SizeKey | undefined) ?? null) : null;
  const isFeatured = bool(b, 'isFeatured', f) ?? false;
  if (categorySlug && additionalCategorySlugs.includes(categorySlug)) f.additionalCategorySlugs = 'duplicate_main_category';
  relationRules(priceMode, priceLkr, sizes, photoSize, f);
  if (Object.keys(f).length) return fail(f);
  return { ok: true, value: { codePrefix, slug: slug!, nameSi: nameSi!, nameEn: nameEn!, descriptionSi, descriptionEn, categorySlug: categorySlug!, priceMode, priceLkr, availability, builderEligible, visibility,
    additionalCategorySlugs, occasionSlugs, flowerTypeSlugs, colorSlugs, sizes, photoSize, isFeatured } };
}

export function validateProductPatch(b: unknown, cur: ProductRecord): V<ProductPatch> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {};
  rejectUnknown(b, PRODUCT_KEYS, f);
  const p: ProductPatch = {};
  const slug = str(b, 'slug', f, { min: 1, max: 80 }); if (slug !== undefined) { if (!SLUG.test(slug)) f.slug = 'invalid_slug'; p.slug = slug; }
  const nameSi = str(b, 'nameSi', f, { min: 1, max: 120 }); if (nameSi !== undefined) p.nameSi = nameSi;
  const nameEn = str(b, 'nameEn', f, { min: 1, max: 120 }); if (nameEn !== undefined) p.nameEn = nameEn;
  const dSi = str(b, 'descriptionSi', f, { max: 1000 }); if (dSi !== undefined) p.descriptionSi = dSi;
  const dEn = str(b, 'descriptionEn', f, { max: 1000 }); if (dEn !== undefined) p.descriptionEn = dEn;
  const cat = str(b, 'categorySlug', f, { min: 1, max: 80 }); if (cat !== undefined) p.categorySlug = cat;
  const mode = oneOf(b, 'priceMode', PRICE_MODES, f); if (mode !== undefined) p.priceMode = mode;
  const price = intIn(b, 'priceLkr', f, 1, MAX_PRICE_LKR, true); if (price !== undefined) p.priceLkr = price;
  const av = oneOf(b, 'availability', AVAILABILITY, f); if (av !== undefined) p.availability = av;
  const be = bool(b, 'builderEligible', f); if (be !== undefined) p.builderEligible = be;
  const vis = oneOf(b, 'visibility', VISIBILITY, f); if (vis !== undefined) p.visibility = vis;
  const ac = slugList(b, 'additionalCategorySlugs', f); if (ac !== undefined) p.additionalCategorySlugs = ac;
  const oc = slugList(b, 'occasionSlugs', f); if (oc !== undefined) p.occasionSlugs = oc;
  const ft = slugList(b, 'flowerTypeSlugs', f); if (ft !== undefined) p.flowerTypeSlugs = ft;
  const co = slugList(b, 'colorSlugs', f); if (co !== undefined) p.colorSlugs = co;
  const sz = sizeList(b, f); if (sz !== undefined) p.sizes = sz;
  if ('photoSize' in b) { if (b.photoSize === null) p.photoSize = null; else { const ps = oneOf(b, 'photoSize', SIZE_KEYS, f) as SizeKey | undefined; if (ps !== undefined) p.photoSize = ps; } }
  const feat = bool(b, 'isFeatured', f); if (feat !== undefined) p.isFeatured = feat;
  if (Object.keys(b).length === 0) f.body = 'nothing_to_update';
  // consistency on the merged result: switching away from PRICE_SET clears the price automatically
  const mergedSizes = p.sizes ?? cur.sizes;
  if (p.sizes && p.sizes.length > 0 && !('priceMode' in b)) { p.priceMode = 'ASK_FOR_PRICE'; p.priceLkr = null; }   // sizes carry the prices now
  if (p.priceMode && p.priceMode !== 'PRICE_SET' && !('priceLkr' in b)) p.priceLkr = null;
  const mergedMode = p.priceMode ?? cur.priceMode;
  const mergedPrice = 'priceLkr' in p ? p.priceLkr : cur.priceLkr;
  if (mergedMode === 'PRICE_SET' && mergedPrice == null) f.priceLkr = 'price_required';
  if (mergedMode !== 'PRICE_SET' && mergedPrice != null) f.priceLkr = 'price_not_allowed';
  if (p.sizes && p.sizes.length === 0 && !('photoSize' in b)) p.photoSize = null;       // no sizes => no "photo shows size"
  const mergedPhoto = 'photoSize' in p ? p.photoSize! : cur.photoSize;
  relationRules(mergedMode, mergedPrice ?? null, mergedSizes, mergedPhoto ?? null, f);
  const mergedMain = p.categorySlug ?? cur.categorySlug, mergedExtra = p.additionalCategorySlugs ?? cur.additionalCategorySlugs;
  if (mergedExtra.includes(mergedMain)) f.additionalCategorySlugs = 'duplicate_main_category';
  if (Object.keys(f).length) return fail(f);
  return { ok: true, value: p };
}

// ---- categories / settings / wrap options ----
export function validateCategoryCreate(b: unknown): V<CategoryInput> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['slug', 'nameSi', 'nameEn', 'sortOrder'], f);
  const slug = str(b, 'slug', f, { min: 1, max: 80 }); if (slug && !SLUG.test(slug)) f.slug = 'invalid_slug';
  const nameSi = str(b, 'nameSi', f, { min: 1, max: 80 }), nameEn = str(b, 'nameEn', f, { min: 1, max: 80 });
  const sortOrder = intIn(b, 'sortOrder', f, 0, 10000) ?? 0;
  for (const k of ['slug', 'nameSi', 'nameEn']) if (!(k in b)) f[k] = 'required';
  return Object.keys(f).length ? fail(f) : { ok: true, value: { slug: slug!, nameSi: nameSi!, nameEn: nameEn!, sortOrder } };
}
export function validateCategoryPatch(b: unknown): V<CategoryPatch> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['nameSi', 'nameEn', 'sortOrder', 'isActive'], f);
  const p: CategoryPatch = {};
  const si = str(b, 'nameSi', f, { min: 1, max: 80 }); if (si !== undefined) p.nameSi = si;
  const en = str(b, 'nameEn', f, { min: 1, max: 80 }); if (en !== undefined) p.nameEn = en;
  const so = intIn(b, 'sortOrder', f, 0, 10000); if (so !== undefined && so !== null) p.sortOrder = so;
  const ia = bool(b, 'isActive', f); if (ia !== undefined) p.isActive = ia;
  if (!Object.keys(b).length) f.body = 'nothing_to_update';
  return Object.keys(f).length ? fail(f) : { ok: true, value: p };
}
/** Optional https link: absent / null / "" = none. Normalised through URL; no credentials; same rules as the database CHECK and the snapshot parser. */
function urlOpt(v: unknown, key: string, f: Fields): string | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') { f[key] = 'must_be_https_url'; return null; }
  try { const u = new URL(v.trim()); if (u.protocol !== 'https:' || u.username || u.password) throw new Error('x'); const out = u.toString(); if (!isHttpsUrl(out)) throw new Error('x'); return out; }
  catch { f[key] = 'must_be_https_url'; return null; }
}
/** Optional text in BOTH languages: null / absent / both blank = none; only one language filled = error (nothing is shown in one language only). */
function biOpt(v: unknown, key: string, max: number, f: Fields): BiOrNull {
  if (v === undefined || v === null) return null;
  if (!isObj(v) || (v.si !== undefined && typeof v.si !== 'string') || (v.en !== undefined && typeof v.en !== 'string')) { f[key] = 'must_be_text_pair'; return null; }
  for (const k of Object.keys(v)) if (k !== 'si' && k !== 'en') { f[key] = 'unknown_field'; return null; }
  const si = clean(typeof v.si === 'string' ? v.si : ''), en = clean(typeof v.en === 'string' ? v.en : '');
  if (!si && !en) return null;
  if (!si || !en) { f[key] = 'both_languages_required'; return null; }
  if (si.length > max || en.length > max) { f[key] = 'too_long'; return null; }
  return { si, en };
}
const numOr = (b: Obj, k: string, f: Fields, r: { min: number; max: number; def: number }): number => (k in b ? (intIn(b, k, f, r.min, r.max) ?? r.def) : r.def);

// PUT replaces the WHOLE record: whatever the form does not send becomes "not set". (The admin form always sends everything.)
export function validateSettings(b: unknown): V<SettingsRecord> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['whatsappDigits', 'hotline', 'email', 'facebookUrl', 'social', 'address', 'openingHours', 'deliveryAreas', 'mapUrl'], f);
  const wa = typeof b.whatsappDigits === 'string' ? b.whatsappDigits.replace(/[\s+-]/g, '') : '';
  if (!/^94[0-9]{9}$/.test(wa)) f.whatsappDigits = 'use_94_format_like_94761005744';
  let hotline: string | null = null;
  if (b.hotline != null && b.hotline !== '') { const h = typeof b.hotline === 'string' ? b.hotline.replace(/\s/g, '') : ''; if (/^[0-9]{9,10}$/.test(h)) hotline = h; else f.hotline = 'digits_only_9_or_10'; }
  let email: string | null = null;
  if (b.email != null && b.email !== '') { email = validateEmail(b.email); if (!email) f.email = 'invalid_email'; }
  const facebookUrl = urlOpt(b.facebookUrl, 'facebookUrl', f);
  const social = Object.fromEntries(SOCIAL_KEYS.map(k => [k, null])) as SocialLinks;
  if (b.social !== undefined && b.social !== null) {
    if (!isObj(b.social)) f.social = 'must_be_object';
    else {
      for (const k of Object.keys(b.social)) if (!(SOCIAL_KEYS as readonly string[]).includes(k)) f['social.' + k.slice(0, 30)] = 'unknown_field';
      for (const k of SOCIAL_KEYS) social[k] = urlOpt(b.social[k], 'social.' + k, f);
    }
  }
  const address = biOpt(b.address, 'address', LIMITS.address, f), openingHours = biOpt(b.openingHours, 'openingHours', LIMITS.openingHours, f), deliveryAreas = biOpt(b.deliveryAreas, 'deliveryAreas', LIMITS.deliveryAreas, f);
  const mapUrl = urlOpt(b.mapUrl, 'mapUrl', f);
  return Object.keys(f).length ? fail(f) : { ok: true, value: { whatsappDigits: wa, hotline, email, facebookUrl, social, address, openingHours, deliveryAreas, mapUrl } };
}

export function validateHomeContent(b: unknown): V<HomeContentRecord> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['heroEyebrow', 'heroTitle', 'heroHighlight', 'heroText', 'bannerText', 'featuredHeading', 'featuredCount'], f);
  const v: HomeContentRecord = {
    heroEyebrow: biOpt(b.heroEyebrow, 'heroEyebrow', LIMITS.heroEyebrow, f), heroTitle: biOpt(b.heroTitle, 'heroTitle', LIMITS.heroTitle, f), heroHighlight: biOpt(b.heroHighlight, 'heroHighlight', LIMITS.heroHighlight, f),
    heroText: biOpt(b.heroText, 'heroText', LIMITS.heroText, f), bannerText: biOpt(b.bannerText, 'bannerText', LIMITS.banner, f), featuredHeading: biOpt(b.featuredHeading, 'featuredHeading', LIMITS.featuredHeading, f),
    featuredCount: numOr(b, 'featuredCount', f, LIMITS.featuredCount),
  };
  return Object.keys(f).length ? fail(f) : { ok: true, value: v };
}

export function validateBuilderSettings(b: unknown): V<BuilderSettingsRecord> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['minItems', 'maxItems', 'maxPerItem', 'noteMaxLength', 'cardMessageEnabled', 'cardMessageMaxLength', 'estimateNote', 'inquiryDisclaimer'], f);
  const v: BuilderSettingsRecord = {
    minItems: numOr(b, 'minItems', f, LIMITS.minItems), maxItems: numOr(b, 'maxItems', f, LIMITS.maxItems), maxPerItem: numOr(b, 'maxPerItem', f, LIMITS.maxPerItem), noteMaxLength: numOr(b, 'noteMaxLength', f, LIMITS.noteMax),
    cardMessageEnabled: bool(b, 'cardMessageEnabled', f) ?? false, cardMessageMaxLength: numOr(b, 'cardMessageMaxLength', f, LIMITS.cardMax),
    estimateNote: biOpt(b.estimateNote, 'estimateNote', LIMITS.disclaimer, f), inquiryDisclaimer: biOpt(b.inquiryDisclaimer, 'inquiryDisclaimer', LIMITS.disclaimer, f),
  };
  if (!f.minItems && !f.maxItems && v.minItems > v.maxItems) f.minItems = 'above_max_items';
  if (!f.maxPerItem && !f.maxItems && v.maxPerItem > v.maxItems) f.maxPerItem = 'above_max_items';
  return Object.keys(f).length ? fail(f) : { ok: true, value: v };
}
export function validateWrapOption(b: unknown): V<WrapOptionPatch> {
  if (!isObj(b)) return fail({ body: 'must_be_object' });
  const f: Fields = {}; rejectUnknown(b, ['labelSi', 'labelEn', 'priceLkr', 'isActive'], f);
  const labelSi = str(b, 'labelSi', f, { min: 1, max: 80 }), labelEn = str(b, 'labelEn', f, { min: 1, max: 80 });
  const priceLkr = intIn(b, 'priceLkr', f, 0, MAX_PRICE_LKR, true);
  const isActive = bool(b, 'isActive', f);
  for (const k of ['labelSi', 'labelEn', 'priceLkr', 'isActive']) if (!(k in b)) f[k] = 'required';
  return Object.keys(f).length ? fail(f) : { ok: true, value: { labelSi: labelSi!, labelEn: labelEn!, priceLkr: priceLkr as number | null, isActive: isActive! } };
}
