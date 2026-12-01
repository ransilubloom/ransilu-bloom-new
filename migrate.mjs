// Applies db/migrations/*.sql in order to the database in $DATABASE_URL, once each, and remembers a checksum of every applied file.
// A migration that was already applied and has since been EDITED stops the run (migrations are never edited: add a new number instead).
//   npm run db:migrate            (needs: npm install, DATABASE_URL)
// NEVER runs db/seed (sample data) -- production starts with zero products.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIR = new URL('../db/migrations/', import.meta.url);
const NAME = /^\d{4}_[a-z0-9_]+\.sql$/;

export function listMigrations(dir = DIR) {
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) if (!NAME.test(f)) throw new Error('Unexpected file in migrations folder: ' + f);
  files.forEach((f, i) => { if (Number(f.slice(0, 4)) !== i + 1) throw new Error(`Migration numbers must be 0001, 0002, ... without gaps (problem near ${f})`); });
  return files.map(f => { const sql = readFileSync(new URL(f, dir), 'utf8'); return { name: f, sql, sum: createHash('sha256').update(sql).digest('hex') }; });
}

/** db = { query(sql, params) -> { rows } } (the node-postgres shape). Returns the names applied in this run. */
export async function migrate(db, dir = DIR, log = console.log) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Map((await db.query('SELECT name, checksum FROM schema_migrations')).rows.map(r => [String(r.name), String(r.checksum)]));
  const all = listMigrations(dir), applied = [];
  for (const m of all) {                                   // check everything before changing anything
    if (done.has(m.name) && done.get(m.name) !== m.sum) throw new Error(`${m.name} was edited after it was applied. Never edit a migration; add a new one.`);
  }
  for (const name of done.keys()) if (!all.some(m => m.name === name)) throw new Error(`Database has ${name} but the file is missing.`);
  for (const m of all) {
    if (done.has(m.name)) continue;
    log('applying ' + m.name);
    try { await db.query(m.sql); }                          // each file is one transaction (BEGIN/COMMIT) or one statement group, so a failure leaves nothing half-applied
    catch (e) {
      if (!m.name.includes('_optional')) throw e;
      log(`WARNING: optional migration ${m.name} failed (${e instanceof Error ? e.message : 'error'}); continuing. It will be retried on the next run. See the comment inside the file.`);
      continue;                                             // optional = nice-to-have (e.g. a database role some hosts do not allow); NOT recorded as applied
    }
    await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [m.name, m.sum]);
    applied.push(m.name);
  }
  log(applied.length ? `done: ${applied.length} applied` : 'database is up to date');
  return applied;
}

async function main() {
  const url = process.env.DATABASE_URL; if (!url) { console.error('Set DATABASE_URL'); process.exit(1); }
  let pg; try { pg = (await import('pg')).default; } catch { console.error('The "pg" package is missing. Run: npm install'); process.exit(1); }
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try { await migrate(pool); } finally { await pool.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error('ERROR:', e instanceof Error ? e.message : e); process.exit(1); });
