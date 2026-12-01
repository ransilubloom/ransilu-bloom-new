// Serves the admin pages (server/admin-ui/*) from the same origin as the API, so the session cookie stays first-party.
// Only an explicit allow-list of files is served; nothing else on disk can be reached through this.
import { readFile } from 'node:fs/promises';

const DIR = new URL('./admin-ui/', import.meta.url);
const FILES: Record<string, { file: string; type: string }> = {
  '/admin': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/admin/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/admin/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/admin/i18n.js': { file: 'i18n.js', type: 'text/javascript; charset=utf-8' },
  '/admin/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
};

// No inline script or style anywhere, so the policy can be strict.
export const ADMIN_PAGE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export async function serveAdminPage(method: string, path: string): Promise<{ status: number; headers: Record<string, string>; body: Buffer } | null> {
  if (method !== 'GET' && method !== 'HEAD') return null;
  const hit = Object.hasOwn(FILES, path) ? FILES[path] : undefined;
  if (!hit) return null;
  const body = await readFile(new URL(hit.file, DIR));
  return { status: 200, headers: { ...ADMIN_PAGE_HEADERS, 'Content-Type': hit.type }, body: method === 'HEAD' ? Buffer.alloc(0) : body };
}
