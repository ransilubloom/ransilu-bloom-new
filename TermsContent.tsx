import Link from './Link';
import { TERMS_DRAFT, TERMS_SECTIONS, TERMS_TITLE } from '../lib/terms';
import { useApp } from './AppProvider';

export default function TermsContent() {
  const { lang, t } = useApp();
  return (
    <section className="section prose">
      <Link href="/" className="backLink">{t.home}</Link>
      <h1 className="detailTitle">{TERMS_TITLE[lang]}</h1>
      <p className="notice">{TERMS_DRAFT[lang]}</p>
      {TERMS_SECTIONS.map(s => <div key={s.h.en}><h2 className="proseH">{s.h[lang]}</h2><p>{s.p[lang]}</p></div>)}
      <p><Link href="/privacy/">{t.privacy}</Link></p>
    </section>
  );
}
