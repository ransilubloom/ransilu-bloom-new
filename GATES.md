# Blueprint V3 release gates — honest status (v0.9.0)

Rule from the Blueprint: a gate is PASS only with evidence from the **deployed candidate**. Nothing has been deployed, so **no gate is PASS**. "Evidence" below is what exists today.

| Gate | Status | Evidence so far | Still missing |
|---|---|---|---|
| 0 Source audit & decisions | **OPEN** | Owner decisions recorded in the project brief and `README.md` | Owner sign-off of architecture, providers, cost; final domain; Lotus logo file; free-plan terms (Cloudflare, Render, Neon) |
| 1 Database/backend | **OPEN** | In-memory API tests (auth, MFA, products, images, publish) pass in `npm test` | SQL of migrations 0005/0006/0007, `server/pg-repo.ts`, `db/tests/*.sql` **never run on real PostgreSQL**; real `pg` driver run of `server/index.ts`; migrate on a clean Neon DB |
| 2 Admin | **OPEN (partly evidenced)** | Real Chromium (mobile viewport) runs: sign-in, product CRUD, photo upload/order/delete, category photo, first-owner setup, forgot-password (`tests/ui-smoke/`, manual) | Run against real PostgreSQL; Safari/Firefox; screen reader; independent security review of login/MFA |
| 3 Public website | **OPEN** | v0.10.0: Next.js replaced by an esbuild + React static builder; `tests/build-site.test.mjs` builds the real site (pages, head tags, no inline script/style, JS <= 130 KB gzip); `tests/site-browser.mjs` (headless Chromium, mobile viewport, real CSP headers): hydration, language switch, bouquet kept between pages, filters, 404, no console errors; render + filter logic tests | Real-device Sinhala font/low-bandwidth/accessibility checks; Lighthouse; Safari/Firefox; live deployment |
| 4 Security/privacy/backup | **OPEN** | Upload rejection tests (type, fake extension, huge, corrupt, bomb, animated, hidden payload); `_headers`; HSTS on admin; backup/export/restore scripts written; export test passes | Restore test **not run**; CSP tested only in headless Chromium (no `unsafe-inline`); not yet on the live site; legal review of privacy page; hosting terms; monitoring; dependency scan; independent security review |
| 5 Pre-launch owner review | **OPEN** | — | Real products, photos, prices, wrap prices, logo, content, SEO with final domain, check no order/payment wording |
| 6 Publish | **OPEN** | `DEPLOY.md`, `render.yaml` written | Deployment itself, live URL/SSL/cache/sitemap checks, rollback, owner approval |

## QA matrix (Blueprint §21) — what is covered by automated tests today
| Area | Covered | Not covered |
|---|---|---|
| Public/catalogue | published-only snapshot, zero-price never shown as 0, filters, draft/hidden image not public | Sinhala search on real devices; broken-image behaviour in a real browser |
| Builder | quantity caps, incomplete estimate, WhatsApp text (builder tests) | real-device check |
| Admin/auth | login throttle, TOTP replay, recovery-code single use, CSRF/Origin, sessions, bootstrap closes, password change, forgot-password | SSRF/IDOR review by a third party, CSP of the real site |
| Upload/storage | magic-byte check, size/pixel limits, metadata stripped, random names, max 3, replace/delete, public/private separation | orphan clean-up on interrupted uploads against real PostgreSQL |
| Database/ops | migration runner logic (fake DB) | everything on real PostgreSQL, concurrency test of the 3-photo trigger, restore test |
