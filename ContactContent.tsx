import Link from './Link';
import { CATALOG } from '../lib/catalog-data';
import { SITE, hotlineDisplay, waLink } from '../lib/site';
import { useApp } from './AppProvider';
import SocialLinks from './SocialLinks';

/** Contact page. Shows only what the owner has filled in: WhatsApp (always), hotline, e-mail, address, opening hours, delivery areas, map link, social links. Nothing is invented. */
export default function ContactContent() {
  const { lang, t } = useApp();
  const S = CATALOG.settings;
  const details: { label: string; value: string }[] = [
    ...(S.address ? [{ label: t.addressL, value: S.address[lang] }] : []),
    ...(S.openingHours ? [{ label: t.hoursL, value: S.openingHours[lang] }] : []),
    ...(S.deliveryAreas ? [{ label: t.deliveryL, value: S.deliveryAreas[lang] }] : []),
  ];
  return (
    <section className="section prose contactPage">
      <Link href="/" className="backLink">{t.home}</Link>
      <h1 className="detailTitle">{t.contactH}</h1>
      <p>{t.contactIntro}</p>
      <div className="actions"><a className="button" href={waLink()} target="_blank" rel="noopener noreferrer">{t.chat} · {SITE.whatsappDisplay}</a></div>
      <p className="muted">{t.waNote}</p>
      <dl className="contactList">
        {SITE.hotline && <div><dt>{t.hotline}</dt><dd><a href={`tel:${SITE.hotline}`}>{hotlineDisplay(SITE.hotline)}</a></dd></div>}
        {SITE.email && <div><dt>{t.emailL}</dt><dd><a href={`mailto:${SITE.email}`}>{SITE.email}</a></dd></div>}
        {details.map(d => <div key={d.label}><dt>{d.label}</dt><dd className="pre">{d.value}</dd></div>)}
        {S.mapUrl && <div><dt>{t.mapL}</dt><dd><a href={S.mapUrl} target="_blank" rel="noopener noreferrer">{t.mapL}<span className="srOnly"> {t.newTab}</span></a></dd></div>}
      </dl>
      <SocialLinks heading={t.followH} />
    </section>
  );
}
