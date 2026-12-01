import type { Product, TaxItem } from './types';
import { inCategory, type Criteria } from './filter';

// Pure helpers for the browse pages (no React): which pages exist, which filters a page fixes, which filter options are worth showing.

export type BrowseKind = 'category' | 'occasion' | 'flower-type' | 'rose-colour';
export const BROWSE_KINDS: BrowseKind[] = ['category', 'occasion', 'flower-type', 'rose-colour'];
export const browsePath = (kind: BrowseKind, slug: string) => `/${kind === 'rose-colour' ? 'rose-colours' : kind}/${slug}/`;

/** The filters a browse page fixes. The "rose colour collection" is simply: flower type roses + that colour. */
export function presetFor(kind: BrowseKind, slug: string): Partial<Criteria> {
  if (kind === 'category') return { category: slug };
  if (kind === 'occasion') return { occasion: slug };
  if (kind === 'flower-type') return { flowerType: slug };
  return { flowerType: 'roses', color: slug };
}

/** Does this product belong to the given reference-list value? (used for tile counts) */
export function inBrowse(p: Product, kind: BrowseKind, slug: string): boolean {
  if (kind === 'category') return inCategory(p, slug);
  if (kind === 'occasion') return p.occasionSlugs.includes(slug);
  if (kind === 'flower-type') return p.flowerTypeSlugs.includes(slug);
  return p.flowerTypeSlugs.includes('roses') && p.colorSlugs.includes(slug);
}
export const countIn = (products: Product[], kind: BrowseKind, slug: string) => products.filter(p => inBrowse(p, kind, slug)).length;

export type FacetOption = { slug: string; name: TaxItem['name']; count: number };
/** Options for a filter drop-down: only values that at least one product has (so no dead ends), plus the current choice. */
export function facetOptions(products: Product[], items: TaxItem[], has: (p: Product, slug: string) => boolean, current?: string | null): FacetOption[] {
  return items.map(i => ({ slug: i.slug, name: i.name, count: products.filter(p => has(p, i.slug)).length })).filter(o => o.count > 0 || o.slug === current);
}

/** Static export needs at least one path per dynamic route; an empty list gets one inert placeholder page. */
export const PLACEHOLDER_SLUG = 'none';
export const nonEmpty = (slugs: string[]): { slug: string }[] => (slugs.length ? slugs : [PLACEHOLDER_SLUG]).map(slug => ({ slug }));
