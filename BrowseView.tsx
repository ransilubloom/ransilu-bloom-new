import Link from './Link';
import { PLACEHOLDER_SLUG, presetFor, type BrowseKind } from '../lib/browse';
import { CATEGORIES, COLORS, FLOWER_TYPES, OCCASIONS } from '../lib/products';
import { useApp } from './AppProvider';
import CatalogBrowser from './CatalogBrowser';

const LISTS = { category: CATEGORIES, occasion: OCCASIONS, 'flower-type': FLOWER_TYPES, 'rose-colour': COLORS } as const;

/** A browse page: "all flowers" (kind omitted) or one category / occasion / flower type / rose colour. */
export default function BrowseView({ kind, slug }: { kind?: BrowseKind; slug?: string }) {
  const { lang, t } = useApp();
  const item = kind && slug ? LISTS[kind].find(x => x.slug === slug) : undefined;
  const known = !kind || Boolean(item);
  const heading = !kind ? t.allProducts : item ? (kind === 'rose-colour' ? `${t.roseColours}: ${item.name[lang]}` : item.name[lang]) : t.noProductsHere;
  const preset = kind && slug && item ? presetFor(kind, slug) : {};
  return (
    <section className="section">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/">{t.crumbHome}</Link> / <Link href="/flowers/">{t.allProducts}</Link>{kind && item ? <> / <span aria-current="page">{item.name[lang]}</span></> : null}</nav>
      <h1 className="pageTitle">{heading}</h1>
      {!kind && <p className="muted">{t.allFlowersP}</p>}
      {known && slug !== PLACEHOLDER_SLUG ? <CatalogBrowser preset={preset} /> : <p className="notice">{t.noProductsHere} <Link href="/flowers/">{t.viewAll}</Link></p>}
    </section>
  );
}
