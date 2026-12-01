import { useMemo } from 'react';
import Link from './Link';
import { CATALOG } from '../lib/catalog-data';
import { WRAP_OPTIONS, CATEGORIES, COLORS, FLOWER_TYPES, OCCASIONS, getPublicProducts } from '../lib/products';
import { SITE, hotlineDisplay, waLink } from '../lib/site';
import { BUILDER, CARD_ENABLED, MAX_CARD_LENGTH, MAX_NOTE_LENGTH, MAX_QTY_PER_ITEM, MAX_TOTAL_ITEMS, MIN_TOTAL_ITEMS, SIZE_NAME, meetsMinimum, buildInquiry, computeEstimate, isUnitSelectable, money, sanitizeSelection, totalItems, unitsOf } from '../lib/builder';
import { browsePath, countIn, type BrowseKind } from '../lib/browse';
import { optionPriceText } from '../lib/format';
import { useApp } from './AppProvider';
import ProductCard from './ProductCard';
import type { TaxItem } from '../lib/types';

const PRODUCTS = getPublicProducts();
const UNITS = PRODUCTS.flatMap(unitsOf);
const HOME = CATALOG.home;
const FEATURED = PRODUCTS.filter(p => p.featured).slice(0, HOME.featuredCount);   // how many is the owner's choice (0 = no featured section)

function Tiles({ kind, list, title }: { kind: BrowseKind; list: TaxItem[]; title: string }) {
  const { lang, t } = useApp();
  if (list.length === 0) return null;
  return (
    <div className="shopBy">
      <h3 className="shopByTitle">{title}</h3>
      <ul className={`tiles ${kind === 'category' ? 'bigTiles' : 'chipTiles'}`}>
        {list.map(i => {
          const n = countIn(PRODUCTS, kind, i.slug);
          const sub = n === 0 ? t.soon : n === 1 ? t.itemN1 : t.itemsN.replace('{n}', String(n));
          if (kind === 'category') {   // main categories: the owner's photo when uploaded, otherwise a branded colour card with the name
            return (
              <li key={i.slug}>
                <Link className={`catCard${i.image ? ' withPhoto' : ' colourCard'}${n === 0 ? ' empty' : ''}`} href={browsePath(kind, i.slug)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.image && <img src={i.image.src} alt={i.image.alt[lang]} loading="lazy" width={400} height={400} />}
                  <span className="catText"><span className="tileName">{i.name[lang]}</span><span className="tileSub">{sub}</span></span>
                </Link>
              </li>
            );
          }
          return <li key={i.slug}><Link className={`tile${n === 0 ? ' empty' : ''}`} href={browsePath(kind, i.slug)}><span className="tileName">{i.name[lang]}</span><span className="tileSub">{sub}</span></Link></li>;
        })}
      </ul>
    </div>
  );
}

