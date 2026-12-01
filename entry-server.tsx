import { renderToString } from 'react-dom/server';
import Shell from './Shell';
import { allRoutes, maintenanceRoute, NOT_FOUND, notFoundRoute, type Route } from './routes';
import { headHtml, metaFor, rootPageHtml } from './meta';
import { CATALOG } from '../lib/catalog-data';
import { sitemapPaths, sitemapXml, robotsTxt, SITE_URL } from '../lib/seo';

export { allRoutes, maintenanceRoute, NOT_FOUND, notFoundRoute, metaFor, headHtml, rootPageHtml, sitemapPaths, sitemapXml, robotsTxt, SITE_URL, CATALOG };
export const renderBody = (route: Route) => renderToString(<Shell route={route} />);
