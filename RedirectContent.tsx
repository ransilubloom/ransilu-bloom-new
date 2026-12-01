import Link from './Link';
import { useApp } from './AppProvider';

/** An old product address (the owner changed the product's URL part). The page sends visitors on at once (meta refresh in <head>, no script) and always offers the plain link. */
export default function RedirectContent({ to }: { to: string }) {
  const { t } = useApp();
  return (
    <section className="section prose">
      <h1 className="detailTitle">{t.movedH}</h1>
      <p>{t.movedP}</p>
      <Link className="button" href={to}>{t.movedGo}</Link>
    </section>
  );
}
