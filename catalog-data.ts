import { CATALOG_JSON } from '../data/catalog';
import { parseCatalog } from './catalog';

// The one place the website reads its data from: data/catalog.ts, written by `npm run catalog:*` (see scripts/catalog.mjs).
// Parsed strictly at build time: a malformed catalogue fails the build, so bad data never reaches the public site.
export const CATALOG = parseCatalog(CATALOG_JSON);
