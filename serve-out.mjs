// Local preview of the built site:  npm run build && npm run preview   -> http://localhost:4173  (static files from ./out, like the CDN does)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', process.env.RBN_OUT_DIR ?? 'out');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };
// Apply the '/*' block of out/_headers (same security headers as Cloudflare) so the preview/tests behave like the live site, including the CSP.
function globalHeaders() {
  try {
    const out = {}; let on = false;
    for (const line of readFileSync(path.join(OUT, '_headers'), 'utf8').split('\n')) {
      if (/^\S/.test(line) && !line.startsWith('#')) on = line.trim() === '/*'; else if (on && /^\s+[A-Za-z-]+:/.test(line)) { const i = line.indexOf(':'); out[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    }
    return out;
  } catch { return {}; }
}
export function serve(port = Number(process.env.PORT ?? 4173)) {
  const extra = globalHeaders();
  const s = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (p.includes('..')) { res.writeHead(400); return res.end(); }
    if (p.endsWith('/')) p += 'index.html';
    try { const f = path.join(OUT, p); const body = await readFile(f); res.writeHead(200, { ...extra, 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); res.end(body); }
    catch {   // like Cloudflare "404-page": the NEAREST 404.html (/en/x -> /en/404.html, /si/x -> /si/404.html, anything else -> /404.html)
      let dir = path.posix.dirname(p), body = null;
      for (;;) { try { body = await readFile(path.join(OUT, dir, '404.html')); break; } catch { if (dir === '/' || dir === '.') break; dir = path.posix.dirname(dir); } }
      if (body) { res.writeHead(404, { ...extra, 'Content-Type': TYPES['.html'] }); res.end(body); } else { res.writeHead(404); res.end('not found'); }
    }
  });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok(s)));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) serve().then(s => console.log('http://localhost:' + s.address().port));
