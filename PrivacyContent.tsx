import Link from './Link';
import { PRIVACY_DRAFT, PRIVACY_SECTIONS, PRIVACY_TITLE } from '../lib/privacy';
import { useApp } from './AppProvider';

export default function PrivacyContent() {
  const { lang, t } = useApp();
  return (
    <section className="section prose">
      <Link href="/" className="backLink">{t.home}</Link>
      <h1 className="detailTitle">{PRIVACY_TITLE[lang]}</h1>
      <p className="notice">{PRIVACY_DRAFT[lang]}</p>
      {PRIVACY_SECTIONS.map(s => <div key={s.h.en}><h2 className="proseH">{s.h[lang]}</h2><p>{s.p[lang]}</p></div>)}
    </section>
  );
}
