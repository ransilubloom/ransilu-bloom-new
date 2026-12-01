# DREAMORA — R1 Starter

This starter scaffold is for continuing development in Replit. It includes a Next.js front-end catalogue prototype and a Bouquet Customization Lite inquiry flow.

## Run in Replit
1. Create/import a Replit project and upload/extract this ZIP.
2. In Shell run `npm install`.
3. Run `npm run build` then `npm run preview` (static site on http://localhost:4173). There is no dev server any more: rebuild after a change.

## Prototype status / limitations
- Catalogue data is sample data in `lib/products.ts` (owner must replace). Contact settings: `lib/site.ts`. Texts: `lib/i18n.ts` (Sinhala + English). Builder/estimate/WhatsApp logic: `lib/builder.ts`.
- Bouquet customization only creates a manually initiated WhatsApp inquiry; it is not checkout or order placement.
- Admin, database, real product/image management, secure authentication, server-side validation, and production deployment are NOT implemented in this starter.
- Replace sample data, placeholder flower artwork and verify all prices before publishing.
- Blueprint V3 is included in this archive for implementation guidance.

## Update 2026-11-21 (Phase 1: front-end logic)
- Sinhala/English switch; price mode and availability are separate; unknown prices never shown as 0.
- Estimate is 'incomplete' when any item/option price is unknown; caps: 20 per item, 50 total.
- Hotline 0769734153 added; WhatsApp message is an inquiry (never claims an order).
- Fixed starter bug: total used `reduce(..., sum)` (runtime error).
- `npm test` runs logic tests (all passing). NOT yet verified: `next build` / visual check (needs `npm install`).

## Update 2026-11-21 (Phase 2)
- Product detail pages `/products/[slug]` (only `published` products; drafts/hidden give 404), photo gallery (placeholder until real photos are added via `images` in `lib/products.ts`).
- Shared header/footer, language and bouquet selection kept across pages (in memory only).
- Bilingual Privacy page (`/si/privacy/` and `/en/privacy/`, DRAFT, needs owner + legal review) and 404 page.
- `npm test`: 17 tests passing. NOT yet verified: `next build` and visual check.

## Update 2026-11-21 (Phase 3: database + free publishing)
- `db/migrations/0001_r1_schema.sql`: PostgreSQL R1 schema (categories, flower types, products with server-generated immutable codes, images, wrap options, site settings, append-only audit log, public views showing published products only). `0002_roles_optional.sql`: least-privilege reader role.
- `db/tests/run.sh` runs a throwaway PostgreSQL and checks constraints, immutability, public-view filtering, audit append-only, 40-way concurrent code generation. `lib/db-mapper.ts` converts DB rows to the app's Product.
- `npm test` now includes the real-PostgreSQL tests (skipped automatically if PostgreSQL server binaries are missing).
- Static-export config (`next.config.mjs`) + `wrangler.jsonc` + `DEPLOY.md` for free Cloudflare publishing.
- The website still reads `lib/products.ts` (not the database yet). Database wiring comes with the Admin (Phase 4).
- NOT yet verified: `next build` / `output: 'export'` / actual deployment (packages cannot be installed in the build environment).

## Update 2026-11-21 (Phase 4a: admin authentication core)
- See `ADMIN_AUTH.md`. New: migration 0003, `lib/auth/*`, auth tests (RFC 6238/4226 vectors, password, sessions, cookies, CSRF, rate limit) and real-PostgreSQL auth-schema tests.
- `npm test`: 34 tests passing. Still NOT wired to pages/APIs; `next build` still unverified.

## Update 2026-11-21 (Phase 4b: admin API server)
- `server/` (API handler, validation, PostgreSQL + in-memory repos, node:http adapter) — see `ADMIN_SERVER.md`.
- Migration `0004` closes a gap: a redirected old slug cannot be taken by another product.
- Fixed during testing: un-awaited async handlers inside try/catch (errors would have escaped as crashes).
- `npm test`: 37 tests passing; the full admin scenario (bootstrap, MFA, replay, throttle, idle timeout, product CRUD, settings, audit, recovery codes, password change, logout) runs against both the in-memory repo and real PostgreSQL.
- NOT yet verified: `server/index.ts` with the real `pg` package, `next build`, deployment.

## Update 2026-11-21 (Phase 4c: admin pages)
- `server/admin-ui/` + `server/static.ts`: sign-in, products (list/create/edit/stock/visibility), categories, contact settings, wrap options, password change, audit log; Sinhala/English; served by the same server at `/admin/`. See `ADMIN_SERVER.md`.
- No database changes (migrations untouched). `npm test`: 40 tests (38 pass, 2 skipped = need PostgreSQL binaries). New: `tests/admin-ui.test.mjs`.
- Verified in real Chromium (mobile viewport) with `tests/ui-smoke/` against the in-memory repo. NOT verified: other browsers (Safari/Firefox), a real `pg` database through the UI, `next build`, deployment, screen-reader use.
- Still missing: first-owner setup page, no "forgot password" flow (recovery = reviewed manual step), Phase 4d (publish to static site), Phase 5 (images), independent security review.

## Update 2026-11-21 (catalogue structure, v0.7.0)
- Migration `0005_catalog_taxonomy.sql` (0001–0004 untouched): 9 main categories, occasions, flower types, colours, extra categories per product, Small/Medium/Large size options with own price/availability, featured flag, photo size. See `ADMIN_SERVER.md`.
- Admin panel: product form now has extra categories, occasions, flower types, colours, featured, sizes with prices/notes, photo size; new pages for occasions / flower types / colours.
- `npm test`: 40 tests, 38 pass, 2 skipped. **The PostgreSQL parts of this change (migration 0005, `pg-repo.ts` relations/sizes SQL, `db/tests/catalog_tests.sql`, the PostgreSQL run of `tests/api.test.mjs`) could NOT be run where this was built (no PostgreSQL binaries). The in-memory versions pass and the real browser flow passes, but run `npm test` once on a machine with PostgreSQL (e.g. Replit) before relying on the SQL, and send me any failure.**
- Still missing: public catalogue pages and filters (Phase 4d), photo upload (Phase 5), sample (clearly marked) photos for site building, security review.

## Status at v0.8.0 (public catalogue + publishing, Phase 4d) — written from an inspection of the code and a full test run
- **Public site reads a generated snapshot** (`data/catalog.ts`), not hand-edited products. `npm run catalog:init` = real structure, ZERO products (the safe default). `catalog:sample` = clearly marked SAMPLE products + sample SVG pictures for designing only (`public/sample`, git-ignored). `catalog:sync` = the live published catalogue fetched from `$RBN_CATALOG_URL` (the admin server's `/api/public/catalog.json`). `prebuild` syncs automatically when `RBN_CATALOG_URL` is set and refuses CI/production builds that contain sample items.
- **Admin server**: `GET /api/public/catalog.json` (published products and active reference data only, rebuilt field by field and re-validated by the site's strict parser); `POST /api/admin/publish` (+ admin "Publish" page) validates the snapshot, writes an audit entry and optionally triggers a rebuild through `DEPLOY_HOOK_URL`.
- **Owner-editable site content (T5, migration 0008, admin API and admin screens done in T6)**: social links (Facebook keeps its own field; Instagram, TikTok, YouTube, Telegram, X, LinkedIn, Pinterest, Google Business; empty = hidden), optional address / opening hours / delivery areas / map link, home page texts + one banner line + number of featured products, and the bouquet-builder rules (minimum/maximum items, per-item maximum, note length, optional greeting-card message, own estimate note and inquiry disclaimer). Rules: every link is `https`; every text exists in BOTH languages or not at all; nothing is invented (empty = the built-in text / nothing shown). The same limits are enforced in three places: database CHECKs (0008), the admin API (`server/validate.ts`) and the strict snapshot parser (`lib/catalog.ts`, shared numbers in `lib/limits.ts`). A snapshot written before T5 still parses (missing = defaults); a field that is present but wrong stops the build. Social links, address, hours, delivery areas and map are stored and published but not shown yet (T7: Contact page, footer, share buttons). The hero PHOTO is not part of T5 (see PROGRESS).
- **Languages (T4)**: every public page exists twice, `/si/...` (Sinhala) and `/en/...` (English). `/` is a small page that goes to `/si/` and offers both languages as links. The language switch is a plain link to the same page in the other language; nothing about the language is stored in the browser. With `RBN_SITE_URL` set, every page has a canonical link and hreflang alternates (si, en, x-default = Sinhala) and `sitemap.xml` lists both versions. Each language has its own 404 page (`/si/404.html`, `/en/404.html`; the host shows the nearest one).
- **Public pages** (each under `/si/` and `/en/`): `/flowers`, `/category/[slug]`, `/occasion/[slug]`, `/flower-type/[slug]`, `/rose-colours/[slug]`, `/products/[slug]` with search and filters (size, price range, flower type, occasion, availability), per-size price display, bouquet inquiry via WhatsApp (no orders, no payments).
- Migration `0006_default_wrap_options.sql` (labels only, no prices). Migrations 0001–0005 untouched.
- `npm test`: 72 tests, 70 pass, 0 fail, 2 skipped (the two that need PostgreSQL server binaries). `tests/ui-render.test.mjs` renders the real components with react-dom/server; `tests/ui-browser/` is a manual Chromium check of the sample catalogue.
- NOT verified anywhere yet: `next build` / `output: 'export'` with the real Next.js, the PostgreSQL SQL of migrations 0005/0006 and `pg-repo.ts`, `server/index.ts` with the real `pg` driver, deployment.
- Still to do: photo upload (Phase 5), SEO + security headers + backup/restore + deployment + final gate (Phase 6), owner data (real products, prices, photos, wrap prices), independent security review, legal review of the privacy page, terms check of the free services, domain.

## Status at v0.9.0 (photos, SEO, first-owner setup, recovery, deployment files)
- **Phase 5 photos**: secure upload (content check by magic bytes, JPEG/PNG/WebP only, 6 MB, >= 500 px, metadata stripped, square 1000x1000 WebP, random names), bilingual alt text required, order/replace/delete, max 3 per product, one optional photo per main category (else a dark-green + gold colour card). Stored in the database (migration `0007`). The site build downloads the pictures of published products into `public/img/`.
- **Phase 6 (partly)**: `sitemap.xml`, `robots`, canonical + Open Graph (only when `NEXT_PUBLIC_SITE_URL` is set), `public/_headers`, HSTS on the admin, `scripts/migrate.mjs` (`npm run db:migrate`), `scripts/backup.sh`, `scripts/restore-test.sh`, `scripts/export.mjs`, `render.yaml`, `DEPLOY.md`, `GATES.md`.
- **Phase 3**: first-owner setup page (`#setup`) and forgot-password with a recovery code (`#recover`) in the admin; manual recovery if every code and the authenticator are lost: see `ADMIN_SERVER.md`.
- `npm test` needs `npm install` first (uses `sharp`). Browser checks (manual): `tests/ui-smoke/` (`server.mjs` + `smoke.py` + `photos.py`; `setup-server.mjs` + `setup.py`).
- **NOT verified anywhere**: real `next build`/static export; the PostgreSQL SQL of migrations 0005/0006/0007, `pg-repo.ts` and `db/tests/*.sql`; `server/index.ts` with the real `pg` driver; restore test; deployment; the full Publish -> rebuild -> site flow. Independent security review and legal review of the privacy page are still required.
- Open owner questions: see `OPEN_CHECKLIST.md`.

## Status at v0.9.0 (images, SEO, setup/recovery, backup scripts, deploy files)
- Phase 5 images (migration 0007, `server/images.ts`, admin photo screens, build-time download to `public/img`), SEO (`sitemap`, `robots`, canonical/OG need `NEXT_PUBLIC_SITE_URL`), `public/_headers`, `scripts/migrate.mjs`, `scripts/backup.sh` + `restore-test.sh`, `scripts/export.mjs`, first-owner setup page, password recovery by recovery code, `render.yaml`, `GATES.md`, `OPEN_CHECKLIST.md`.
- `npm test`: 89 tests, 87 pass, 0 fail, 2 skipped (need PostgreSQL binaries).
- NOT verified: real `next build`, PostgreSQL SQL (0005-0007, pg-repo, backup/restore scripts), real `pg` driver, deployment, security + legal review. See GATES.md and OPEN_CHECKLIST.md.

## Status at v0.10.0 (T3: Next.js replaced by a small static builder)
- `scripts/build-site.mjs` (esbuild + React) renders every page to HTML in `out/` and writes one fingerprinted JS and CSS file; `site/` holds the page shell, route list (`site/routes.ts`) and `<head>` tags (`site/meta.ts`). The old `app/` folder, `next.config.mjs` and the `next` package are gone; `components/HomePage.tsx` is the old home page; links are plain `<a>` (`components/Link.tsx`).
- The bouquet idea is kept while browsing in `sessionStorage` (this tab only, validated on load, never sent anywhere). Language is still remembered in `localStorage` until task T4 moves it into the URL.
- CSP no longer needs `unsafe-inline`. The external Google Fonts import was removed (it conflicted with the CSP); Sinhala uses system fonts for now.
- Env var `RBN_SITE_URL` replaces `NEXT_PUBLIC_SITE_URL` (old name still accepted). New: `npm run build`, `npm run preview`.
- `npm test`: 94 tests, 92 pass, 0 fail, 2 skipped (need PostgreSQL binaries); run here with react, react-dom, esbuild, sharp available. `tests/site-browser.mjs` is a manual Chromium check.
- NOT verified: real devices, Safari/Firefox, Lighthouse, the live Cloudflare deployment, PostgreSQL parts.
- **T6 (v0.13.0)**: admin Dashboard, Home page, Builder, Settings (social/address/hours/map), Devices (sign out other devices), Export (CSV/JSON, password + code again), unsaved-change warning, upload retry; business renamed to **DREAMORA** (`lib/brand.ts`, logo in `public/brand/`). Trademark/domain/social-name checks NOT done; logo files are a draft with substitute fonts. See PROGRESS.md.

## Status at v0.14.0 (T7: public pages)
- New pages in both languages: Contact (`/contact/`), Photo gallery (`/gallery/`), Terms & Disclaimer (`/terms/`, DRAFT, needs owner + legal review), and a maintenance page (`/si/maintenance.html`, `/en/maintenance.html`).
- Footer: Contact, Gallery, Privacy, Terms, the owner's social links (empty = hidden) and "Catalogue updated" date. Product pages: share buttons (WhatsApp, Facebook, Telegram, X need `RBN_SITE_URL`; "Copy link" always when the browser allows).
- Old product addresses (after the owner changed a product's URL part) forward to the new page. A failed build keeps the old site (`out/` is replaced only after a full successful build).
- `npm test`: 124 tests, 122 pass, 0 fail, 2 skipped (PostgreSQL binaries needed). Manual browser checks: `tests/site-browser.mjs` (cases default, `RBN_CASE=content`, `RBN_CASE=t7`).
- NOT verified: real devices, Safari/Firefox, PostgreSQL SQL of the new redirect query, real `pg` driver, deployment. See PROGRESS.md.

## Status at v0.15.0 (T8: WhatsApp limits, Sinhala search)
- WhatsApp inquiry is always a valid link (UTF-8, no half emoji) and never longer than 3000 characters: long lists are shortened with a line that asks the shop for the full list; the "inquiry only, not an order" line is always kept. The home page shows a hint when something was shortened.
- Search ignores zero-width joiners and other invisible characters, equal-looking Sinhala spellings, extra/odd spaces, full-width letters and digits.
- `npm test`: 135 tests, 133 pass, 0 fail, 2 skipped (PostgreSQL binaries needed). Manual browser checks: `tests/site-browser.mjs` (default, `RBN_CASE=content|t7|t8`).
- NOT verified: that WhatsApp accepts the maximum length on every phone (owner to test a long Sinhala message), real devices, Safari/Firefox, PostgreSQL, deployment.