export default function Home() {
  const { lang, t, selected, changeQty, clearBuilder, wrapId, setWrapId, note, setNote, cardText, setCardText } = useApp();
  const clean = sanitizeSelection(selected, PRODUCTS);
  const chosen = useMemo(() => UNITS.filter(u => clean[u.key] > 0), [clean]);
  const wrap = WRAP_OPTIONS.find(w => w.id === wrapId);
  const est = computeEstimate(clean, PRODUCTS, wrap);
  const atCap = totalItems(clean) >= MAX_TOTAL_ITEMS;
  const inquiry = chosen.length > 0 && meetsMinimum(clean) ? buildInquiry(clean, PRODUCTS, wrap, note, lang, cardText) : null;   // P8: the message always fits a WhatsApp link
  const roses = FLOWER_TYPES.some(f => f.slug === 'roses');

  return (
    <>
      <section className="hero">
        <div className="heroText">
          <p className="eyebrow">{HOME.heroEyebrow?.[lang] ?? t.eyebrow}</p>
          {HOME.heroTitle   /* the owner's title and highlight go together; without an own title the built-in pair is used */
            ? <h1>{HOME.heroTitle[lang]}{HOME.heroHighlight && <> <em>{HOME.heroHighlight[lang]}</em></>}</h1>
            : <h1>{t.heroA} <em>{t.heroB}</em></h1>}
          <p>{HOME.heroText?.[lang] ?? t.heroP}</p>
          <div className="actions"><Link className="button" href="/flowers/">{t.explore}</Link>{PRODUCTS.length > 0 && <a className="button secondary" href="#builder">{t.createMine}</a>}</div>
        </div>
        <div className="heroArt" aria-hidden="true"><div className="flowerCircle">✿<br />❀<br />✾</div></div>
      </section>

      <section id="catalog" className="section">
        <p className="eyebrow">{t.collection}</p><h2>{t.shopByCategory}</h2>
        {PRODUCTS.length === 0 && <p className="notice">{t.emptyCatalog} {t.contactSoon}</p>}
        <Tiles kind="category" list={CATEGORIES} title={t.shopByCategory} />
        <Tiles kind="occasion" list={OCCASIONS} title={t.shopByOccasion} />
        <Tiles kind="flower-type" list={FLOWER_TYPES} title={t.shopByType} />
        {roses && <Tiles kind="rose-colour" list={COLORS} title={t.roseColours} />}
        <div className="actions"><Link className="button secondary" href="/flowers/">{t.viewAll}</Link></div>
      </section>

      {FEATURED.length > 0 && (
        <section className="section featured">
          <h2>{HOME.featuredHeading?.[lang] ?? t.featuredH}</h2>
          <div className="products">{FEATURED.map(p => <ProductCard key={p.code} p={p} />)}</div>
        </section>
      )}

      {PRODUCTS.length > 0 && (
        <section id="builder" className="builder">
          <div><p className="eyebrow">{t.builderEyebrow}</p><h2>{t.builderH}</h2><p>{t.builderP}</p><Link className="button secondary" href="/flowers/">{t.explore}</Link></div>
          <div className="summary">
            <h3>{t.selection}</h3>
            {chosen.map(u => (
              <div className="summaryRow" key={u.key}>
                <span>{u.product.name[lang]}{u.size ? ` (${SIZE_NAME[lang][u.size]})` : ''}<br /><small className="muted">{u.product.code}</small></span>
                <span className="summaryQty">
                  <span className="quantity" role="group" aria-label={`${t.qty}: ${u.product.name[lang]}${u.size ? ' – ' + SIZE_NAME[lang][u.size] : ''}`}>
                    <button type="button" aria-label={t.remove} onClick={() => changeQty(u.product, -1, u.size)}>−</button>
                    <span aria-live="polite">{clean[u.key]}</span>
                    <button type="button" aria-label={t.add} disabled={!isUnitSelectable(u) || clean[u.key] >= MAX_QTY_PER_ITEM || atCap} onClick={() => changeQty(u.product, 1, u.size)}>+</button>
                  </span>
                  <span>{u.priceMode === 'PRICE_SET' && u.priceLkr != null ? money(u.priceLkr * clean[u.key]) : optionPriceText(u.priceMode, u.priceLkr, t)}</span>
                </span>
              </div>
            ))}
            {chosen.length === 0 && <p className="muted">{t.addHint}</p>}
            {atCap && <p className="muted">{t.limit}</p>}
            <label>{t.wrapping}
              <select value={wrapId} onChange={e => setWrapId(e.target.value)}>
                <option value="">{t.choose}</option>
                {WRAP_OPTIONS.map(w => <option key={w.id} value={w.id}>{w.label[lang]}</option>)}
              </select>
            </label>
            {CARD_ENABLED && (
              <label>{t.cardL}
                <textarea rows={2} maxLength={MAX_CARD_LENGTH} placeholder={t.cardPh} value={cardText} onChange={e => setCardText(e.target.value)} />
              </label>
            )}
            <label>{t.noteL}
              <textarea rows={3} maxLength={MAX_NOTE_LENGTH} placeholder={t.notePh} value={note} onChange={e => setNote(e.target.value)} />
            </label>
            <div className="total" aria-live="polite">
              {est.kind === 'complete' && <><span>{t.estimate}</span><strong>{money(est.total)}</strong></>}
              {est.kind === 'incomplete' && <><span>{t.estIncomplete}</span><strong>{t.estKnown}: {money(est.knownSubtotal)}</strong></>}
              {est.kind === 'empty' && <><span>{t.estimate}</span><strong>—</strong></>}
            </div>
            <small className="muted">{est.kind === 'incomplete' ? t.estIncompleteNote : (BUILDER.estimateNote?.[lang] ?? t.estNote)}</small>
            <div className="actions">
              {inquiry
                ? <a className="button" target="_blank" rel="noreferrer" href={inquiry.url}>{t.send}</a>
                : <span className="button disabled" aria-disabled="true">{t.send}</span>}
              <button type="button" className="button secondary" onClick={clearBuilder}>{t.reset}</button>
            </div>
            {chosen.length > 0 && !meetsMinimum(clean) && <small className="muted" role="status">{t.minHint.replace('{n}', String(MIN_TOTAL_ITEMS))}</small>}
            {inquiry && inquiry.itemsShown < inquiry.itemsTotal && <small className="muted" role="status">{t.waLong.replace('{n}', String(inquiry.itemsShown)).replace('{total}', String(inquiry.itemsTotal))}</small>}
            {inquiry && (inquiry.noteShortened || inquiry.cardShortened) && <small className="muted" role="status">{t.waCut}</small>}
            <small className="muted">{t.sendNote}</small>
          </div>
        </section>
      )}

      <section className="contact" id="contact">
        <p className="eyebrow">{t.letsTalk}</p><h2>{t.help}</h2><p>{t.contactP}</p>
        <a className="button" href={waLink()} target="_blank" rel="noreferrer">{t.chat} · {SITE.whatsappDisplay}</a>
        {SITE.hotline && <p>{t.hotline}: <a href={`tel:${SITE.hotline}`}>{hotlineDisplay(SITE.hotline)}</a></p>}
        {SITE.email && <p><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>}
        {SITE.facebook && <a href={SITE.facebook} target="_blank" rel="noreferrer">Facebook</a>}
        <p><Link href="/contact/">{t.allContact}</Link></p>
      </section>
    </>
  );
}
