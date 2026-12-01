// Portable export (Blueprint V3 section 18): products, categories, reference lists, settings as JSON (Sinhala preserved) + every picture
// + a manifest linking product code, picture order, alt text and file. Contains NO passwords, MFA secrets, sessions or audit log.
//   npm run export            (needs DATABASE_URL and `npm install`)  -> backups/export-YYYY-MM-DD/
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function exportAll(repo, outDir, now = new Date()) {
  mkdirSync(new URL('images/', outDir), { recursive: true });
  const [products, cats, occ, types, cols, wraps, settings, imgs, catImgs, homeContent, builderSettings] = await Promise.all([repo.listProducts(), repo.listCategories(), repo.listTaxonomy('occasions'),
    repo.listTaxonomy('flower-types'), repo.listTaxonomy('colors'), repo.listWrapOptions(), repo.getSettings(), repo.listAllImages(), repo.listCategoryImages(), repo.getHomeContent(), repo.getBuilderSettings()]);
  const manifest = [];
  for (const im of imgs) {
    const data = await repo.getImageData(im.key); if (!data) throw new Error('Missing picture data for ' + im.key);
    writeFileSync(new URL('images/' + im.key, outDir), data);
    manifest.push({ productCode: products.find(p => p.id === im.productId)?.code ?? null, order: im.sortOrder, primary: im.isPrimary, file: 'images/' + im.key, altSi: im.altSi, altEn: im.altEn, width: im.width, height: im.height, bytes: im.byteSize });
  }
  for (const c of catImgs) {
    const data = await repo.getImageData(c.image.key); if (!data) throw new Error('Missing picture data for ' + c.image.key);
    writeFileSync(new URL('images/' + c.image.key, outDir), data);
    manifest.push({ categorySlug: c.categorySlug, file: 'images/' + c.image.key, altSi: c.image.altSi, altEn: c.image.altEn });
  }
  const catalog = { exportedAt: now.toISOString(), products: products.map(p => ({ ...p, updatedAt: p.updatedAt.toISOString() })), categories: cats, occasions: occ, flowerTypes: types, colors: cols, wrapOptions: wraps, settings, homeContent, builderSettings };
  writeFileSync(new URL('catalog.json', outDir), JSON.stringify(catalog, null, 2));
  writeFileSync(new URL('images-manifest.json', outDir), JSON.stringify(manifest, null, 2));
  return { products: products.length, images: manifest.length };
}

async function main() {
  const url = process.env.DATABASE_URL; if (!url) { console.error('Set DATABASE_URL'); process.exit(1); }
  const pg = (await import('pg')).default, { PgRepo } = await import('../server/pg-repo.ts');
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const day = new Date().toISOString().slice(0, 10), out = new URL(`../backups/export-${day}/`, import.meta.url);
    const r = await exportAll(new PgRepo({ query: (s, p) => pool.query(s, p) }), out);
    console.log(`exported ${r.products} products, ${r.images} pictures to backups/export-${day}/`);
  } finally { await pool.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error('ERROR:', e instanceof Error ? e.message : e); process.exit(1); });
