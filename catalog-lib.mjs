// Builds the catalogue JSON used by the website. Pure functions (no network) so tests can call them.
//  - initialCatalog(): the real structure only (9 categories, occasions, types, colours, default wrap labels) and ZERO products.
//  - sampleCatalog():  clearly marked SAMPLE products + sample photos, for designing/testing the site. Never for production.
import { readFileSync } from 'node:fs';
import { DEFAULT_BUILDER, DEFAULT_HOME, DEFAULT_SETTINGS } from '../lib/catalog.ts';

const ref = JSON.parse(readFileSync(new URL('../data/reference-data.json', import.meta.url), 'utf8'));
const tax = list => list.map(x => ({ slug: x.slug, name: { si: x.si, en: x.en }, sortOrder: x.sortOrder }));
const WRAPS = [['simple', 'සරල ඔතනය', 'Simple wrap'], ['premium', 'විශේෂ ඔතනය', 'Premium wrap'], ['ribbon', 'රිබන්', 'Ribbon'], ['card', 'සුබ පැතුම් පත', 'Greeting card'], ['discuss', 'WhatsApp හරහා සාකච්ඡා කරමු', 'Discuss on WhatsApp']];

export function initialCatalog() {
  return {
    version: 1, generatedAt: '', products: [],
    categories: tax(ref.categories), occasions: tax(ref.occasions), flowerTypes: tax(ref.flowerTypes), colors: tax(ref.colors),
    wrapOptions: WRAPS.map(([id, si, en]) => ({ id, label: { si, en }, priceLkr: null })), settings: structuredClone(DEFAULT_SETTINGS), home: { ...DEFAULT_HOME }, builder: { ...DEFAULT_BUILDER }, slugRedirects: [],
  };
}

const COLOR_HEX = { red: '#c0392b', pink: '#e58fb0', white: '#f4efe9', yellow: '#f1c40f', peach: '#f6b78f', orange: '#e67e22', purple: '#8e5ab5', cream: '#efe3c8' };
export const sampleSvg = (name, hex) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="Sample picture - ${name.replace(/[<>&"']/g, '')}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbeff2"/><stop offset="1" stop-color="#ead7e3"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="270" r="120" fill="${hex}" opacity=".85"/><circle cx="300" cy="270" r="48" fill="#fff" opacity=".6"/>
<text x="300" y="470" font-family="sans-serif" font-size="46" font-weight="700" text-anchor="middle" fill="#85435c">SAMPLE · නියැදි</text>
<text x="300" y="520" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#85435c">not a real product photo</text></svg>`;

const P = (code, slug, en, si, cat, over = {}) => ({
  code, slug, name: { en: `${en} (Sample)`, si: `${si} (නියැදි)` }, description: { en: 'Sample item for testing the website. Not a real product.', si: 'වෙබ් අඩවිය පරීක්ෂා කිරීමට නියැදි අයිතමයක්. සැබෑ නිෂ්පාදනයක් නොවේ.' },
  categorySlug: cat, extraCategorySlugs: [], occasionSlugs: [], flowerTypeSlugs: [], colorSlugs: [], priceMode: 'ASK_FOR_PRICE', priceLkr: null, availability: 'AVAILABLE',
  sizes: [], photoSize: null, featured: false, builderEligible: true, images: [], isSample: true, ...over,
});
const sz = (size, priceLkr, extra = {}) => ({ size, priceMode: priceLkr == null ? 'ASK_FOR_PRICE' : 'PRICE_SET', priceLkr: priceLkr ?? null, availability: 'AVAILABLE', note: { si: '', en: '' }, ...extra });

