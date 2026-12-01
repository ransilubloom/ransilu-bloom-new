// Admin server entry point (plain Node, no framework). Run: npm run admin   (Node >= 22.6, needs the `pg` package: npm install)
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { handle, MAX_BODY_BYTES } from './app.ts';
import { MAX_UPLOAD_BYTES } from './images.ts';
import { serveAdminPage } from './static.ts';
import type { Deps } from './app.ts';
import { PgRepo } from './pg-repo.ts';
import { parseKey } from '../lib/auth/secretbox.ts';

export function createHttpServer(deps: Deps, opts: { trustProxy?: boolean } = {}) {
  const hsts = deps.config.production ? { 'Strict-Transport-Security': 'max-age=31536000' } : {};   // browsers must keep using https for the admin
  const server = http.createServer(async (req, res) => {
    const origWrite = res.writeHead.bind(res);
    res.writeHead = ((status: number, headers?: Record<string, string>) => origWrite(status, { ...hsts, ...(headers ?? {}) })) as typeof res.writeHead;
    const send = (status: number, headers: Record<string, string>, body: string) => { res.writeHead(status, headers); res.end(body); };
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/healthz') return send(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }, 'ok');
      if (url.pathname === '/' && (req.method === 'GET' || req.method === 'HEAD')) { res.writeHead(302, { Location: '/admin/', 'Cache-Control': 'no-store' }); res.end(); return; }
      const page = await serveAdminPage(req.method ?? 'GET', url.pathname);   // admin pages (Phase 4c); the API lives under /api/admin/
      if (page) { res.writeHead(page.status, page.headers); res.end(page.body); return; }
      const chunks: Buffer[] = []; let size = 0;
      const isUpload = (req.method === 'POST' || req.method === 'PUT') && /^\/api\/admin\/(products\/\d+\/images(\/\d+\/replace)?|categories\/\d+\/image)\/?$/.test(url.pathname);
      const limit = isUpload ? MAX_UPLOAD_BYTES : MAX_BODY_BYTES;   // only image routes may be large
      for await (const c of req) {
        size += (c as Buffer).length;
        if (size > limit + 1024) { send(413, { 'Content-Type': 'application/json', Connection: 'close' }, '{"error":"body_too_large"}'); req.destroy(); return; }
        chunks.push(c as Buffer);
      }
      const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map(s => s.trim()).filter(Boolean);
      const ip = opts.trustProxy && xff.length ? xff[xff.length - 1] : (req.socket.remoteAddress ?? 'unknown');   // rightmost = added by OUR proxy; leftmost can be forged
      const all = chunks.length ? Buffer.concat(chunks) : null;
      const out = await handle({ method: req.method ?? 'GET', path: url.pathname, ip, query: Object.fromEntries(url.searchParams), rawBody: isUpload && all ? all : undefined, body: all && !isUpload ? all.toString('utf8') : null,
        headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v])) }, deps);
      if (Buffer.isBuffer(out.body)) { res.writeHead(out.status, out.headers); res.end(req.method === 'HEAD' ? undefined : out.body); } else send(out.status, out.headers, JSON.stringify(out.body));
    } catch { if (!res.headersSent) send(500, { 'Content-Type': 'application/json' }, '{"error":"server_error"}'); }
  });
  server.headersTimeout = 15_000; server.requestTimeout = 30_000; server.keepAliveTimeout = 5_000;
  return server;
}

async function main() {
  const env = process.env, need = (k: string) => { const v = env[k]; if (!v) { console.error(`Missing environment variable ${k}`); process.exit(1); } return v; };
  const production = env.NODE_ENV === 'production';
  const origin = need('ADMIN_ORIGIN').replace(/\/+$/, '');          // exactly where the admin pages are served, e.g. https://admin.example.com
  if (production && !origin.startsWith('https://')) { console.error('ADMIN_ORIGIN must be https:// in production'); process.exit(1); }
  const secretKey = parseKey(need('ADMIN_SECRET_KEY'));
  const deployHookUrl = env.DEPLOY_HOOK_URL || undefined;   // optional: a Cloudflare/GitHub build-hook URL that rebuilds the website when you press Publish
  if (deployHookUrl && !deployHookUrl.startsWith('https://')) { console.error('DEPLOY_HOOK_URL must be https://'); process.exit(1); }
  let pg: { Pool: new (o: object) => { query: (s: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; end: () => Promise<void> } };
  try { pg = (await import('pg')).default ?? (await import('pg')); } catch { console.error('The "pg" package is missing. Run: npm install'); process.exit(1); }
  const pool = new pg.Pool({ connectionString: need('DATABASE_URL'), max: 5, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 10_000 });
  const repo = new PgRepo({ query: (s, p) => pool.query(s, p) });
  const server = createHttpServer({ repo, now: () => new Date(), config: { production, origin, secretKey, bootstrapToken: env.BOOTSTRAP_TOKEN, deployHookUrl } }, { trustProxy: env.TRUST_PROXY === '1' });
  const purge = setInterval(() => { pool.query('SELECT purge_old_auth_rows()').catch(() => {}); }, 3_600_000); purge.unref();
  const port = Number(env.PORT ?? 8787);
  server.listen(port, '0.0.0.0', () => console.log(`admin server listening on :${port}`));
  const stop = () => { server.close(() => pool.end().finally(() => process.exit(0))); setTimeout(() => process.exit(0), 5000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
