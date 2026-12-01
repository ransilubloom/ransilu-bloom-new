import Link from './Link';
import type { Product, SizeKey } from '../lib/types';
import { SIZE_NAME } from '../lib/builder';
import { isAvailable } from '../lib/filter';
import { priceText } from '../lib/format';
import { useApp } from './AppProvider';
import ProductImage from './ProductImage';

// One product in a grid. The price line never shows 0 for an unknown price; photos are the owner's or a neutral placeholder.
export default function ProductCard({ p, size = null }: { p: Product; size?: SizeKey | null }) {
  const { lang, t } = useApp();
  const ok = isAvailable(p, size);   // with a size chosen in the filters, price and stock are that size's
  return (
    <article className="product">
      <div className="photo">
        <ProductImage product={p} lang={lang} placeholderLabel={t.noImage} />
        <span className="categoryTag">{p.category[lang]}</span>
        {p.isSample && <span className="sampleTag">{t.sample}</span>}
      </div>
      <div className="productInfo">
        <h3><Link href={`/products/${p.slug}/`} className="cardLink">{p.name[lang]}</Link></h3>
        <small>{p.code}</small>
        {p.sizes.length > 0 && <p className="sizeLine" aria-label={t.sizes}>{p.sizes.map(s => SIZE_NAME[lang][s.size]).join(' · ')}</p>}
        <strong>{size && p.sizes.some(s => s.size === size) ? `${SIZE_NAME[lang][size]}: ` : ''}{priceText(p, t, size)}</strong>
        <span className={`badge ${ok ? 'ok' : 'no'}`}>{ok ? t.avail : t.out}</span>
        <Link href={`/products/${p.slug}/`} className="detailsLink">{t.details}</Link>
      </div>
    </article>
  );
}
