// Usage (run through package.json scripts):
//   catalog:init    -> data/catalog.ts = real structure, ZERO products        (the committed/production default)
//   catalog:sample  -> data/catalog.ts = SAMPLE products + public/sample/*.svg (for designing and testing only)
//   catalog:sync    -> data/catalog.ts = the live published catalogue fetched from $RBN_CATALOG_URL (the admin server)
//   prebuild        -> runs automatically before `npm run build`: syncs when RBN_CATALOG_URL is set, then checks the result
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attachSampleImages, catalogModuleSource, initialCatalog, sampleCatalog } from './catalog-lib.mjs';
import { catalogToJson, parseCatalog } from '../lib/catalog.ts';

const OUT = process.env.RBN_CATALOG_OUT ? pathToFileURL(process.env.RBN_CATALOG_OUT) : new URL('../data/catalog.ts', import.meta.url);   // RBN_CATALOG_OUT: tests only
const sleep = ms => new Promise(r => setTimeout(r, ms));
const write = (json, source) => writeFileSync(OUT, catalogModuleSource(json, source));

export async function fetchCatalog(url, { fetchImpl = fetch, tries = 4, waitMs = 20_000, timeoutMs = 70_000 } = {}) {
  const u = new URL(url);
  const local = ['127.0.0.1', 'localhost'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) throw new Error('RBN_CATALOG_URL must be https:// (http only for localhost)');
  let last;
  for (let i = 1; i <= tries; i++) {   // the free admin server sleeps when idle and needs about a minute to wake up
    try {
      const res = await fetchImpl(u, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return parseCatalog(await res.json());   // strict: throws on anything malformed
    } catch (e) { last = e; if (e instanceof Error && e.message.startsWith('Invalid catalogue')) throw e; if (i < tries) await sleep(waitMs); }
  }
  throw new Error('Could not fetch the catalogue: ' + (last instanceof Error ? last.message : last));
}

const IMG_OUT = process.env.RBN_IMG_OUT ? pathToFileURL(process.env.RBN_IMG_OUT.replace(/\/?$/, '/')) : new URL('../public/img/', import.meta.url);   // RBN_IMG_OUT: tests only
const IMG_PATH = /^\/img\/([a-f0-9]{32}\.webp)$/;

/** Downloads every picture the catalogue uses from the admin server into public/img/ so the public site never depends on the (sleeping) admin server.
 *  Old files are removed first. Any missing/invalid picture stops the build (better than a broken live site). */
export async function syncImages(catalog, catalogUrl, { fetchImpl = fetch, timeoutMs = 70_000, outDir = IMG_OUT } = {}) {
  const base = new URL(catalogUrl).origin;
  const srcs = new Set();
  for (const p of catalog.products) for (const im of p.images ?? []) srcs.add(im.src);
  for (const c of catalog.categories) if (c.image) srcs.add(c.image.src);
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) rmSync(new URL(f, outDir), { force: true });
  let n = 0;
  for (const src of srcs) {
    const m = IMG_PATH.exec(src);
    if (!m) { if (src.startsWith('/img/')) throw new Error('Malformed picture address: ' + src); continue; }   // https:// and dev /sample/ addresses are not ours
    let res, buf;
    for (let i = 0; i < 3; i++) {
      try { res = await fetchImpl(`${base}/api/public/images/${m[1]}`, { signal: AbortSignal.timeout(timeoutMs) }); if (res.ok) { buf = Buffer.from(await res.arrayBuffer()); break; } } catch { /* retry */ }
    }
    if (!buf) throw new Error('Could not download picture ' + m[1] + (res ? ' (HTTP ' + res.status + ')' : ''));
    if (buf.length < 100 || buf.length > 2_000_000 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') throw new Error('Downloaded file is not a valid WebP picture: ' + m[1]);
    writeFileSync(new URL(m[1], outDir), buf); n++;
  }
  return n;
}

/** Refuses to build a CI/production deployment that contains sample items. */
export function assertNoSampleInProduction(catalog, env = process.env) {
  const inCi = Boolean(env.CI || env.WORKERS_CI || env.CF_PAGES);
  if (inCi && !env.RBN_ALLOW_SAMPLE && catalog.products.some(p => p.isSample)) throw new Error('The catalogue contains SAMPLE products. Refusing to build for deployment. Run `npm run catalog:init` or `catalog:sync`.');
}

async function main() {
  const cmd = process.argv[2];
  if (cmd === 'init') { write(initialCatalog(), 'init'); console.log('data/catalog.ts: real structure, 0 products'); }
  else if (cmd === 'sample') {
    const c = sampleCatalog(), files = attachSampleImages(c);
    mkdirSync(new URL('../public/sample/', import.meta.url), { recursive: true });
    for (const [f, svg] of Object.entries(files)) writeFileSync(new URL('../public/sample/' + f, import.meta.url), svg);
    write(catalogToJson(parseCatalog(c)), 'sample'); console.log(`data/catalog.ts: ${c.products.length} SAMPLE products (development only)`);
  } else if (cmd === 'sync' || cmd === 'prebuild') {
    if (process.env.RBN_CATALOG_URL) {
      const c = await fetchCatalog(process.env.RBN_CATALOG_URL);
      const imgs = await syncImages(c, process.env.RBN_CATALOG_URL);   // pictures first: if one fails, data/catalog.ts is not changed
      write(catalogToJson(c), 'sync ' + new URL(process.env.RBN_CATALOG_URL).origin); console.log(`data/catalog.ts: ${c.products.length} published products fetched (generated ${c.generatedAt}), ${imgs} pictures downloaded`);
    } else if (cmd === 'sync') throw new Error('Set RBN_CATALOG_URL, e.g. https://your-admin.onrender.com/api/public/catalog.json');
    else if (process.env.RBN_REQUIRE_CATALOG_URL) throw new Error('RBN_REQUIRE_CATALOG_URL is set but RBN_CATALOG_URL is missing: refusing to build and publish whatever happens to be committed in data/catalog.ts');   // protects a live site from a lost build variable
    else console.log('RBN_CATALOG_URL not set: building with the catalogue already in data/catalog.ts');
    const { CATALOG_JSON } = await import(OUT.href);
    const cat = parseCatalog(CATALOG_JSON); assertNoSampleInProduction(cat);
    console.log(`catalogue OK: ${cat.products.length} products, ${cat.categories.length} categories`);
  } else { console.error('usage: catalog.mjs init | sample | sync | prebuild'); process.exit(2); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error('ERROR:', e instanceof Error ? e.message : e); process.exit(1); });
