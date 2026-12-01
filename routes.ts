// Which pages the static site has (replaces Next.js generateStaticParams). Only published products and active reference data.
// Every page exists twice: /si/... and /en/... (Owner decision P1). `rest` is the path without the language, `path` is the real URL path.
import { CATEGORIES, COLORS, FLOWER_TYPES, OCCASIONS, getPublicProducts } from '../lib/products';
import { CATALOG } from '../lib/catalog-data';
import { browsePath, nonEmpty, type BrowseKind } from '../lib/browse';
import { LANGS, langPath } from '../lib/lang-path';
import type { Lang } from '../lib/types';

type Base = { lang: Lang; path: string; rest: string };
export type Route =
  | ({ kind: 'home' } & Base)
  | ({ kind: 'flowers' } & Base)
  | ({ kind: 'gallery' } & Base)
  | ({ kind: 'contact' } & Base)
  | ({ kind: 'privacy' } & Base)
  | ({ kind: 'terms' } & Base)
  | ({ kind: 'browse'; browse: BrowseKind; slug: string } & Base)
  | ({ kind: 'product'; slug: string } & Base)
  | ({ kind: 'redirect'; to: string } & Base)   // old product address -> `to` (neutral path of the product's current page), T7 / X8
  | ({ kind: 'maintenance' } & Base)
  | ({ kind: 'notfound' } & Base);

/** The error page of one language. Its language switch leads to the home page of the other language (the missing page may not exist there). */
export const notFoundRoute = (lang: Lang): Route => ({ kind: 'notfound', lang, rest: '/', path: `/${lang}/404.html` });
export const NOT_FOUND: Route = notFoundRoute('si');   // also written as /404.html (shown for addresses outside /si/ and /en/)
/** The maintenance page of one language (/si/maintenance.html, /en/maintenance.html): not linked from the site, for the host to show while the site is being updated. */
export const maintenanceRoute = (lang: Lang): Route => ({ kind: 'maintenance', lang, rest: '/', path: `/${lang}/maintenance.html` });

type Neutral = Route extends infer R ? (R extends Route ? Omit<R, 'lang' | 'path'> : never) : never;

/** Neutral pages (no language yet). */
function neutralRoutes(): Neutral[] {
  const out: Neutral[] = [{ kind: 'home', rest: '/' }, { kind: 'flowers', rest: '/flowers/' }, { kind: 'gallery', rest: '/gallery/' }, { kind: 'contact', rest: '/contact/' }, { kind: 'privacy', rest: '/privacy/' }, { kind: 'terms', rest: '/terms/' }];
  const lists: [BrowseKind, { slug: string }[]][] = [['category', CATEGORIES], ['occasion', OCCASIONS], ['flower-type', FLOWER_TYPES], ['rose-colour', COLORS]];
  for (const [browse, list] of lists) for (const { slug } of nonEmpty(list.map(x => x.slug))) out.push({ kind: 'browse', rest: browsePath(browse, slug), browse, slug });   // empty list -> one inert placeholder page
  for (const { slug } of nonEmpty(getPublicProducts().map(p => p.slug))) out.push({ kind: 'product', rest: `/products/${slug}/`, slug });
  // old product addresses (the snapshot only lists those whose product is still public and whose old address is not in use)
  for (const r of CATALOG.slugRedirects) out.push({ kind: 'redirect', rest: `/products/${r.from}/`, to: `/products/${r.to}/` });
  return out;
}

export function allRoutes(): Route[] {
  return LANGS.flatMap(lang => neutralRoutes().map(r => ({ ...r, lang, path: langPath(lang, r.rest) }) as Route));
}
