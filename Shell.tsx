import { AppProvider } from '../components/AppProvider';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import HomePage from '../components/HomePage';
import BrowseView from '../components/BrowseView';
import PrivacyContent from '../components/PrivacyContent';
import TermsContent from '../components/TermsContent';
import ContactContent from '../components/ContactContent';
import GalleryContent from '../components/GalleryContent';
import MaintenanceContent from '../components/MaintenanceContent';
import RedirectContent from '../components/RedirectContent';
import ProductDetail from '../components/ProductDetail';
import NotFoundContent from '../components/NotFoundContent';
import { HAS_SAMPLE_DATA, getProductBySlug } from '../lib/products';
import { CATALOG } from '../lib/catalog-data';
import type { Route } from './routes';

function Page({ route }: { route: Route }) {
  switch (route.kind) {
    case 'home': return <HomePage />;
    case 'flowers': return <BrowseView />;
    case 'gallery': return <GalleryContent />;
    case 'contact': return <ContactContent />;
    case 'privacy': return <PrivacyContent />;
    case 'terms': return <TermsContent />;
    case 'maintenance': return <MaintenanceContent />;
    case 'redirect': return <RedirectContent to={route.to} />;
    case 'browse': return <BrowseView kind={route.browse} slug={route.slug} />;
    case 'product': { const p = getProductBySlug(route.slug); return p ? <ProductDetail product={p} /> : <NotFoundContent />; }   // drafts / hidden / unknown -> "not found"
    default: return <NotFoundContent />;
  }
}

/** The whole page. Rendered to HTML at build time, then hydrated in the browser with the same route. */
export default function Shell({ route }: { route: Route }) {
  if (route.kind === 'maintenance') {   // no menu, banner or footer: their links would lead into a site that is being updated
    return <AppProvider lang={route.lang} rest={route.rest}><main id="main"><Page route={route} /></main></AppProvider>;
  }
  return (
    <AppProvider lang={route.lang} rest={route.rest}>
      {HAS_SAMPLE_DATA && <p className="sampleBanner" role="note">SAMPLE DATA · නියැදි දත්ත — not real products or prices / සැබෑ නිෂ්පාදන හෝ මිල නොවේ. Development only.</p>}
      <SiteHeader />
      {CATALOG.home.bannerText && <p className="siteBanner" role="note">{CATALOG.home.bannerText[route.lang]}</p>}
      <main id="main"><Page route={route} /></main>
      <SiteFooter />
    </AppProvider>
  );
}
