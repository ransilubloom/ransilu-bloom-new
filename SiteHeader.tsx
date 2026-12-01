import Link from './Link';
import { SITE, waLink } from '../lib/site';
import { BRAND } from '../lib/brand';
import { getPublicProducts } from '../lib/products';
import { useApp } from './AppProvider';
import { LANGS, LANG_NAME, langPath } from '../lib/lang-path';

export default function SiteHeader() {
  const { lang, rest, t } = useApp();
  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <header className="nav">
        <Link href="/" className="brand"><img className="logoMark" src="/brand/dreamora-symbol.svg" alt="" width="36" height="36" /><span className="brandName">{BRAND.name.en}</span></Link>
        <nav aria-label="Main"><Link href="/flowers/">{t.flowers}</Link>{getPublicProducts().length > 0 && <Link href="/#builder">{t.create}</Link>}<Link href="/contact/">{t.contact}</Link></nav>
        <div className="navRight">
          <nav className="langSwitch" aria-label={t.lang}>
            {LANGS.map(l => <a key={l} href={langPath(l, rest)} lang={l} hrefLang={l} className={l === lang ? 'active' : ''} aria-current={l === lang ? 'true' : undefined} aria-label={LANG_NAME[l]} title={LANG_NAME[l]}>{l === 'si' ? 'සිං' : 'EN'}</a>)}
          </nav>
          <a className="whatsapp" href={waLink()} target="_blank" rel="noreferrer">{t.whatsapp}</a>
        </div>
      </header>
    </>
  );
}
