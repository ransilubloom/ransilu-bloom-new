import Link from './Link';
import { CATALOG } from '../lib/catalog-data';
import { updatedDate } from '../lib/updated';
import { useApp } from './AppProvider';
import SocialLinks from './SocialLinks';

export default function SiteFooter() {
  const { t } = useApp();
  const updated = updatedDate(CATALOG.generatedAt);   // "updated on" date (P2); nothing when the snapshot has no valid date
  return (
    <footer>
      <p>{t.footer}</p>
      <nav className="footLinks" aria-label={t.footerNav}>
        <Link href="/contact/">{t.contact}</Link><Link href="/gallery/">{t.gallery}</Link><Link href="/privacy/">{t.privacy}</Link><Link href="/terms/">{t.terms}</Link>
      </nav>
      <SocialLinks />
      {updated && <p className="updatedOn">{t.updatedOn.replace('{date}', updated)}</p>}
    </footer>
  );
}
