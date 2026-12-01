import { useMemo, useState } from 'react';
import type { SizeKey } from '../lib/types';
import { SIZE_NAME } from '../lib/builder';
import { facetOptions } from '../lib/browse';
import { NO_FILTER, filterProducts, inCategory, parseBudget, sortProducts, type Criteria, type Sort } from '../lib/filter';
import { CATEGORIES, FLOWER_TYPES, OCCASIONS, getPublicProducts } from '../lib/products';
import { useApp } from './AppProvider';
import ProductCard from './ProductCard';

const PRODUCTS = getPublicProducts();
const SIZES: SizeKey[] = ['small', 'medium', 'large'];
const isSet = (v: unknown) => v !== null && v !== undefined && v !== '' && v !== false;

/** Search + filters + sorted grid. `preset` fixes some filters for the page (e.g. one category); those are not offered again. */
export default function CatalogBrowser({ preset }: { preset: Partial<Criteria> }) {
  const { lang, t } = useApp();
  const start: Criteria = useMemo(() => ({ ...NO_FILTER, ...preset }), [preset]);
  const locked = useMemo(() => new Set(Object.entries(preset).filter(([, v]) => isSet(v)).map(([k]) => k)), [preset]);
  const [c, setC] = useState<Criteria>(start);
  const [sort, setSort] = useState<Sort>('featured');
  const [minTxt, setMinTxt] = useState('');
  const [maxTxt, setMaxTxt] = useState('');
  const [open, setOpen] = useState(false);

  const base = useMemo(() => filterProducts(PRODUCTS, start), [start]);            // everything this page is about
  const shown = useMemo(() => sortProducts(filterProducts(PRODUCTS, c), sort, lang, c.size), [c, sort, lang]);
  const cats = useMemo(() => facetOptions(base, CATEGORIES, inCategory, c.category), [base, c.category]);
  const occs = useMemo(() => facetOptions(base, OCCASIONS, (p, s) => p.occasionSlugs.includes(s), c.occasion), [base, c.occasion]);
  const types = useMemo(() => facetOptions(base, FLOWER_TYPES, (p, s) => p.flowerTypeSlugs.includes(s), c.flowerType), [base, c.flowerType]);

  const set = (patch: Partial<Criteria>) => setC(prev => ({ ...prev, ...patch }));
  const changed = (Object.keys(c) as (keyof Criteria)[]).filter(k => !locked.has(k) && c[k] !== NO_FILTER[k]).length;
  const clear = () => { setC(start); setMinTxt(''); setMaxTxt(''); setSort('featured'); };

  return (
    <div className="browse">
      <div className="browseBar">
        <input type="search" aria-label={t.search} placeholder={t.search} value={c.q} onChange={e => set({ q: e.target.value })} />
        <button type="button" className="button secondary filterToggle" aria-expanded={open} aria-controls="filterPanel" onClick={() => setOpen(o => !o)}>
          {open ? t.hideFilters : t.filters}{changed > 0 ? ` (${changed})` : ''}
        </button>
      </div>
      <div className="browseLayout">
        <aside id="filterPanel" className={`filterPanel${open ? ' open' : ''}`} aria-label={t.filters}>
          {!locked.has('category') && cats.length > 0 && (
            <label className="field">{t.categoryF}
              <select value={c.category ?? ''} onChange={e => set({ category: e.target.value || null })}>
                <option value="">{t.anyOption}</option>
                {cats.map(o => <option key={o.slug} value={o.slug}>{o.name[lang]} ({o.count})</option>)}
              </select>
            </label>
          )}
          {!locked.has('occasion') && occs.length > 0 && (
            <label className="field">{t.occasionF}
              <select value={c.occasion ?? ''} onChange={e => set({ occasion: e.target.value || null })}>
                <option value="">{t.anyOption}</option>
                {occs.map(o => <option key={o.slug} value={o.slug}>{o.name[lang]} ({o.count})</option>)}
              </select>
            </label>
          )}
          {!locked.has('flowerType') && types.length > 0 && (
            <label className="field">{t.typeF}
              <select value={c.flowerType ?? ''} onChange={e => set({ flowerType: e.target.value || null })}>
                <option value="">{t.anyOption}</option>
                {types.map(o => <option key={o.slug} value={o.slug}>{o.name[lang]} ({o.count})</option>)}
              </select>
            </label>
          )}
          <fieldset className="field">
            <legend>{t.sizeF}</legend>
            <div className="segmented">
              <button type="button" aria-pressed={c.size === null} className={c.size === null ? 'active' : ''} onClick={() => set({ size: null })}>{t.anySize}</button>
              {SIZES.map(s => <button type="button" key={s} aria-pressed={c.size === s} className={c.size === s ? 'active' : ''} onClick={() => set({ size: s })}>{SIZE_NAME[lang][s]}</button>)}
            </div>
            <small className="muted">{t.sizeHint}</small>
          </fieldset>
          <fieldset className="field">
            <legend>{t.priceRange}</legend>
            <div className="priceRow">
              <input type="text" inputMode="numeric" aria-label={t.minP} placeholder={t.minP} value={minTxt} onChange={e => { setMinTxt(e.target.value); set({ minPrice: parseBudget(e.target.value) }); }} />
              <span aria-hidden="true">–</span>
              <input type="text" inputMode="numeric" aria-label={t.maxP} placeholder={t.maxP} value={maxTxt} onChange={e => { setMaxTxt(e.target.value); set({ maxPrice: parseBudget(e.target.value) }); }} />
            </div>
            <small className="muted">{t.priceHint}</small>
          </fieldset>
          <label className="check"><input type="checkbox" checked={c.availableOnly} onChange={e => set({ availableOnly: e.target.checked })} /> {t.availOnly}</label>
          <label className="field">{t.sortBy}
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="featured">{t.sortFeatured}</option>
              <option value="priceAsc">{t.sortPriceAsc}</option>
              <option value="priceDesc">{t.sortPriceDesc}</option>
              <option value="name">{t.sortName}</option>
            </select>
          </label>
          <button type="button" className="button secondary" onClick={clear} disabled={changed === 0 && sort === 'featured'}>{t.clearFilters}</button>
        </aside>
        <div className="browseResults">
          <p className="muted" role="status" aria-live="polite">{t.resultsN.replace('{n}', String(shown.length))}</p>
          {base.length === 0 && <p className="notice">{PRODUCTS.length === 0 ? t.emptyCatalog : t.noProductsHere} {t.contactSoon}</p>}
          {base.length > 0 && shown.length === 0 && <p className="notice">{t.noMatch} <button type="button" className="linkButton" onClick={clear}>{t.clearFilters}</button></p>}
          <div className="products">{shown.map(p => <ProductCard key={p.code} p={p} size={c.size} />)}</div>
        </div>
      </div>
    </div>
  );
}
