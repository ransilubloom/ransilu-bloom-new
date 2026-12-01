import type { Lang } from './types';

// Language lives in the URL: /si/... and /en/... (Owner decision P1). Pure helpers, no React, tested in tests/lang-path.test.mjs.
// A "neutral path" is a path without a language prefix, e.g. "/flowers/", "/products/red-roses/", "/#builder".
export const LANGS: readonly Lang[] = ['si', 'en'];
export const DEFAULT_LANG: Lang = 'si';   // "/" sends visitors to /si/ (owner decision P1)
export const otherLang = (l: Lang): Lang => (l === 'si' ? 'en' : 'si');
export const isLang = (v: unknown): v is Lang => v === 'si' || v === 'en';
export const HREFLANG: Record<Lang, string> = { si: 'si', en: 'en' };
export const LANG_NAME: Record<Lang, string> = { si: 'සිංහල', en: 'English' };

/** Splits "/en/flowers/#x" into { lang:'en', rest:'/flowers/#x' }. A path without a language prefix gives lang null. */
export function splitLang(p: string): { lang: Lang | null; rest: string } {
  const m = /^\/(si|en)(?=$|[/?#])(.*)$/.exec(p);
  if (!m) return { lang: null, rest: p };
  const r = m[2];
  return { lang: m[1] as Lang, rest: r === '' ? '/' : r.startsWith('/') ? r : '/' + r };
}

/** Puts the language in front of an INTERNAL path. External links ("https:", "mailto:", "//x"), "#hash"-only links and paths that already carry a language are returned unchanged. */
export function langPath(lang: Lang, p: string): string {
  if (!p.startsWith('/') || p.startsWith('//')) return p;
  if (splitLang(p).lang) return p;
  const i = p.search(/[?#]/), base = i === -1 ? p : p.slice(0, i), tail = i === -1 ? '' : p.slice(i);
  return `/${lang}${base}${tail}`;
}
