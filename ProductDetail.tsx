import Link from './Link';
import { useState } from 'react';
import type { Product, SizeKey, TaxItem } from '../lib/types';
import { MAX_QTY_PER_ITEM, MAX_TOTAL_ITEMS, SIZE_NAME, askAboutUrl, isUnitSelectable, totalItems, unitKey, unitsOf } from '../lib/builder';
import { browsePath, type BrowseKind } from '../lib/browse';
import { optionPriceText } from '../lib/format';
import { CATEGORIES, COLORS, FLOWER_TYPES, OCCASIONS } from '../lib/products';
import { useApp } from './AppProvider';
import ProductImage from './ProductImage';
import ShareButtons from './ShareButtons';

const bySlug = (list: TaxItem[], slugs: string[]) => slugs.map(s => list.find(x => x.slug === s)).filter((x): x is TaxItem => Boolean(x));

export default function ProductDetail({ product: p }: { product: Product }) {
  const { lang, t, selected, changeQty } = useApp();   // share buttons need the neutral path of this page
  const [idx, setIdx] = useState(0);
  const hasSizes = p.sizes.length > 0;
  // start on the size the photo shows, so the price on screen matches the picture
  const [size, setSize] = useState<SizeKey | null>(() => (hasSizes ? (p.photoSize ?? (p.sizes.find(s => s.availability === 'AVAILABLE') ?? p.sizes[0]).size) : null));
  const unit = unitsOf(p).find(u => u.key === unitKey(p, size)) ?? unitsOf(p)[0];
  const qty = selected[unit.key] || 0;
  const canAdd = isUnitSelectable(unit);
  const images = p.images ?? [];
  const tags: { kind: BrowseKind | null; list: TaxItem[]; slugs: string[]; label: string }[] = [
    { kind: 'category', list: CATEGORIES, slugs: [p.categorySlug, ...p.extraCategorySlugs], label: t.alsoIn },
    { kind: 'occasion', list: OCCASIONS, slugs: p.occasionSlugs, label: t.occasionLabel },
    { kind: 'flower-type', list: FLOWER_TYPES, slugs: p.flowerTypeSlugs, label: t.typeLabel },
    { kind: null, list: COLORS, slugs: p.colorSlugs, label: t.coloursLabel },
  ];
  return (
    <section className="section detail">
      <Link href="/flowers/" className="backLink">{t.back}</Link>
      {p.isSample && <p className="notice sampleNotice">{t.sampleBanner}</p>}
      <div className="detailGrid">
        <div>
          <div className="photo detailPhoto"><ProductImage product={p} lang={lang} index={idx} placeholderLabel={t.noImage} /></div>
          {images.length > 1 && (
            <div className="thumbs" role="group" aria-label={t.gallery}>
              {images.map((im, i) => <button key={im.src} type="button" className={i === idx ? 'active' : ''} aria-label={`${t.gallery} ${i + 1}`} aria-pressed={i === idx} onClick={() => setIdx(i)}><img src={im.src} alt="" loading="lazy" /></button>)}
            </div>
          )}
          {images.length === 0 && <p className="muted">{t.noImage}</p>}
          {hasSizes && p.photoSize && images.length > 0 && <p className="muted">{t.photoShows.replace('{size}', SIZE_NAME[lang][p.photoSize])}</p>}
        </div>
        <div className="detailInfo">
          <p className="eyebrow">{p.category[lang]}</p>
          <h1 className="detailTitle">{p.name[lang]}</h1>
          <p className="muted">{t.codeL}: {p.code}</p>
          <p>{p.description[lang]}</p>
          {hasSizes && (
            <div className="sizeBlock">
              <h2 className="proseH">{t.sizes}</h2>
              <div className="sizePicker" role="radiogroup" aria-label={t.chooseSize}>
                {p.sizes.map(s => (
                  <button key={s.size} type="button" role="radio" aria-checked={s.size === size} className={`sizeOption${s.size === size ? ' active' : ''}`} onClick={() => setSize(s.size)}>
                    <strong>{SIZE_NAME[lang][s.size]}</strong>
                    {s.note[lang] && <span className="sizeNote">{s.note[lang]}</span>}
                    <span className="sizePrice">{optionPriceText(s.priceMode, s.priceLkr, t)}</span>
                    {s.availability !== 'AVAILABLE' && <span className="badge no">{t.sizeUnavailable}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="detailPrice" aria-live="polite">{optionPriceText(unit.priceMode, unit.priceLkr, t)}</p>
          <span className={`badge ${unit.availability === 'AVAILABLE' ? 'ok' : 'no'}`}>{unit.availability === 'AVAILABLE' ? t.avail : t.out}</span>
          <div className="actions">
            {canAdd ? (
              <div className="quantity" role="group" aria-label={`${t.qty}: ${p.name[lang]}${size ? ' – ' + SIZE_NAME[lang][size] : ''}`}>
                <button type="button" aria-label={t.remove} disabled={qty === 0} onClick={() => changeQty(p, -1, size)}>−</button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label={t.add} disabled={qty >= MAX_QTY_PER_ITEM || totalItems(selected) >= MAX_TOTAL_ITEMS} onClick={() => changeQty(p, 1, size)}>+</button>
              </div>
            ) : <p className="muted">{t.unavailableBuilder}</p>}
            {totalItems(selected) > 0 && <Link className="button" href="/#builder">{t.goBuilder}</Link>}
          </div>
          <div className="actions"><a className="button secondary" href={askAboutUrl(p, size, lang)} target="_blank" rel="noreferrer">{t.askAbout}</a></div>
          <ShareButtons name={p.name[lang]} rest={`/products/${p.slug}/`} />
          <div className="tagBlock">
            {tags.map(g => { const items = bySlug(g.list, g.slugs); return items.length === 0 ? null : (
              <p key={g.label} className="tagRow"><span className="muted">{g.label}:</span> {items.map(i => g.kind
                ? <Link key={i.slug} className="chip" href={browsePath(g.kind, i.slug)}>{i.name[lang]}</Link>
                : <span key={i.slug} className="chip plain">{i.name[lang]}</span>)}</p>
            ); })}
          </div>
        </div>
      </div>
    </section>
  );
}
