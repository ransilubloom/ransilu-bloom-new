import Link from './Link';
import { useApp } from './AppProvider';

export default function NotFoundContent() {
  const { t } = useApp();
  return <section className="section prose"><h1 className="detailTitle">{t.notFoundTitle}</h1><p>{t.notFoundP}</p><Link className="button" href="/">{t.home}</Link></section>;
}
