import { CATALOG } from '../lib/catalog-data';
import { socialLinks } from '../lib/social';
import { useApp } from './AppProvider';

/** The owner's social links (admin Settings). Only filled-in links are shown; nothing at all when none is set. */
export default function SocialLinks({ heading }: { heading?: string }) {
  const { t } = useApp();
  const links = socialLinks(CATALOG.settings);
  if (links.length === 0) return null;
  return (
    <nav className="socialNav" aria-label={t.socialNav}>
      {heading && <h2 className="proseH">{heading}</h2>}
      <ul className="socialList">
        {links.map(l => <li key={l.id}><a href={l.href} target="_blank" rel="noopener noreferrer" data-social={l.id}>{l.name}<span className="srOnly"> {t.newTab}</span></a></li>)}
      </ul>
    </nav>
  );
}
