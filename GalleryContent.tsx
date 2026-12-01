import Link from './Link';
import { getPublicProducts } from '../lib/products';
import { useApp } from './AppProvider';

/** Gallery: every real photo of every published product, each linking to its product page. No photo is invented; with none yet the page says so. */
export default function GalleryContent() {
  const { lang, t } = useApp();
  const items = getPublicProducts().flatMap(p => (p.images ?? []).map((im, i) => ({ key: `${p.code}-${i}`, p, im })));
  return (
    <section className="section">
      <Link href="/" className="backLink">{t.home}</Link>
      <h1 className="pageTitle">{t.gallery}</h1>
      <p className="muted">{t.galleryP}</p>
      {items.length === 0
        ? <p className="notice">{t.galleryEmpty}</p>
        : <ul className="galleryGrid">{items.map(({ key, p, im }) => (
            <li key={key}>
              <Link href={`/products/${p.slug}/`} className="galleryItem" aria-label={t.viewProduct.replace('{name}', p.name[lang])}>
                <img src={im.src} alt={im.alt[lang]} loading="lazy" width={400} height={400} />
                <span className="galleryName">{p.name[lang]}</span>
              </Link>
            </li>
          ))}</ul>}
    </section>
  );
}
