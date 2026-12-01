import { useEffect, useState } from 'react';
import { SITE_URL, absoluteUrl } from '../lib/seo';
import { shareLinks } from '../lib/share';
import { langPath } from '../lib/lang-path';
import { useApp } from './AppProvider';

/** Share buttons on a product page (Owner decision P5): WhatsApp / Facebook / Telegram / X as plain links (they need the final domain, so they appear only when it is known) + "Copy link"
 *  (needs the browser clipboard, so it appears only after the page has loaded in a browser that has one). No tracking, no network scripts. */
export default function ShareButtons({ name, rest }: { name: string; rest: string }) {
  const { lang, t } = useApp();
  const [canCopy, setCanCopy] = useState(false);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => { setCanCopy(typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function'); }, []);
  const path = langPath(lang, rest);
  const links = SITE_URL ? shareLinks(absoluteUrl(SITE_URL, path), name) : [];
  if (links.length === 0 && !canCopy) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(SITE_URL ? absoluteUrl(SITE_URL, path) : location.origin + location.pathname); setState('copied'); }
    catch { setState('failed'); }
  };
  return (
    <div className="shareBlock">
      <h2 className="proseH">{t.shareH}</h2>
      <ul className="shareList">
        {links.map(l => <li key={l.id}><a className="chip shareLink" href={l.href} target="_blank" rel="noopener noreferrer" aria-label={`${t.shareOn.replace('{name}', l.name)} ${t.newTab}`} data-share={l.id}>{l.name}</a></li>)}
        {canCopy && <li><button type="button" className="chip shareLink" onClick={copy}>{t.copyLink}</button></li>}
      </ul>
      <p className="muted" role="status">{state === 'copied' ? t.copied : state === 'failed' ? t.copyFailed : ''}</p>
    </div>
  );
}
