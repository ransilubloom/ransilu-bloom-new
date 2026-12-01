// Builds the public website into ./out (plain HTML + one small JS file + one CSS file). No Next.js.
//   npm run build            (needs: npm install; `prebuild` first syncs/validates the catalogue)
// Steps: 1) bundle the page code for Node and render every page to HTML  2) bundle the browser code (esbuild)  3) write pages, sitemap, robots, copy public/.
// Options (tests): { outDir, catalogModule (path of an alternative data/catalog.ts), publicDir, siteUrl }
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function buildSite(opts = {}) {
  const outDir = path.resolve(opts.outDir ?? process.env.RBN_OUT_DIR ?? path.join(ROOT, 'out'));
  const stage = outDir + '.new';   // the site is built here first; the old site is replaced only when EVERYTHING succeeded (owner decision P2: a failed build keeps the old site)
  const publicDir = opts.publicDir ?? path.join(ROOT, 'public');
  const siteUrl = opts.siteUrl ?? process.env.RBN_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  let esbuild; try { esbuild = await import('esbuild'); } catch { throw new Error('esbuild is missing. Run: npm install'); }
  const work = path.join(ROOT, '.build', String(process.pid) + '-' + Date.now());
  mkdirSync(work, { recursive: true });
  const catalogOverride = opts.catalogModule ? path.resolve(opts.catalogModule) : null;
  const useCatalog = { name: 'catalog-override', setup(b) { if (catalogOverride) b.onResolve({ filter: /(^|\/)data\/catalog(\.ts)?$/ }, () => ({ path: catalogOverride })); } };
  const env = { 'process.env.NODE_ENV': '"production"', 'process.env.RBN_SITE_URL': siteUrl ? JSON.stringify(siteUrl) : 'undefined', 'process.env.NEXT_PUBLIC_SITE_URL': 'undefined' };
  const common = { bundle: true, jsx: 'automatic', logLevel: 'error', plugins: [useCatalog], absWorkingDir: ROOT };

  // 1) server bundle -> render every page
  const serverFile = path.join(work, 'server.mjs');
  const prevSite = process.env.RBN_SITE_URL; if (siteUrl) process.env.RBN_SITE_URL = siteUrl;
  await esbuild.build({ ...common, entryPoints: ['site/entry-server.tsx'], outfile: serverFile, platform: 'node', format: 'esm', packages: 'external', target: 'node22' });
  const S = await import(pathToFileURL(serverFile).href + '?v=' + Date.now());

  // 2) browser bundle (JS + CSS), fingerprinted file names
  rmSync(stage, { recursive: true, force: true }); mkdirSync(path.join(stage, 'assets'), { recursive: true });
  const r = await esbuild.build({ ...common, entryPoints: ['site/entry-client.tsx'], outdir: path.join(stage, 'assets'), entryNames: '[name]-[hash]', format: 'esm', platform: 'browser', target: ['es2020', 'chrome90', 'safari15'], minify: true, define: env, metafile: true, legalComments: 'none' });
  const files = Object.keys(r.metafile.outputs).map(f => path.basename(f));
  const js = files.find(f => f.endsWith('.js')), css = files.find(f => f.endsWith('.css'));
  if (!js || !css) throw new Error('browser bundle incomplete');
  const assets = { js: '/assets/' + js, css: '/assets/' + css };

  // 3) pages (every page twice: /si/ and /en/; plus the language-less root, and one 404 page per language)
  const page = (route) => {
    const meta = S.metaFor(route);
    const data = JSON.stringify(route).replace(/</g, '\\u003c');
    return `<!doctype html>\n<html lang="${route.lang}">\n<head>\n${S.headHtml(meta, assets)}\n</head>\n<body>\n<div id="root">${S.renderBody(route)}</div>\n<script type="application/json" id="rbn-route">${data}</script>\n<script type="module" src="${assets.js}"></script>\n</body>\n</html>\n`;
  };
  const write = (rel, text) => { const f = path.join(stage, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };
  const routes = S.allRoutes();
  for (const route of routes) write(path.join(route.path, 'index.html'), page(route));   // /si/... and /en/...
  for (const lang of ['si', 'en']) write(`${lang}/404.html`, page(S.notFoundRoute(lang)));   // the host shows the nearest 404.html: English addresses get the English page
  for (const lang of ['si', 'en']) write(`${lang}/maintenance.html`, page(S.maintenanceRoute(lang)));   // not linked from the site; the host can show it while the site is being updated (see DEPLOY.md)
  write('404.html', page(S.NOT_FOUND));
  write('index.html', S.rootPageHtml(assets));   // "/" -> /si/ (plain page with a meta refresh and two language links)
  const base = S.SITE_URL;
  write('robots.txt', S.robotsTxt(base));
  if (base) write('sitemap.xml', S.sitemapXml(base, S.sitemapPaths(S.CATALOG)));   // no domain decided -> no sitemap (nothing is guessed)
  if (existsSync(publicDir)) cpSync(publicDir, stage, { recursive: true });
  if (prevSite === undefined) delete process.env.RBN_SITE_URL; else process.env.RBN_SITE_URL = prevSite;
  rmSync(work, { recursive: true, force: true });
  const gz = f => gzipSync(readFileSync(path.join(stage, 'assets', f))).length;
  const jsGzipBytes = gz(js), cssGzipBytes = gz(css);
  rmSync(outDir, { recursive: true, force: true }); renameSync(stage, outDir);   // the old site is gone only now, after a complete successful build
  return { outDir, pages: routes.length + 6, assets, jsGzipBytes, cssGzipBytes, routes };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  buildSite().then(r => console.log(`built ${r.pages} pages into ${path.relative(ROOT, r.outDir)}/  (JS ${(r.jsGzipBytes / 1024).toFixed(1)} KB gzip, CSS ${(r.cssGzipBytes / 1024).toFixed(1)} KB gzip)`))
    .catch(e => { console.error('Build failed: ' + (e instanceof Error ? e.message : e)); process.exit(1); });
}
