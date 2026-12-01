import { CATALOG } from './catalog-data';
import type { Product, TaxItem, WrapOption } from './types';

export const PRODUCTS: Product[] = CATALOG.products;           // every entry is already published (the parser rejects anything else)
export const getPublicProducts = (): Product[] => PRODUCTS.filter(p => p.visibility === 'published');
export const getProductBySlug = (slug: string): Product | undefined => getPublicProducts().find(p => p.slug === slug);

const bySort = (a: TaxItem, b: TaxItem) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug);
export const CATEGORIES: TaxItem[] = [...CATALOG.categories].sort(bySort);
export const OCCASIONS: TaxItem[] = [...CATALOG.occasions].sort(bySort);
export const FLOWER_TYPES: TaxItem[] = [...CATALOG.flowerTypes].sort(bySort);
export const COLORS: TaxItem[] = [...CATALOG.colors].sort(bySort);
// Option prices are null until the owner sets them (no invented prices).
export const WRAP_OPTIONS: WrapOption[] = CATALOG.wrapOptions;
export const HAS_SAMPLE_DATA = PRODUCTS.some(p => p.isSample);
