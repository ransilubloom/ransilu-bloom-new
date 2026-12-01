import type { Lang, Product } from '../lib/types';

// Shows the owner's real photo when provided; otherwise a neutral placeholder (no fake images).
export default function ProductImage({ product, lang, index = 0, placeholderLabel }: { product: Product; lang: Lang; index?: number; placeholderLabel: string }) {
  const img = product.images?.[index];
  if (!img) return <span className="photoGlyph" role="img" aria-label={placeholderLabel}>✿</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={img.src} alt={img.alt[lang]} loading="lazy" />;
}
