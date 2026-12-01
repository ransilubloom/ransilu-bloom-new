// Owner data export (T6). Pure functions: the API route adds the re-authentication, the audit entry and the download headers.
// CSV = one row per product for Excel / Google Sheets (UTF-8 with BOM so Sinhala shows correctly). JSON = everything the owner edits (no pictures: those are binary; `npm run export` writes them).
import type { BuilderSettingsRecord, CategoryRecord, HomeContentRecord, ImageRecord, ProductRecord, SettingsRecord, WrapOptionRecord } from './types.ts';

/** One CSV cell. Quotes when needed; a cell that a spreadsheet could read as a formula (= + - @ tab CR) gets a leading apostrophe (CSV injection). */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export const CSV_COLUMNS = ['code', 'slug', 'nameSi', 'nameEn', 'descriptionSi', 'descriptionEn', 'category', 'extraCategories', 'occasions', 'flowerTypes', 'colours', 'visibility', 'availability',
  'priceMode', 'priceLkr', 'sizes', 'photoSize', 'featured', 'builderEligible', 'updatedAt'] as const;

export function productsCsv(products: ProductRecord[]): string {
  const rows = products.map(p => [p.code, p.slug, p.nameSi, p.nameEn, p.descriptionSi, p.descriptionEn, p.categorySlug, p.additionalCategorySlugs.join(';'), p.occasionSlugs.join(';'), p.flowerTypeSlugs.join(';'), p.colorSlugs.join(';'),
    p.visibility, p.availability, p.priceMode, p.priceLkr ?? '',   // an unknown price is an EMPTY cell, never 0
    p.sizes.map(s => `${s.size}:${s.priceMode}:${s.priceLkr ?? ''}:${s.availability}`).join(';'), p.photoSize ?? '', p.isFeatured ? 'yes' : 'no', p.builderEligible ? 'yes' : 'no', p.updatedAt.toISOString()]);
  return '﻿' + [CSV_COLUMNS as readonly string[], ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export type ExportParts = { products: ProductRecord[]; categories: CategoryRecord[]; occasions: CategoryRecord[]; flowerTypes: CategoryRecord[]; colors: CategoryRecord[]; wrapOptions: WrapOptionRecord[];
  settings: SettingsRecord; home: HomeContentRecord; builder: BuilderSettingsRecord; images: ImageRecord[] };

export function exportJson(x: ExportParts, now: Date): string {
  const imagesOf = (id: number) => x.images.filter(i => i.productId === id).map(i => ({ file: i.key, altSi: i.altSi, altEn: i.altEn, order: i.sortOrder, primary: i.isPrimary, width: i.width, height: i.height, bytes: i.byteSize }));
  return JSON.stringify({ exportedAt: now.toISOString(), note: 'Picture files are not included (use `npm run export` for those).',
    products: x.products.map(p => ({ ...p, updatedAt: p.updatedAt.toISOString(), images: imagesOf(p.id) })), categories: x.categories, occasions: x.occasions, flowerTypes: x.flowerTypes, colors: x.colors,
    wrapOptions: x.wrapOptions, settings: x.settings, homeContent: x.home, builderSettings: x.builder }, null, 2);
}
