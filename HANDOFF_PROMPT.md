# HANDOFF PROMPT (paste this whole file into a new Claude chat together with the latest zip)

You are continuing the build of **DREAMORA R1** (Sri Lankan flower catalogue + Bouquet Customization Lite + owner admin). The owner writes Sinhala: **reply in Sinhala**, keep answers short (phone screen), no jargon without a short explanation.

## First steps in every new chat
1. Unzip the attached zip. Read, in this order: `PROGRESS.md`, `BLUEPRINT_V3_1_ADDENDUM.md`, `BLUEPRINT_V3.md`, `README.md`, `ADMIN_SERVER.md`, `GATES.md`, `OPEN_CHECKLIST.md`.
2. Run `node --experimental-strip-types --no-warnings --test tests/*.test.mjs` as far as the environment allows. There is usually no network: see the last note in `PROGRESS.md` for where react/esbuild/sharp/Chromium already exist on the machine and how to link them. Say which tests could not run. Never claim a test passed that did not run.
3. Take the first `TODO` row of `PROGRESS.md` and do ONLY that task.

## Working rules (owner's instructions)
- One task at a time. After each task: run tests, update `PROGRESS.md` (status + what was NOT verified), bump the version in `package.json`, and give the owner a **new zip** `rbn_r1_vX.Y.Z_<task>.zip` (present it as a file). The owner may run out of chat limit at any time, so the zip must always be complete and self-explanatory.
- Do not add R2 features: no orders, checkout, payments, delivery, customer accounts, coupons, reviews, agents, AI. Never claim "order received/sent". Unknown price is never shown as 0.
- Never edit migrations 0001-0008 (0008 = T5, released in v0.12.0); add new numbered files (0009+). No secrets in code. No external scripts/fonts/CDNs on the public site.
- Money = integer LKR. Contact: WhatsApp 94761005744 (0761005744), hotline 0769734153, ransilubloom@gmail.com, Facebook https://www.facebook.com/share/1E4bLoYQsp/.
- Honest status: PostgreSQL SQL, real `pg`, restore test, deployment were never run. Say so until proven (task T10 adds CI for this).
- Sinhala/English parity for every user-visible text (a test enforces key parity in the admin). Sinhala text written by AI is marked "draft, owner to review".
- If something is ambiguous, ask the owner ONE question at a time (tappable options when possible).

## Owner decisions (all approved = do; "me" = owner does it)
P1 /si/ and /en/ URLs with hreflang · P2 show "updated on" date, keep old site if build fails · P3 budgets LCP<=2.0s, JS<=130KB, hero<=60KB · P4 Terms/Disclaimer page (draft, bilingual) · P5 social links in admin (Facebook, Instagram, TikTok, YouTube, Telegram, X, LinkedIn, Pinterest, Google Business; empty ones hidden) + share buttons (WhatsApp/Facebook/Telegram/X/copy link) on product pages · P6 phone in footer/contact, Facebook = option A · P7 taxonomy written to blueprint (done in addendum) · P8 WhatsApp text UTF-8, shorten long lists + "ask for full list", site language · P9 Sinhala search with Unicode normalisation, ZWJ/ZWNJ stripping, whitespace collapse + tests · P10 WCAG 2.2 AA, axe tests, skip link, focus · P11 NO tracking.
S1 scrypt p=3 (done) · S2 `admin:reset-mfa` tool (logged) + recovery-code guidance · S3 no e-mail reset in R1 · S4 automated+checklist security review (outside reviewer = owner) · S5 images stay in DB (addendum) · S6 restore-test + off-provider backup instructions.
A1 **replace Next.js by a small static builder (esbuild + React)** so it can be built and browser-tested here; remove `unsafe-inline` from CSP · A2 estimate wording (done) · A3 GitHub Actions workflow (PostgreSQL service, all tests, build) · A4 R2 bridge (done) · A5 Sinhala owner manual + photo guide + UptimeRobot steps.
X1 admin host = Render free to start (document paid upgrade) · X2 Contact page · X3 Gallery + maintenance/error page · X4 home hero/banner/featured editable in admin · X5 admin dashboard + sessions list/revoke · X6 export button (CSV/JSON, needs re-authentication) + unsaved-change warning + upload retry · X7 builder settings in admin (min/max, ribbon/card/wrap, bilingual disclaimer) · X8 slug-change redirect pages generated at build.
Owner (me): O1 domain, O2 lotus logo file, O3 real products/photos/prices, O4 Sinhala/English name review, O5 legal review of privacy/terms, O6 GitHub account + private repo. Do not invent logo, photos, prices, products.

## Task list (do in this order; details are in PROGRESS.md)
- **T2** `npm run admin:reset-mfa` (server-side, needs DATABASE_URL, audit entry, new recovery codes shown once, tests) · wire `needsRehash` into login so old p=1 hashes upgrade · document S2/S3 in ADMIN_SERVER.md.
- **T3** DONE (v0.10.0): Next.js replaced by `scripts/build-site.mjs` (esbuild + React). Pages: `site/`, home = `components/HomePage.tsx`.
- **T4** Language in URL: `/si/...` and `/en/...`, `/` -> `/si/`, hreflang + canonical, language switch = links.
- **T5** Migration `0008`: home content, social links, address/hours/delivery areas/map link (all optional), builder settings (min/max, card text, disclaimers), keep catalogue snapshot validation strict; update memory-repo + pg-repo + validate + tests.
- **T6** Admin pages for T5 data + dashboard + sessions + export + unsaved warning + upload retry; Sinhala/English parity.
- **T7** DONE (v0.14.0): Contact, Gallery, Terms, maintenance page, social + share buttons, "updated on" date, slug redirect pages.
- **T8** DONE (v0.15.0): WhatsApp message limits and Sinhala search normalisation, with tests.
- **T9** Accessibility (axe-style checks, skip link, focus) and size-budget check script (fails if JS > 130 KB or hero > 60 KB).
- **T10** `.github/workflows/ci.yml`: PostgreSQL service, `npm ci`, all tests incl. `db/tests/run.sh`, build.
- **T11** `OWNER_MANUAL_SI.md`, photo guide, UptimeRobot steps, security checklist review (`SECURITY_REVIEW.md`), backup/restore doc.
- **T12** Refresh `GATES.md` and `OPEN_CHECKLIST.md` honestly (only PASS with evidence).

## End of each reply
Give: what changed (files), tests run (pass/fail/not run), what is NOT verified, the zip, and "next task = Tn, shall I continue?".
