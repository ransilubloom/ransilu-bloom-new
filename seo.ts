// Pure SEO helpers (no React) so they can be tested. The final domain is an OWNER DECISION: it comes from the
// build variable RBN_SITE_URL (e.g. https://www.example.lk). Without it the site still builds, but emits no sitemap and no absolute links.
import type { Catalog } from './types';
import { browsePath } from './browse';
import { DEFAULT_LANG, LANGS, langPath } from './lang-path';

/** Returns a clean https origin ("https://host") or null. Paths, queries, http:// and credentials are refused. */
export function parseSiteUrl(v: string | undefined | null): string | null {
  if (!v) return null;
  try {
    const u = new URL(v.trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')) return null;
    return u.origin;
  } catch { return null; }
}
export const SITE_URL: string | null = parseSiteUrl(process.env.RBN_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL);   // NEXT_PUBLIC_SITE_URL is the old name, still accepted

export const absoluteUrl = (base: string, p: string) => base + (p.startsWith('/') ? p : '/' + p);

/** Every PUBLIC page of the static site (published products and active reference data only). Admin paths never appear here. */
export function sitemapPaths(c: Catalog): string[] {
  const out = ['/', '/flowers/', '/gallery/', '/contact/', '/privacy/', '/terms/'];
  for (const x of c.categories) out.push(browsePath('category', x.slug));
  for (const x of c.occasions) out.push(browsePath('occasion', x.slug));
  for (const x of c.flowerTypes) out.push(browsePath('flower-type', x.slug));
  for (const x of c.colors) out.push(browsePath('rose-colour', x.slug));
  for (const p of c.products) out.push(`/products/${p.slug}/`);
  return [...new Set(out)];
}

const xmlEsc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** hreflang alternates of one page (Owner decision P1): every language version + x-default (= Sinhala). `rest` is the path without the language. */
export function alternatesFor(base: string, rest: string): { hreflang: string; href: string }[] {
  return [...LANGS.map(l => ({ hreflang: l as string, href: absoluteUrl(base, langPath(l, rest)) })), { hreflang: 'x-default', href: absoluteUrl(base, langPath(DEFAULT_LANG, rest)) }];
}

/** sitemap.xml: every public page in every language, each with its hreflang alternates. The neutral "/" stands for the two home pages /si/ and /en/; the language-less address itself is only a redirect page. */
export function sitemapXml(base: string, neutral: string[]): string {
  const urls = neutral.flatMap(rest => LANGS.map(l => `<url><loc>${xmlEsc(absoluteUrl(base, langPath(l, rest)))}</loc>${alternatesFor(base, rest).map(a => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xmlEsc(a.href)}"/>`).join('')}</url>`));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + urls.join('\n') + '\n</urlset>\n';
}

export function robotsTxt(base: string | null): string {
  return ['User-agent: *', 'Allow: /', ...(base ? [`Sitemap: ${base}/sitemap.xml`] : [])].join('\n') + '\n';
}

/** Canonical link only when the final domain is known; a relative canonical without it could be resolved against localhost. */
export const canon = (path: string) => (SITE_URL ? { alternates: { canonical: path } } : {});
