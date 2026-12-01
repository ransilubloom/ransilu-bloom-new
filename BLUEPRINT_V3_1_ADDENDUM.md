# Blueprint V3.1 addendum (owner decisions 2026-11-28)
BLUEPRINT_V3.md is kept unchanged. Where this addendum differs, THIS file wins.

## Corrections (A2, S5)
- **Estimate rule (A2):** the price estimate is computed in the visitor's browser from the *published catalogue snapshot* that was built into the site. It is a non-binding estimate. It is not calculated by a server and not authoritative. Replaces Blueprint section 10.4 wording "calculated from public server data".
- **Image storage (S5):** R1 stores processed pictures inside PostgreSQL (migration 0007; max 3 per product, 1 per main category; about 60-150 KB each) with usage monitoring and export. Object storage (Cloudflare R2) is moved to R2 scope. Replaces Blueprint sections 14.1 and 15.1 "object storage".
- **Password hashing (S1):** scrypt N=32768, r=8, p=3 (no Argon2id/native package in R1).
- **Password reset (S3):** no e-mail reset in R1 (no domain mail). Recovery = recovery codes + the `admin:reset-mfa` tool (task T2).
- **Analytics (P11):** none at launch. Demand = hosting traffic numbers + owner counting WhatsApp enquiries.
- **Facebook link (P6):** https://www.facebook.com/share/1E4bLoYQsp/ (hotline 0769734153 also shown).

## Reference taxonomy shipped by migration 0005 (P7; owner to review names)
- Categories (9): flower-bouquets, flower-arrangements, single-flowers-bunches, wedding-event-flowers, sympathy-condolence, gift-sets-hampers, garlands-traditional, seasonal-special, custom-orders.
- Occasions (12): birthday, anniversary, graduation, love-romance, congratulations, thank-you, get-well-soon, new-baby, sympathy, wedding, housewarming, religious-cultural.
- Flower types (8): roses, lilies, gerbera, chrysanthemums, carnations, orchids, tulips, mixed-flowers.
- Rose colours (8): red, pink, white, yellow, peach, orange, purple, cream.
(Sinhala/English display names are in `data/reference-data.json` and migration 0005.)

## Quality targets (P3, P10)
LCP <= 2.0 s, total JS <= 130 KB, hero image <= 60 KB, Lighthouse mobile run + real phone check are part of Gate 3. Accessibility: WCAG 2.2 AA, axe tests, skip link, visible focus, Sinhala screen-reader check.

## R1 -> R2 bridge (A4)
V5.1 (orders, payments, agents) stays deferred. Keep these hooks: immutable product codes, integer-LKR money, append-only audit log, `slug_redirects`, size units (`CODE:size`). R2 needs its own schema/migration plan; never import V5.1 tables into R1.
