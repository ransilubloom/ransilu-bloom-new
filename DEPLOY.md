# Deployment guide — Cloudflare (public site) + Render (admin) + Neon (database)

Status: **written but NOT yet executed end-to-end.** Nothing below has been run against real accounts. Follow it once on a staging copy and note every difference.

Before you start, the owner must confirm the current free-plan terms for commercial use of **Cloudflare, Render and Neon** (they change; this repository cannot check them), and decide the **final domain**.

## 0. What runs where
| Part | Host | Holds |
|---|---|---|
| Public website (static) | Cloudflare | HTML/JS + pictures downloaded at build time. No database, no login. |
| Admin server + admin pages | Render (owner only) | Node server, sessions, upload processing (`sharp`). Sleeps when idle (~1 min to wake). |
| Database | Neon (Singapore) | products, pictures (as bytes), owner account, audit log |

## 1. Neon (database)
1. Create a project in the **Singapore** region. Copy the connection string (must end with `?sslmode=require`). This is `DATABASE_URL` — treat it as a password.
2. On your computer (Node >= 22.6): `npm install`, then `DATABASE_URL='…' npm run db:migrate`. It applies `db/migrations/0001…0008` once each and refuses edited migrations. `0002` (optional DB role) may print a WARNING on some hosts: that is allowed.
3. **Never run `db/seed/*`** (sample data). The first real product will be `RBN-XXX-0001`.
4. Free-plan database size is limited; pictures are stored in it (about 60–150 KB each, max 3 per product, 1 per category). Watch the usage page.

## 2. Render (admin)
1. Push this folder to a **private** GitHub repository (`.env*`, `backups/`, `public/img` are git-ignored).
2. Render → New → Blueprint (uses `render.yaml`) or create a Web Service by hand: build `npm install --omit=dev`, start `npm run admin`, health check `/healthz`, Node 22.
3. Environment variables (see `ADMIN_SERVER.md`): `DATABASE_URL`, `ADMIN_SECRET_KEY`, `ADMIN_ORIGIN` (the exact `https://…onrender.com` address), `BOOTSTRAP_TOKEN` (random, >= 32 chars), `NODE_ENV=production`, `TRUST_PROXY=1`.
4. Open `https://<admin>/admin/` → "First time? Create the account" → enter the token, e-mail, strong password. **Save the authenticator key and the 10 recovery codes immediately** (shown once). Sign in with a 6-digit code.
5. Delete `BOOTSTRAP_TOKEN` from Render.
6. If `sharp` fails to install on Render, uploads answer "picture processing is not available" — check the build log.

## 3. Cloudflare (public site)
The public site is built by `scripts/build-site.mjs` (esbuild + React, no Next.js) into `./out`: plain HTML pages, one JS file (~78 KB gzip) and one CSS file.
1. Cloudflare -> Workers & Pages -> import the same GitHub repository. Build command `npm run build` (needs the normal `npm install` incl. dev dependencies: esbuild, react, react-dom), deploy command `npx wrangler deploy` (check the current wording on screen).
2. Build variables:
   - `RBN_CATALOG_URL` = `https://<admin>/api/public/catalog.json`
   - `RBN_REQUIRE_CATALOG_URL` = `1` (a build without it fails instead of publishing a stale catalogue)
   - `RBN_SITE_URL` = `https://<your final domain>` (enables sitemap, canonical links, link previews; the old name `NEXT_PUBLIC_SITE_URL` still works)
3. The build downloads the catalogue and every picture of published products from the admin server (waking it up if asleep; it retries for several minutes), then writes the site to `out/`.
4. `public/_headers` sets security headers. The CSP has no `unsafe-inline` (the build writes no inline scripts or styles). Checked in headless Chromium against the built site (`tests/site-browser.mjs`, no console errors); after the first live deploy still check the browser console.
5. Custom domain: attach it in Cloudflare, then set `RBN_SITE_URL` and rebuild.
6. Local preview: `npm run build && npm run preview` -> http://localhost:4173 (served with the same security headers).
7. Fonts: no external fonts are loaded (CSP `font-src 'self'`). Sinhala uses system fonts (Noto Sans Sinhala on Android, Sinhala Sangam MN on iPhone, Nirmala UI on Windows). A self-hosted Sinhala font file can be added later (see PROGRESS.md notes).

## 4. Publishing changes
Edit products/photos in the admin → **Publish**. The Publish page validates the catalogue, lists warnings (no photo, no known price, all out of stock) and writes an audit entry. If `DEPLOY_HOOK_URL` is set and your Cloudflare plan offers a build hook, it starts the rebuild; otherwise press "Retry deployment"/re-run the build in the Cloudflare dashboard. (Confirm which option exists on your plan.)

## 5. Backups and restore (do this before launch)
- `DATABASE_URL=… npm run backup` → `backups/rbn-….dump` (needs the PostgreSQL client tools). Contains private data: keep it encrypted and **outside Neon/Render/Cloudflare** (e.g. your computer + an encrypted cloud folder).
- `DATABASE_URL=… npm run export` → `backups/export-YYYY-MM-DD/` (portable JSON + pictures + manifest, no secrets).
- **Restore test** into a separate empty database: `DATABASE_URL=<live> RESTORE_DATABASE_URL=<empty scratch db> ./scripts/restore-test.sh backups/rbn-….dump`. It prints PASS/FAIL per table. **Not run yet** (no PostgreSQL where this was built).
- Proposed targets (owner to approve): data loss <= 24 h (backup daily or after big edits), restore <= 24 h.
- Recovery checklist: stop publishing → restore into a new Neon database → run `npm run db:migrate` → point `DATABASE_URL` to it → rotate `ADMIN_SECRET_KEY`? (only if it leaked; rotating it forces MFA re-enrolment) → check admin + public site → write down what happened.

## 6. Go-live checks
See `GATES.md` (honest PASS/FAIL list). Do not announce the site until Gates 4–5 are complete.

## Maintenance page and failed builds (T7)
- The build writes `/si/maintenance.html` and `/en/maintenance.html` (noindex, no menu). They are not linked from the site. If the host lets you choose a custom "site is being updated / error" page, point it to one of them. Cloudflare Pages/Workers static assets keep serving the LAST successful deployment when a build fails, so the maintenance page is mainly for planned work.
- `npm run build` writes to `out.new/` and replaces `out/` only when the whole build succeeded, so a failed local build never leaves a half-empty `out/`.
- Old product addresses become small forwarding pages (meta refresh). If you later want true HTTP 301 redirects, add a `public/_redirects` file at the domain step.
