# Open checklist (tick when done)

## Owner decisions / files
- [ ] Final domain (needed for sitemap, canonical, link previews: set `NEXT_PUBLIC_SITE_URL`)
- [ ] Lotus logo file (not invented; link preview has no image until supplied)
- [ ] Block publishing products with 0 photos? (today: only a warning)
- [ ] Photos are centre-cropped to a square when the shape is up to 2:1 — OK?
- [ ] Confirm commercial-use terms: Cloudflare, Render, Neon
- [ ] Approve backup targets (RPO/RTO <= 24 h) and where the independent copy is kept
- [ ] Real products, photos (real only, no watermarks), prices, wrap-option prices; review Sinhala names of categories

## Must be run by you (could not be run here)
- [ ] `npm install && npm test` on a machine with PostgreSQL (or wait for the GitHub Actions task T10); send any failure
- [ ] `npm install && npm run build && npm run preview`, then open the site on a phone (Android + iPhone)
- [ ] `DATABASE_URL=… npm run db:migrate` on a clean Neon database
- [ ] Run the admin with the real `pg` driver; repeat the photo upload through it
- [ ] `./scripts/restore-test.sh` (PASS expected)
- [ ] Full flow: Publish -> Cloudflare rebuild -> pictures/prices visible on the live site
- [ ] Browser console on the live site: no blocked scripts or styles (CSP in `public/_headers`, now without unsafe-inline)

## Before launch
- [ ] Independent security review of login/MFA/upload
- [ ] Legal review of the privacy page
- [ ] `GATES.md`: every gate marked PASS with evidence
