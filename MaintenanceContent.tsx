import { SITE, hotlineDisplay, waLink } from '../lib/site';
import { useApp } from './AppProvider';

/** Shown at /si/maintenance.html and /en/maintenance.html (a hosting provider can serve it while the site is being updated or has a problem). Contact details only, no catalogue. */
export default function MaintenanceContent() {
  const { t } = useApp();
  return (
    <section className="section prose">
      <h1 className="detailTitle">{t.maintH}</h1>
      <p>{t.maintP}</p>
      <div className="actions"><a className="button" href={waLink()} target="_blank" rel="noopener noreferrer">{t.chat} · {SITE.whatsappDisplay}</a></div>
      {SITE.hotline && <p>{t.hotline}: <a href={`tel:${SITE.hotline}`}>{hotlineDisplay(SITE.hotline)}</a></p>}
    </section>
  );
}
