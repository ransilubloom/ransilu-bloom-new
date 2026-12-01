// <head> content of every page (replaces Next.js metadata). Pure functions, tested in tests/build-site.test.mjs.
// Every page exists in two languages (/si/, /en/): title, description, canonical, hreflang alternates and og:locale follow the page language.
import { SITE_URL, absoluteUrl, alternatesFor } from '../lib/seo';
import { CATEGORIES, COLORS, FLOWER_TYPES, OCCASIONS, getProductBySlug } from '../lib/products';
import { PLACEHOLDER_SLUG } from '../lib/browse';
import { T } from '../lib/i18n';
import { DEFAULT_LANG, LANGS, langPath, otherLang } from '../lib/lang-path';
import type { Lang } from '../lib/types';
import type { Route } from './routes';

import { BRAND } from '../lib/brand';
export type Meta = { lang: Lang; title: string; description?: string; canonical?: string; alternatesOf?: string; noindex?: boolean; refreshTo?: string; ogTitle: string; ogImage?: { url: string; alt: string }; cardLarge?: boolean };

const notFound = (lang: Lang): Meta => ({ lang, title: `${T[lang].notFoundTitle} | ${BRAND.name[lang]}`, noindex: true, ogTitle: BRAND.name[lang] });

/** `canonical` = the page's own language URL path; `alternatesOf` = its language-neutral path (set only for indexable pages, drives hreflang). */
export function metaFor(r: Route): Meta {
  const lang = r.lang, t = T[lang], B = BRAND.name[lang];
  const page = (m: Omit<Meta, 'lang' | 'canonical' | 'alternatesOf'>): Meta => ({ lang, canonical: r.path, alternatesOf: r.rest, ...m });
  switch (r.kind) {
    case 'home': return page({ title: B, description: t.metaDesc, ogTitle: B });
    case 'flowers': return page({ title: `${t.allProducts} | ${B}`, description: t.metaFlowersDesc, ogTitle: B });
    case 'gallery': return page({ title: `${t.gallery} | ${B}`, description: t.galleryP, ogTitle: B });
    case 'contact': return page({ title: `${t.contactH} | ${B}`, description: t.contactIntro, ogTitle: B });
    case 'privacy': return page({ title: `${t.privacy} | ${B}`, ogTitle: B });
    case 'terms': return page({ title: `${t.terms} | ${B}`, ogTitle: B });
    // an old product address: sends visitors on at once (meta refresh, works without JavaScript) and names the new page as the canonical one; it is not in the sitemap and has no language alternates
    case 'redirect': return { lang, title: `${t.movedH} | ${B}`, canonical: langPath(lang, r.to), refreshTo: langPath(lang, r.to), ogTitle: B };
    case 'maintenance': return { lang, title: `${t.maintH} | ${B}`, noindex: true, ogTitle: B };
    case 'browse': {
      const list = { category: CATEGORIES, occasion: OCCASIONS, 'flower-type': FLOWER_TYPES, 'rose-colour': COLORS }[r.browse];
      const item = list.find(x => x.slug === r.slug);
      if (!item || r.slug === PLACEHOLDER_SLUG) return notFound(lang);
      const label = { category: t.categoryL, occasion: t.occasionLabel, 'flower-type': t.typeLabel, 'rose-colour': t.roseColours }[r.browse];
      return page({ title: `${item.name[lang]} | ${B}`, description: `${label}: ${item.name[lang]}. ${t.metaBrowseDesc}`, ogTitle: item.name[lang] });
    }
    case 'product': {
      const p = getProductBySlug(r.slug);   // drafts / hidden / archived are undefined here
      if (!p) return notFound(lang);
      const photo = p.images?.[0];            // the owner's real photo (square WebP); none -> no picture, nothing invented
      return page({ title: `${p.name[lang]} (${p.code}) | ${B}`, description: p.description[lang] || undefined, ogTitle: p.name[lang],
        ...(photo && SITE_URL ? { ogImage: { url: absoluteUrl(SITE_URL, photo.src), alt: photo.alt[lang] }, cardLarge: true } : {}) });
    }
    default: return notFound(lang);
  }
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LOCALE: Record<Lang, string> = { si: 'si_LK', en: 'en_LK' };

/** The <link rel="alternate" hreflang> tags: all languages + x-default. Only with a known domain (hreflang needs absolute URLs; nothing is guessed). */
export function alternateLinks(rest: string | undefined): string[] {
  if (!rest || !SITE_URL) return [];
  return alternatesFor(SITE_URL, rest).map(a => `<link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}">`);
}

export function headHtml(m: Meta, assets: { js: string; css: string }): string {
  const tag = (name: string, content: string | undefined, attr = 'name') => (content ? `<meta ${attr}="${name}" content="${esc(content)}">` : '');
  const parts = [
    '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(m.title)}</title>`, tag('description', m.description),
    m.noindex ? '<meta name="robots" content="noindex, nofollow">' : '',
    m.refreshTo ? `<meta http-equiv="refresh" content="0; url=${esc(m.refreshTo)}">` : '',
    m.canonical && SITE_URL ? `<link rel="canonical" href="${esc(absoluteUrl(SITE_URL, m.canonical))}">` : '',
    ...(m.noindex ? [] : alternateLinks(m.alternatesOf)),
    tag('og:site_name', BRAND.name[m.lang], 'property'), tag('og:type', 'website', 'property'), tag('og:locale', LOCALE[m.lang], 'property'), tag('og:locale:alternate', LOCALE[otherLang(m.lang)], 'property'),
    tag('og:title', m.ogTitle, 'property'), tag('og:description', m.description, 'property'),
    m.ogImage ? [tag('og:image', m.ogImage.url, 'property'), tag('og:image:width', '1000', 'property'), tag('og:image:height', '1000', 'property'), tag('og:image:alt', m.ogImage.alt, 'property')].join('')
      : SITE_URL && !m.noindex ? [tag('og:image', absoluteUrl(SITE_URL, '/brand/share.png'), 'property'), tag('og:image:width', '1200', 'property'), tag('og:image:height', '630', 'property'), tag('og:image:alt', BRAND.name[m.lang], 'property')].join('') : '',
    '<link rel="icon" href="/brand/dreamora-symbol.svg" type="image/svg+xml">', '<link rel="icon" href="/brand/favicon-48.png" sizes="48x48" type="image/png">', '<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">', '<meta name="theme-color" content="#064E3B">',
    tag('twitter:card', m.cardLarge || (SITE_URL && !m.ogImage && !m.noindex) ? 'summary_large_image' : 'summary'), tag('twitter:title', m.ogTitle), tag('twitter:description', m.description),
    `<link rel="stylesheet" href="${esc(assets.css)}">`,
  ];
  return parts.filter(Boolean).join('\n');
}

/** The language-less address "/": a tiny page that sends visitors to /si/ (meta refresh, works without JavaScript and without an inline script) and offers both languages as plain links. */
export function rootPageHtml(assets: { css: string }): string {
  const links = LANGS.map(l => `<a class="button${l === DEFAULT_LANG ? '' : ' secondary'}" href="/${l}/" lang="${l}" hreflang="${l}">${esc(l === 'si' ? 'සිංහල' : 'English')}</a>`).join('\n');
  const head = ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', `<meta http-equiv="refresh" content="0; url=/${DEFAULT_LANG}/">`, `<title>${esc(BRAND.name.en)}</title>`, '<link rel="icon" href="/brand/dreamora-symbol.svg" type="image/svg+xml">',
    SITE_URL ? `<link rel="canonical" href="${esc(absoluteUrl(SITE_URL, `/${DEFAULT_LANG}/`))}">` : '', ...alternateLinks('/'), `<link rel="stylesheet" href="${esc(assets.css)}">`].filter(Boolean).join('\n');
  return `<!doctype html>\n<html lang="${DEFAULT_LANG}">\n<head>\n${head}\n</head>\n<body>\n<main class="langPick"><h1>${esc(BRAND.name.en)}</h1>\n<p>සිංහල · English</p>\n<div class="actions">\n${links}\n</div></main>\n</body>\n</html>\n`;
}
