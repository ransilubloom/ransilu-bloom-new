import type { AnchorHTMLAttributes } from 'react';
import { useApp } from './AppProvider';
import { langPath } from '../lib/lang-path';
// Plain link. The public site is a set of static pages (no client-side router): every link is an ordinary <a href>.
// Internal links ("/flowers/") get the language of the current page in front, so a visitor never silently changes language.
export default function Link({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { lang } = useApp();
  return <a href={langPath(lang, href)} {...rest}>{children}</a>;
}
