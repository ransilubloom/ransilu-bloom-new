import type { Availability, Bi, BiOrNull, BuilderSettings, Catalog, HomeContent, PriceMode, Product, ProductImage, SiteSettings, SlugRedirect, SizeKey, SizeOption, SocialLinks, TaxItem, WrapOption } from './types';
import { LIMITS, SOCIAL_KEYS, biOk, isHttpsUrl } from './limits.ts';

// Strict parser for the public catalogue snapshot. Everything that reaches the public website passes through here:
// malformed data stops the build instead of being "fixed" or guessed. Unknown fields are dropped (never leaked on).
// NOTE: only `import type` above, so the admin server can import this file directly.

export const SIZE_KEYS: SizeKey[] = ['small', 'medium', 'large'];
const MODES: PriceMode[] = ['PRICE_SET', 'ASK_FOR_PRICE', 'PRICE_MAY_CHANGE'];
const AVAIL: Availability[] = ['AVAILABLE', 'OUT_OF_STOCK'];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CODE = /^RBN-[A-Z]{3}-[0-9]{4,}$/;
const MAX_PRICE = 10_000_000;
const MAX_IMAGES = 3;   // owner rule: 1 to 3 real photos per product
const IMG_SRC = /^(\/|https:\/\/)[A-Za-z0-9._~:/?#@!$&()*+,;=%-]*$/;
const okSrc = (v: unknown): v is string => typeof v === 'string' && IMG_SRC.test(v) && !v.includes('..') && !v.startsWith('//');

const NO_SOCIAL: SocialLinks = { instagram: null, tiktok: null, youtube: null, telegram: null, x: null, linkedin: null, pinterest: null, googleBusiness: null };
export const DEFAULT_SETTINGS: SiteSettings = { whatsappDigits: '94761005744', hotline: '0769734153', email: 'ransilubloom@gmail.com', facebookUrl: 'https://www.facebook.com/share/1E4bLoYQsp/',
  social: { ...NO_SOCIAL }, address: null, openingHours: null, deliveryAreas: null, mapUrl: null };
export const DEFAULT_HOME: HomeContent = { heroEyebrow: null, heroTitle: null, heroHighlight: null, heroText: null, bannerText: null, featuredHeading: null, featuredCount: LIMITS.featuredCount.def };
export const DEFAULT_BUILDER: BuilderSettings = { minItems: LIMITS.minItems.def, maxItems: LIMITS.maxItems.def, maxPerItem: LIMITS.maxPerItem.def, noteMaxLength: LIMITS.noteMax.def,
  cardMessageEnabled: false, cardMessageMaxLength: LIMITS.cardMax.def, estimateNote: null, inquiryDisclaimer: null };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function emptyCatalog(): Catalog {
  return { version: 1, generatedAt: '', products: [], categories: [], occasions: [], flowerTypes: [], colors: [], wrapOptions: [], settings: { ...DEFAULT_SETTINGS, social: { ...NO_SOCIAL } }, home: { ...DEFAULT_HOME }, builder: { ...DEFAULT_BUILDER }, slugRedirects: [] };
}

export function parseCatalog(input: unknown): Catalog {
  const errs: string[] = [];
  const bad = (m: string) => { if (errs.length < 25) errs.push(m); };
  if (!isObj(input)) throw new Error('Invalid catalogue: not an object');
  if (input.version !== 1) bad('version must be 1');

  const bi = (v: unknown, where: string, allowEmpty = false): Bi => {
    if (!isObj(v) || typeof v.si !== 'string' || typeof v.en !== 'string') { bad(`${where}: needs si and en text`); return { si: '', en: '' }; }
    if (!allowEmpty && (!v.si.trim() || !v.en.trim())) bad(`${where}: si and en must not be empty`);
    return { si: v.si, en: v.en };
  };
  const int = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
  const tax = (v: unknown, where: string): TaxItem[] => {
    if (!Array.isArray(v)) { bad(`${where}: must be a list`); return []; }
    const seen = new Set<string>(), out: TaxItem[] = [];
    for (const [i, x] of v.entries()) {
      if (!isObj(x) || typeof x.slug !== 'string' || !SLUG.test(x.slug)) { bad(`${where}[${i}]: bad slug`); continue; }
      if (seen.has(x.slug)) { bad(`${where}: duplicate slug ${x.slug}`); continue; }
      seen.add(x.slug);
      if (!int(x.sortOrder, 0, 100000)) bad(`${where}.${x.slug}: bad sortOrder`);
      let image: ProductImage | undefined;
      if (x.image !== undefined && x.image !== null) {
        if (!isObj(x.image) || !okSrc(x.image.src)) bad(`${where}.${x.slug}: bad image address`);
        else image = { src: x.image.src, alt: bi(x.image.alt, `${where}.${x.slug}.image alt`) };
      }
      out.push({ slug: x.slug, name: bi(x.name, `${where}.${x.slug}.name`), sortOrder: Number(x.sortOrder) || 0, ...(image ? { image } : {}) });
    }
    return out;
  };
  const categories = tax(input.categories, 'categories'), occasions = tax(input.occasions, 'occasions'), flowerTypes = tax(input.flowerTypes, 'flowerTypes'), colors = tax(input.colors, 'colors');
  const has = (list: TaxItem[], slug: string) => list.some(x => x.slug === slug);

  const wrapOptions: WrapOption[] = [];
  if (!Array.isArray(input.wrapOptions)) bad('wrapOptions: must be a list');
  else for (const [i, w] of input.wrapOptions.entries()) {
    if (!isObj(w) || typeof w.id !== 'string' || !SLUG.test(w.id)) { bad(`wrapOptions[${i}]: bad id`); continue; }
    if (w.priceLkr !== null && !int(w.priceLkr, 0, MAX_PRICE)) bad(`wrapOptions.${w.id}: bad price`);
    wrapOptions.push({ id: w.id, label: bi(w.label, `wrapOptions.${w.id}.label`), priceLkr: w.priceLkr === null ? null : Number(w.priceLkr) });
  }

  // An optional text pair: missing/null = none; otherwise BOTH languages must be filled (nothing is shown in one language only).
  const biOpt = (v: unknown, where: string, max: number): BiOrNull => {
    if (v === undefined || v === null) return null;
    if (!isObj(v) || typeof v.si !== 'string' || typeof v.en !== 'string') { bad(`${where}: needs si and en text, or null`); return null; }
    const x = { si: v.si, en: v.en };
    if (!biOk(x, max)) { bad(`${where}: si and en must both be filled (max ${max} characters, no control characters)`); return null; }
    return x;
  };
  const urlOpt = (v: unknown, where: string): string | null => {
    if (v === undefined || v === null) return null;
    if (!isHttpsUrl(v)) { bad(`${where}: must be an https link`); return null; }
    return v;
  };
  const intIn = (v: unknown, r: { min: number; max: number }, where: string, def: number): number => {
    if (v === undefined) return def;    // an older snapshot without this field = the default
    if (!int(v, r.min, r.max)) { bad(`${where}: whole number ${r.min}-${r.max}`); return def; }
    return v as number;
  };

  let settings: SiteSettings = { ...DEFAULT_SETTINGS, social: { ...NO_SOCIAL } };
  if (!isObj(input.settings)) bad('settings: missing');
  else {
    const s = input.settings;
    if (typeof s.whatsappDigits !== 'string' || !/^94[0-9]{9}$/.test(s.whatsappDigits)) bad('settings.whatsappDigits: must be 94 + 9 digits');
    if (s.hotline != null && (typeof s.hotline !== 'string' || !/^[0-9]{9,10}$/.test(s.hotline))) bad('settings.hotline: 9-10 digits');
    if (s.email != null && (typeof s.email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email))) bad('settings.email: invalid');
    if (s.facebookUrl != null && (typeof s.facebookUrl !== 'string' || !/^https:\/\/[^\s"'<>]+$/.test(s.facebookUrl))) bad('settings.facebookUrl: must be https');
    // New in T5. A snapshot written before T5 has none of these fields: that means "not set" (never an error). A field that IS present must be valid.
    const social = { ...NO_SOCIAL };
    if (s.social !== undefined && !isObj(s.social)) bad('settings.social: must be an object');
    else if (isObj(s.social)) {
      for (const k of Object.keys(s.social)) if (!(SOCIAL_KEYS as readonly string[]).includes(k)) bad(`settings.social.${k.slice(0, 30)}: unknown network`);
      for (const k of SOCIAL_KEYS) social[k] = urlOpt(s.social[k], `settings.social.${k}`);
    }
    settings = { whatsappDigits: String(s.whatsappDigits), hotline: (s.hotline as string | null) ?? null, email: (s.email as string | null) ?? null, facebookUrl: (s.facebookUrl as string | null) ?? null,
      social, address: biOpt(s.address, 'settings.address', LIMITS.address), openingHours: biOpt(s.openingHours, 'settings.openingHours', LIMITS.openingHours),
      deliveryAreas: biOpt(s.deliveryAreas, 'settings.deliveryAreas', LIMITS.deliveryAreas), mapUrl: urlOpt(s.mapUrl, 'settings.mapUrl') };
  }

  let home: HomeContent = { ...DEFAULT_HOME };
  if (input.home !== undefined) {
    if (!isObj(input.home)) bad('home: must be an object');
    else {
      const h = input.home;
      home = { heroEyebrow: biOpt(h.heroEyebrow, 'home.heroEyebrow', LIMITS.heroEyebrow), heroTitle: biOpt(h.heroTitle, 'home.heroTitle', LIMITS.heroTitle), heroHighlight: biOpt(h.heroHighlight, 'home.heroHighlight', LIMITS.heroHighlight),
        heroText: biOpt(h.heroText, 'home.heroText', LIMITS.heroText), bannerText: biOpt(h.bannerText, 'home.bannerText', LIMITS.banner), featuredHeading: biOpt(h.featuredHeading, 'home.featuredHeading', LIMITS.featuredHeading),
        featuredCount: intIn(h.featuredCount, LIMITS.featuredCount, 'home.featuredCount', DEFAULT_HOME.featuredCount) };
    }
  }

  let builder: BuilderSettings = { ...DEFAULT_BUILDER };
  if (input.builder !== undefined) {
    if (!isObj(input.builder)) bad('builder: must be an object');
    else {
      const b = input.builder;
      if (b.cardMessageEnabled !== undefined && typeof b.cardMessageEnabled !== 'boolean') bad('builder.cardMessageEnabled: true or false');
      builder = { minItems: intIn(b.minItems, LIMITS.minItems, 'builder.minItems', DEFAULT_BUILDER.minItems), maxItems: intIn(b.maxItems, LIMITS.maxItems, 'builder.maxItems', DEFAULT_BUILDER.maxItems),
        maxPerItem: intIn(b.maxPerItem, LIMITS.maxPerItem, 'builder.maxPerItem', DEFAULT_BUILDER.maxPerItem), noteMaxLength: intIn(b.noteMaxLength, LIMITS.noteMax, 'builder.noteMaxLength', DEFAULT_BUILDER.noteMaxLength),
        cardMessageEnabled: b.cardMessageEnabled === true, cardMessageMaxLength: intIn(b.cardMessageMaxLength, LIMITS.cardMax, 'builder.cardMessageMaxLength', DEFAULT_BUILDER.cardMessageMaxLength),
        estimateNote: biOpt(b.estimateNote, 'builder.estimateNote', LIMITS.disclaimer), inquiryDisclaimer: biOpt(b.inquiryDisclaimer, 'builder.inquiryDisclaimer', LIMITS.disclaimer) };
      if (builder.minItems > builder.maxItems) bad('builder: minItems must not be above maxItems');
      if (builder.maxPerItem > builder.maxItems) bad('builder: maxPerItem must not be above maxItems');
    }
  }

  const priceOk = (mode: unknown, price: unknown, where: string) => {
    if (!MODES.includes(mode as PriceMode)) { bad(`${where}: bad price mode`); return; }
    if (mode === 'PRICE_SET') { if (!int(price, 1, MAX_PRICE)) bad(`${where}: PRICE_SET needs a whole-number price above 0`); }
    else if (price !== null) bad(`${where}: price must be null unless PRICE_SET`);
  };
  const slugList = (v: unknown, known: TaxItem[], where: string): string[] => {
    if (!Array.isArray(v)) { bad(`${where}: must be a list`); return []; }
    const out: string[] = [];
    for (const x of v) { if (typeof x !== 'string' || !has(known, x)) bad(`${where}: unknown value ${String(x).slice(0, 40)}`); else if (!out.includes(x)) out.push(x); }
    return out;
  };

  const products: Product[] = [];
  if (!Array.isArray(input.products)) bad('products: must be a list');
  else {
    const codes = new Set<string>(), slugs = new Set<string>();
    for (const [i, p] of input.products.entries()) {
      if (!isObj(p)) { bad(`products[${i}]: not an object`); continue; }
      const w = `product ${typeof p.code === 'string' ? p.code : '#' + i}`;
      if (typeof p.code !== 'string' || !CODE.test(p.code)) { bad(`${w}: bad code`); continue; }
      if (typeof p.slug !== 'string' || !SLUG.test(p.slug)) { bad(`${w}: bad slug`); continue; }
      if (codes.has(p.code)) bad(`${w}: duplicate code`); if (slugs.has(p.slug)) bad(`${w}: duplicate slug`);
      codes.add(p.code); slugs.add(p.slug);
      if (p.visibility !== undefined && p.visibility !== 'published') bad(`${w}: only published products may be in the public catalogue`);
      const name = bi(p.name, `${w}.name`), description = bi(p.description, `${w}.description`, true);
      const categorySlug = String(p.categorySlug);
      const mainCat = categories.find(c => c.slug === categorySlug);
      if (!mainCat) bad(`${w}: main category ${categorySlug.slice(0, 40)} is not an active category`);
      const extra = slugList(p.extraCategorySlugs, categories, `${w}.extraCategorySlugs`);
      if (extra.includes(categorySlug)) bad(`${w}: main category repeated as extra`);
      const occ = slugList(p.occasionSlugs, occasions, `${w}.occasionSlugs`), ft = slugList(p.flowerTypeSlugs, flowerTypes, `${w}.flowerTypeSlugs`), col = slugList(p.colorSlugs, colors, `${w}.colorSlugs`);
      priceOk(p.priceMode, p.priceLkr, w);
      if (!AVAIL.includes(p.availability as Availability)) bad(`${w}: bad availability`);
      if (typeof p.builderEligible !== 'boolean' || typeof p.featured !== 'boolean') bad(`${w}: builderEligible/featured must be true/false`);

      const sizes: SizeOption[] = [];
      if (!Array.isArray(p.sizes) || p.sizes.length > 3) bad(`${w}: sizes must be a list of at most 3`);
      else for (const s of p.sizes) {
        if (!isObj(s) || !SIZE_KEYS.includes(s.size as SizeKey)) { bad(`${w}: unknown size`); continue; }
        if (sizes.some(x => x.size === s.size)) { bad(`${w}: size ${s.size} twice`); continue; }
        priceOk(s.priceMode, s.priceLkr, `${w}.${s.size}`);
        if (!AVAIL.includes(s.availability as Availability)) bad(`${w}.${s.size}: bad availability`);
        sizes.push({ size: s.size as SizeKey, priceMode: s.priceMode as PriceMode, priceLkr: s.priceLkr === null ? null : Number(s.priceLkr), availability: s.availability as Availability, note: bi(s.note, `${w}.${s.size}.note`, true) });
      }
      sizes.sort((a, b) => SIZE_KEYS.indexOf(a.size) - SIZE_KEYS.indexOf(b.size));
      if (sizes.length > 0 && (p.priceMode !== 'ASK_FOR_PRICE' || p.priceLkr !== null)) bad(`${w}: with sizes the single price must be unused`);
      const photoSize = p.photoSize === null || p.photoSize === undefined ? null : (p.photoSize as SizeKey);
      if (photoSize !== null && !sizes.some(x => x.size === photoSize)) bad(`${w}: photoSize is not an offered size`);

      const images: ProductImage[] = [];
      if (!Array.isArray(p.images) || p.images.length > MAX_IMAGES) bad(`${w}: images must be a list of at most ${MAX_IMAGES}`);
      else for (const im of p.images) {
        if (!isObj(im) || !okSrc(im.src)) { bad(`${w}: bad image address`); continue; }
        images.push({ src: im.src, alt: bi(im.alt, `${w}.image alt`) });
      }
      products.push({
        code: p.code, slug: p.slug, name, description, category: mainCat?.name ?? { si: '', en: '' }, categorySlug,
        extraCategorySlugs: extra, occasionSlugs: occ, flowerTypeSlugs: ft, colorSlugs: col,
        priceMode: p.priceMode as PriceMode, priceLkr: p.priceLkr === null ? null : Number(p.priceLkr), availability: p.availability as Availability,
        builderEligible: p.builderEligible === true, visibility: 'published', sizes, photoSize, featured: p.featured === true, images,
        ...(p.isSample === true ? { isSample: true } : {}),
      });
    }
  }
  // Slug redirects (T7, X8). Strict: an old address must not be a live product address, must be listed once, and must lead to a published product.
  const slugRedirects: SlugRedirect[] = [];
  if (input.slugRedirects !== undefined) {
    if (!Array.isArray(input.slugRedirects)) bad('slugRedirects: must be a list');
    else {
      const live = new Set(products.map(p => p.slug)), seenFrom = new Set<string>();
      for (const [i, r] of input.slugRedirects.entries()) {
        if (!isObj(r) || typeof r.from !== 'string' || typeof r.to !== 'string' || !SLUG.test(r.from) || !SLUG.test(r.to)) { bad(`slugRedirects[${i}]: needs from and to (valid slugs)`); continue; }
        if (live.has(r.from)) { bad(`slugRedirects: ${r.from} is a live product address`); continue; }
        if (!live.has(r.to)) { bad(`slugRedirects: ${r.from} leads to ${r.to}, which is not a published product`); continue; }
        if (seenFrom.has(r.from)) { bad(`slugRedirects: duplicate ${r.from}`); continue; }
        seenFrom.add(r.from); slugRedirects.push({ from: r.from, to: r.to });
      }
    }
  }
  if (errs.length) throw new Error('Invalid catalogue: ' + errs.join('; '));
  return { version: 1, generatedAt: typeof input.generatedAt === 'string' ? input.generatedAt : '', products, categories, occasions, flowerTypes, colors, wrapOptions, settings, home, builder, slugRedirects };
}

/** The plain JSON form (what is written to catalog.json / data/catalog.ts): products without derived or internal fields. */
export function catalogToJson(c: Catalog): unknown {
  return {
    version: 1, generatedAt: c.generatedAt,
    products: c.products.map(p => ({
      code: p.code, slug: p.slug, name: p.name, description: p.description, categorySlug: p.categorySlug, extraCategorySlugs: p.extraCategorySlugs,
      occasionSlugs: p.occasionSlugs, flowerTypeSlugs: p.flowerTypeSlugs, colorSlugs: p.colorSlugs, priceMode: p.priceMode, priceLkr: p.priceLkr, availability: p.availability,
      sizes: p.sizes, photoSize: p.photoSize, featured: p.featured, builderEligible: p.builderEligible, images: p.images ?? [], ...(p.isSample ? { isSample: true } : {}),
    })),
    categories: c.categories, occasions: c.occasions, flowerTypes: c.flowerTypes, colors: c.colors, wrapOptions: c.wrapOptions, settings: c.settings, home: c.home, builder: c.builder, slugRedirects: c.slugRedirects,
  };
}