export function sampleProducts() {
  return [
    P('RBN-ROS-0001', 'classic-red-roses', 'Classic Red Roses', 'සම්භාව්‍ය රතු රෝස', 'single-flowers-bunches', { priceMode: 'PRICE_SET', priceLkr: 1500, flowerTypeSlugs: ['roses'], colorSlugs: ['red'], occasionSlugs: ['love-romance', 'anniversary'] }),
    P('RBN-BOQ-0001', 'soft-pink-bouquet', 'Soft Pink Bouquet', 'ලා රෝස මල් කළඹ', 'flower-bouquets', { priceMode: 'PRICE_SET', priceLkr: 4500, flowerTypeSlugs: ['roses'], colorSlugs: ['pink'], occasionSlugs: ['birthday', 'thank-you'], featured: true }),
    P('RBN-LIL-0001', 'white-lily', 'White Lily', 'සුදු ලිලී', 'single-flowers-bunches', { priceMode: 'PRICE_SET', priceLkr: 1800, flowerTypeSlugs: ['lilies'], colorSlugs: ['white'], occasionSlugs: ['sympathy', 'get-well-soon'], extraCategorySlugs: ['sympathy-condolence'] }),
    P('RBN-MIX-0001', 'seasonal-mix', 'Seasonal Mix', 'කාලීන මිශ්‍ර මල්', 'seasonal-special', { priceMode: 'PRICE_MAY_CHANGE', flowerTypeSlugs: ['mixed-flowers'] }),
    P('RBN-ORC-0001', 'orchid-stem', 'Orchid Stem', 'ඕකිඩ් දණ්ඩ', 'flower-arrangements', { availability: 'OUT_OF_STOCK', flowerTypeSlugs: ['orchids'], colorSlugs: ['purple'] }),
    P('RBN-SMP-0001', 'sized-red-rose-bouquet', 'Red Rose Bouquet', 'රතු රෝස කළඹ', 'flower-bouquets', {
      flowerTypeSlugs: ['roses'], colorSlugs: ['red'], occasionSlugs: ['birthday', 'anniversary', 'love-romance'], extraCategorySlugs: ['seasonal-special'], featured: true, photoSize: 'medium',
      sizes: [sz('small', 3500, { note: { si: 'රෝස 6ක්', en: '6 roses' } }), sz('medium', null, { note: { si: 'රෝස 12ක්', en: '12 roses' } }), sz('large', 9500, { note: { si: 'රෝස 24ක්', en: '24 roses' } })] }),
    P('RBN-SMP-0002', 'sized-yellow-rose-bouquet', 'Yellow Rose Bouquet', 'කහ රෝස කළඹ', 'flower-bouquets', { flowerTypeSlugs: ['roses'], colorSlugs: ['yellow'], occasionSlugs: ['congratulations', 'thank-you'], photoSize: 'small',
      sizes: [sz('small', 3200), sz('large', 8800, { availability: 'OUT_OF_STOCK' })] }),
    P('RBN-SMP-0003', 'peach-rose-bouquet', 'Peach Rose Bouquet', 'පීච් රෝස කළඹ', 'flower-bouquets', { flowerTypeSlugs: ['roses'], colorSlugs: ['peach'], priceMode: 'PRICE_SET', priceLkr: 5200, occasionSlugs: ['new-baby'] }),
    P('RBN-SMP-0004', 'gerbera-bouquet', 'Gerbera Bouquet', 'ජර්බෙරා කළඹ', 'flower-bouquets', { flowerTypeSlugs: ['gerbera'], colorSlugs: ['orange', 'yellow'], priceMode: 'PRICE_SET', priceLkr: 4100, occasionSlugs: ['graduation', 'congratulations'] }),
    P('RBN-SMP-0005', 'heart-flower-box', 'Heart Flower Box', 'හදවත් හැඩැති මල් පෙට්ටිය', 'flower-arrangements', { flowerTypeSlugs: ['roses'], colorSlugs: ['pink', 'red'], priceMode: 'PRICE_SET', priceLkr: 7800, occasionSlugs: ['love-romance'], featured: true }),
    P('RBN-SMP-0006', 'bridal-bouquet', 'Bridal Bouquet', 'මනාලි මල් කළඹ', 'wedding-event-flowers', { flowerTypeSlugs: ['roses', 'mixed-flowers'], colorSlugs: ['white', 'cream'], occasionSlugs: ['wedding'], builderEligible: false }),
    P('RBN-SMP-0007', 'sympathy-wreath', 'Sympathy Wreath', 'ශෝක මල් මාලය', 'sympathy-condolence', { flowerTypeSlugs: ['chrysanthemums', 'lilies'], colorSlugs: ['white'], occasionSlugs: ['sympathy'], builderEligible: false }),
    P('RBN-SMP-0008', 'flowers-and-chocolates', 'Flowers & Chocolates', 'මල් සහ චොකලට්', 'gift-sets-hampers', { flowerTypeSlugs: ['mixed-flowers'], colorSlugs: ['pink'], occasionSlugs: ['birthday', 'anniversary'] }),
    P('RBN-SMP-0009', 'jasmine-garland', 'Jasmine Garland', 'සම්පන් මල් මාලය', 'garlands-traditional', { flowerTypeSlugs: ['mixed-flowers'], colorSlugs: ['white'], occasionSlugs: ['religious-cultural', 'wedding'], priceMode: 'PRICE_SET', priceLkr: 900 }),
    P('RBN-SMP-0010', 'custom-bouquet-request', 'Custom Bouquet', 'ඔබේ අදහසට කළඹක්', 'custom-orders', { occasionSlugs: ['birthday'], builderEligible: false }),
  ];
}

export function sampleCatalog() {
  const c = initialCatalog();
  c.products = sampleProducts();
  c.generatedAt = '2026-01-01T00:00:00.000Z';
  return c;
}

/** Sample photos: one SVG per sample product that has a single main colour. Returns { 'file.svg': '<svg…>' } and wires `images` into the products. */
export function attachSampleImages(c) {
  const files = {};
  for (const p of c.products) {
    if (!p.isSample) continue;
    const hex = COLOR_HEX[p.colorSlugs[0]] ?? '#d9a6bd', file = `${p.slug}.svg`;
    files[file] = sampleSvg(p.name.en, hex);
    p.images = [{ src: `/sample/${file}`, alt: { si: `${p.name.si} — නියැදි පින්තූරය`, en: `${p.name.en} — sample picture` } }];
  }
  return files;
}

export const catalogModuleSource = (c, source) =>
  `// GENERATED by scripts/catalog.mjs (${source}). Do not edit by hand; it is replaced on every \`npm run catalog:*\` / build.\n` +
  `export const CATALOG_JSON: unknown = ${JSON.stringify(c, null, 1)};\n`;
