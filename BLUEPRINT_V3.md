# DREAMORA — MASTER BLUEPRINT V3.0
## Release 1: Flower Catalogue + Bouquet Customization Lite + Owner Admin
**Owner-review / coding baseline | 20 November 2026 | LKR | Asia/Colombo**

> **Document status:** Final planning blueprint draft for the owner to use as the implementation guide. It is not a claim that the website, production database, authentication, image pipeline, hosting, tests or deployment already exist. The owner should approve this blueprint before coding. No code, migration, deployment or test execution is performed by this blueprint.

## 1. Executive decision
DREAMORA Release 1 is a mobile-first public flower catalogue and bouquet discovery/customization experience. Customers can browse flower products, see photos, price and availability, choose flowers and simple bouquet options, see a selection summary and estimated total when the owner has configured prices, then initiate a WhatsApp inquiry. The website does **not** create, store, accept, confirm or manage online orders in R1. No checkout, payment, customer account, delivery booking or order status system is enabled.

**R1 product statement:** Public Flower Catalogue + Product Discovery + Bouquet Customization Lite + Price Display + Real Backend + Secure Owner Admin.

**Not R1:** Online ordering, checkout, payment, order records, customer account/CRM, delivery workflow, stock reservation, payment gateway, commission/agent system, automated WhatsApp messaging or AI/MCP agent.

The R1 bouquet builder is a visual/selection helper only. The selection is held temporarily in the browser and is not treated as an order. WhatsApp is a customer-initiated handoff; the website must not claim it sent a message or received a booking.

## 2. Business identity and contact settings
- Brand: DREAMORA.
- Business WhatsApp: **0761005744**; international digits **94761005744**; link **https://wa.me/94761005744**.
- Email: **ransilubloom@gmail.com**.
- Facebook: **https://www.facebook.com/share/1E4bLoYQsp/**.
- Country/currency/time zone: Sri Lanka / LKR / Asia-Colombo.
- Business address, hours, delivery areas, map pin and other details are optional and owner-editable; do not invent them.
- Contact information and links must be editable in Admin, with validation and safe rendering.

## 3. Release boundaries and roadmap
### R1 — Catalogue and customization (launch)
- Public browsing, category/type filters, search, product details, availability and prices.
- Bouquet Customization Lite with configurable selection rules, wrapping/ribbon/card options where enabled, summary, price estimate and WhatsApp inquiry handoff.
- Secure single-owner admin, product/category/type/image/content/settings management.
- Public SEO/social previews, bilingual Sinhala and English, accessibility, backup/export, monitoring and security.
- No saved enquiries/order persistence. No payment or delivery operations.

### R2 — Explicitly deferred
- Saved enquiries, order records, unique order references, customer accounts or CRM.
- Checkout, online payments or bank-transfer payment verification for website orders.
- Delivery/collection selection, scheduling, courier tracking, order statuses, stock reservations and inventory automation.
- Advanced bouquet builder with order-linked saved designs, pricing rules, approval workflow or substitutions.
- Offers/coupons, loyalty, wishlists, reviews, invoices, quotations, agent/commission, finance modules, notification automation, AI assistant or MCP integration.
- These must remain absent or visibly disabled and labeled “Not Available Yet” if they are previewed. Never make a disabled control appear functional.

## 4. V4.2 source package audit and preservation
### 4.1 Package components observed
The V4.2 ZIP inventory contains:
- `01_SPECIFICATION`: master development specification.
- `02_DATABASE`: baseline migration `0000_baseline_v41.sql`, correction migration `0001_v41_corrections.sql`, database tests/fixtures/scripts, README and SHA manifest.
- `03_REPLIT_PROMPTS`: phased Replit implementation prompts.
- `04_BRAND_ASSETS`: original logo and logo-integrity note.
- `05_CHECKLISTS`: owner decisions and launch checklist.
- `06_PERFORMANCE_AND_SECURITY`: security requirements and performance budget.
- `07_APP`: Node.js reference app and tests.
- `08_TRACEABILITY`: traceability matrix, gap analysis, changelog and retest evidence.
- `09_PHASE0_EVIDENCE`: included raw database, concurrency, schema, RLS and reference-app test evidence.
- `99_ARCHIVE_V4_1`: retained V4.1 specifications, schema and historical docs.
No nested ZIP was listed in the inspected archive.

### 4.2 Evidence interpretation
Package evidence reports database test runs (141 passing in an included run), concurrency test runs (13 passing in an included run), and reference-app retest (36 passing). These are **historical package evidence**, not fresh reruns and not proof of production readiness. The package does not contain the production Next.js public website, production API/backend, production Admin Panel, deployed authentication, production image-processing pipeline, CI/CD or deployed hosting. Fresh production tests are required.

### 4.3 Preserve but do not blindly transplant
Preserve the original V4.2 ZIP, its migrations, specification, prompts, logo, test outputs, traceability and archived V4.1 files. Keep an immutable baseline and add new, versioned migration files; never rewrite historical migrations in place. Reuse concepts and code only after review for R1 relevance, security and maintainability. Keep R2 modules traceable and archived rather than silently deleting them.

### 4.4 V4.2 open findings to close or explicitly defer
- **F-14:** managed PostgreSQL `BYPASSRLS` compatibility/provider-role behavior must be verified against the chosen host. Do not assume provider compatibility.
- **F-18:** idempotency response leakage and ownership/scope rules; R1 does not need order idempotency, but any reused service must be reviewed.
- **F-19:** payment webhook grants; payment gateway is deferred and webhook surface must not be enabled in R1.
- **F-20:** OTP storage/hashing concerns; OTP features not needed for R1 owner auth unless a chosen auth provider requires them. No plaintext secrets/OTP in logs or database.
- **F-21:** auth, privacy, cancellation and upload-audit structures; build only required R1 structures with evidence.
- **F-22:** coupon atomicity, owner-rights views, dual stock model and refund rules; R1 does not enable coupons, refunds or order inventory.
- **F-23:** reference app cents vs database monetary representation; define one canonical R1 currency representation and document conversions. Use integer minor units (BIGINT) if sub-rupee amounts are supported; otherwise integer LKR. No floating-point money.
- **F-24:** secure first-owner bootstrap; documented one-time setup, audit, disabled after setup.
- OWNER-36 or other unresolved V4.2 role decisions: review before carrying any RBAC implementation into production; R1 is single-owner administration.

## 5. User journeys
### 5.1 Customer browsing
1. Open website on phone/desktop.
2. Browse Home, categories, flower types, search and gallery.
3. Open product page with photos, bilingual description, price/price state, code and availability.
4. Select product or begin customization.
5. Build a temporary bouquet selection using allowed flowers and options.
6. Review items, quantities, configured options, estimated subtotal/total and estimate disclaimer.
7. Edit or clear selection.
8. Tap WhatsApp inquiry; open a prefilled message on WhatsApp. Customer must send it themselves.
9. Website does not record that inquiry, confirm availability, reserve stock or create an order.

### 5.2 Admin
Owner securely signs in; views dashboard; creates/edit product/category/type; uploads and manages images; sets price/availability/visibility; edits homepage and contact/settings; manages builder options/rules; previews; publishes; exports; views audit history; manages own session/password/MFA; logs out.

## 6. Public website pages and navigation
- Home: brand, curated hero, featured categories/products, CTA to catalogue and builder, WhatsApp CTA.
- Catalogue: browse all public products, filters and search, sorting only if meaningful.
- Categories: reusable categories, active products and empty-state behavior.
- Flower types: separate reusable type taxonomy and filter.
- Product detail: permanent code, bilingual name/description, gallery, price status, availability, category/type, builder-add action when eligible, related products where curated.
- Bouquet Customization Lite: select eligible products/flowers and options; display summary/estimate; reset/edit; WhatsApp handoff.
- Gallery: curated photos, subject to privacy/rights and owner approval.
- Contact: WhatsApp/email/Facebook and optionally owner-configured address/hours/map.
- Privacy policy: Sinhala and English.
- 404, unavailable/error page, maintenance state.
- Header/footer, language switch and accessible navigation.

## 7. Languages, content and accessibility
- R1 language support: Sinhala and English only. Tamil is not included in R1 unless owner approves scope and content availability.
- Product name/description, category/type labels, builder labels, wrapping/ribbon/card labels, homepage and policies must have bilingual content where applicable.
- Do not machine-translate and publish without owner review where translation quality affects meaning.
- Use a reliable Sinhala font and fallback stack.
- Accessible contrast, visible focus, keyboard navigation, semantic heading structure, alt text, accessible image controls, reduced-motion preference, input labels and error announcements.
- Search should match Sinhala/English name, description, product code and taxonomy labels as feasible.

## 8. Product catalogue data rules
Each product should have:
- Stable database ID.
- Permanent product code (e.g. `RBN-ROS-0001`) unique, generated server-side and never reused or edited after creation.
- Slug and permanent product URL; slug changes create redirects where feasible.
- Sinhala/English names and descriptions.
- Category and flower-type references (separate, reusable records).
- Price or price mode: `PRICE_SET`, `ASK_FOR_PRICE`, `PRICE_MAY_CHANGE`. When a price is set, display LKR clearly.
- Availability status: `AVAILABLE`, `OUT_OF_STOCK`, `ASK_FOR_PRICE`, `PRICE_MAY_CHANGE` (availability and price-mode are distinct fields; avoid ambiguity in schema).
- Multiple images, alt text, ordering and one optional primary image.
- Builder eligibility and configuration metadata, if used.
- Visibility/publication state: draft, published, hidden, archived.
- Created/updated timestamps and audit attribution.

Rules:
- Codes are unique at database level, generated atomically; prefix/sequence behavior is documented.
- Code remains immutable; archive rather than delete where history or external links may matter.
- Archived codes are never reissued.
- Draft/hidden products are not accessible through public APIs, search, sitemap or guessed direct URLs; admin access remains authorized.
- Out-of-stock products may remain visible with clear status, but cannot be selected as available builder components unless owner explicitly configures a non-stock item.
- Ask for Price and Price May Change must not misleadingly show zero as a confirmed price.
- Product price and option price are display estimates only and do not create a contractual checkout/order.

## 9. Categories and flower types
Separate reusable taxonomy tables/records:
- Category: bilingual name, slug, optional description/image, ordering, active state, audit timestamps.
- Flower type: bilingual name, slug, optional description, active state.
- Product links to category and flower type via validated FK.
- Safe archive rules: if linked products exist, disable/archive rather than destructive delete unless a reviewed migration/data rule permits.
- Filter URLs may be shareable and canonicalized.

## 10. Bouquet Customization Lite — R1
### 10.1 Purpose
A visual, temporary tool that helps customers assemble a bouquet idea and understand a rough price. It is not an order form, inventory reservation, purchase promise or stored customer request.

### 10.2 Owner-configurable elements
- Eligible products/flower selections, minimum/maximum quantities and optional per-item limits.
- Optional bouquet size tier or selection group (only where owner has configured it).
- Wrapping choices, ribbon choices and greeting-card choice/text, if configured.
- Option price or `no estimate / ask` state.
- Availability and visibility of each option.
- Displayed estimate and disclaimer text, bilingual.

### 10.3 Customer behavior
- Add/remove selection and adjust quantity within limits.
- Choose enabled options.
- Display selection summary, quantities and image thumbnails where useful.
- Show a total estimate only if all selected components/options have valid configured prices. If any item is `ASK_FOR_PRICE` or `PRICE_MAY_CHANGE`, clearly show estimate incomplete/subject to confirmation instead of treating it as zero.
- Do not calculate delivery fees, tax, discounts or a final order total unless a later approved feature defines them.
- Reset selection and continue browsing.
- Optional WhatsApp message includes product codes/names, quantities, selected options and estimate disclaimer. The prefilled text must not imply the shop accepted the order.
- Builder state is temporary browser state; no backend record, account, analytics profile or order history. Do not store sensitive personal data. If local browser persistence is offered, make it optional, short-lived and clear; default recommendation is in-session only.

### 10.4 Limits and error behavior
- Configure sensible item/quantity caps to prevent abuse and unrealistic selection.
- Reject malformed/unknown product and option IDs from estimate calculations; calculations should be based on public server data where needed to prevent tampering, while the client remains non-authoritative.
- Clear state when items become hidden/unavailable; explain that availability/price must be confirmed through WhatsApp.
- No AI-generated visual mockup or image compositing in R1 unless separately approved and scoped.

## 11. WhatsApp and external links
- Click-to-chat only: `https://wa.me/94761005744`.
- Prefill only the customer’s chosen bouquet details and a brief disclaimer. The user sends the message manually.
- Avoid exposing private admin or database data in the prefilled message.
- Link opens a separate app/site; handle fallback gracefully.
- Facebook and email links are owner-editable; validate allowed schemes and safe URL formats.
- Never state “order received,” “booking confirmed” or “message sent” from the website.

## 12. Admin panel — R1
Single owner role initially. No agent, staff, customer or finance roles in R1 unless owner approves a later scope change.
- Dashboard: products count, drafts, hidden, out-of-stock and basic activity; no sensitive analytics unless justified.
- Product CRUD: create, edit, preview, publish/unpublish, hide, archive, restore (if permitted); code auto-generation; bilingual content; category/type; price state; availability; builder eligibility.
- Images: upload multiple, reorder, select primary, alt text, replace, delete/archive; confirm destructive action.
- Categories and flower types: CRUD, bilingual labels, order, active/archive.
- Builder settings: eligible products/groups/options, limits, wrapping/ribbon/card choices, pricing and bilingual disclaimers.
- Home content: hero text/image, featured products, banners/sections, CTA.
- Site settings: WhatsApp, email, FB, business address/hours/delivery areas/map (optional), site name, policies, SEO defaults, language labels.
- Export: product/category/type/settings data to CSV/JSON; image manifest and image archive/export where feasible.
- Audit log: admin actions and changes.
- Security settings: password, MFA setup/recovery, active sessions and revoke all/individual sessions.
- Mobile admin usability: responsive forms, safe save/preview, upload progress/retry, clear validation/errors, confirmation for destructive operations, unsaved-change warning.
- No client-side database access or secrets. All mutations go through authorized server-side APIs.

## 13. Authentication and admin security
Recommended architecture is a secure, provider-supported authentication solution or reviewed server-side auth implementation. Do not custom-build password/MFA cryptography without expert review.
- Single-owner account, no shared credential.
- Strong password, password hashing with Argon2id if custom password storage is selected; otherwise use a verified auth provider’s standard secure implementation.
- MFA (TOTP) required for owner admin before launch; secure one-time recovery codes stored hashed and displayed only at issuance.
- Password reset via verified secure process, rate-limited and audited; no password or reset token in logs.
- Session IDs rotated at login and privilege changes; secure cookies: HttpOnly, Secure in production, SameSite appropriately set; short inactivity and absolute lifetime defined.
- Individual session listing/revocation and revoke-all.
- Rate limits on login/reset/MFA; lockout or progressive delays; alert on suspicious activity.
- Re-authentication for sensitive operations (password/MFA change, bulk archive, export, bootstrap).
- One-time admin bootstrap: secure secret or provider-controlled setup, documented, audited and disabled after first owner created.
- Authorization checks on every server-side operation, not UI only.
- CSRF protection where cookie-based mutation requires it; strict origin validation.
- Audit events cannot be edited via Admin UI; minimize secret/PII capture.
- Security headers, CSP, HSTS after HTTPS, X-Content-Type-Options, frame protection, Referrer-Policy, Permissions-Policy; verify compatibility before enforcing CSP.
- No secrets in source code, logs, client bundle, or repository; use deployment secret management.
- Dependency review, updates, vulnerability scanning and incident process.

## 14. Backend, architecture and database
### 14.1 Proposed R1 stack (subject to provider/terms verification)
- Frontend: Next.js with server-rendered/public pages and admin routes.
- Backend: server-side API/route handlers or dedicated server; no browser-to-database credentials.
- Database: managed PostgreSQL.
- Image/object storage: private/admin upload pathway and public delivery of approved published images, with provider-managed storage/CDN where suitable.
- Authentication: selected secure auth service/server sessions.
- Deployment: selected hosting platform with documented commercial-use eligibility, limits and portability.
- Keep provider-specific logic isolated and exportable.

### 14.2 Minimum R1 database entities
Proposed entities (not an existing verified production schema):
- `admin_users` or provider auth identity mapping; roles only if needed.
- `admin_sessions` only if custom session storage is used.
- `products`, `product_images`, `categories`, `flower_types`.
- Builder configuration records: eligible products/groups, option types/options, rules, prices, visibility; choose normalized structures only after schema review.
- `site_settings` with controlled fields, not arbitrary insecure client writes.
- `homepage_content` / `content_sections` as needed.
- `audit_logs`.
- `image_assets` / upload records for ownership, metadata, cleanup.
- `slug_redirects` if product slugs change.
- Optional structured translations or bilingual columns; choose one consistent design.
Do not import all V4.2 order/payment/agent tables into R1 just because they exist in V4.2. R2 schema must be separately designed and migration-planned.

### 14.3 Database design deliverables before implementation
For every table/column: name, type, nullable, default, PK/FK, uniqueness, check constraints, indexes, relationship, delete behavior, permissions, RLS/authorization, audit requirements. Include ERD, migration plan, rollback/recovery notes and schema tests.
- Product codes: unique constraint; atomic sequence generation.
- Money: canonical integer format; API/UI conversion and rounding policy.
- Soft archive and visibility policy.
- Translation fields and slug/canonical URL policy.
- Migration history immutable; add new migrations.
- Least-privilege DB roles; provider compatibility for RLS and privileged roles verified.
- DB backup and restoration proven, not merely scheduled.

## 15. Image management and performance
### 15.1 Upload requirements
- Admin upload from mobile camera/gallery and desktop.
- Accept only approved image formats (JPEG, PNG, WebP; optionally HEIC only if reliably converted). Reject SVG by default unless sanitization is independently proven.
- Validate extension, MIME and actual file signature; decode/re-encode server-side.
- Set upload size/count limits, e.g. initial recommendation max 10 MB per source and up to 8 product images (owner can approve different limits).
- Strip EXIF/GPS and unnecessary metadata.
- Generate sanitized WebP variants and thumbnails; preserve no original by default unless an explicit business need and retention rule is approved.
- Random object names; no user-supplied paths; prevent path traversal.
- Upload progress, retry and partial-failure handling.
- Image ordering, primary image, replacement, deletion and cleanup of orphaned variants.
- Private upload processing; only approved published image derivatives exposed publicly.
- Protect against decompression bombs, malformed images, malicious content and resource exhaustion.
- Document image dimension/quality targets and storage/bandwidth budgets.

### 15.2 Suggested performance budget (targets to verify)
- Mobile-first and low-bandwidth optimization.
- Responsive WebP sizes; lazy-load below fold; avoid excessive hero payload.
- Core Web Vitals target: strive for LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 on representative real-device/network tests; these are goals, not guaranteed.
- CDN/static caching for public pages and image derivatives; avoid stale admin data.
- Limit third-party scripts; no unnecessary analytics in R1.
- Test Sinhala rendering, layout, images and navigation on Android phone and desktop.

## 16. SEO, sharing and accessibility
- Unique page titles/descriptions, canonical URLs and social Open Graph/Twitter metadata.
- Server-rendered product content and social previews.
- Product code/name in page content; slug URLs; redirects for changed slugs.
- XML sitemap only public published pages/products; robots rules; no admin paths in sitemap.
- Structured data only where accurate; avoid misleading price/availability schema if status is unknown or price changes.
- 404 and noindex handling for unpublished/archived items as appropriate.
- Alt text for product images, accessible gallery controls, focus and keyboard support.

## 17. Hosting, cost and portability
No provider is pre-approved in this blueprint. Before choosing, verify current official pricing, free-tier restrictions, commercial-use permission, usage limits, data region, backup/export capability, security controls and deployment behavior.
Evaluate at least:
- App hosting (e.g. Cloudflare, Vercel, Netlify or Render) based on verified current terms and workload.
- Managed PostgreSQL (e.g. Neon, Supabase, Render or another provider) based on connection limits, backups, RLS compatibility, region and commercial terms.
- Object storage (e.g. Cloudflare R2 or compatible) based on storage, egress, lifecycle and public/private access controls.
- Email/auth provider only if needed.
Scorecard: commercial permission; total cost at launch; scale cost; uptime/limits; region/privacy; backups; migration/export; support; framework compatibility; RLS/roles; image delivery.
Hosting begins without a custom domain if possible; later domain connection should not require application redesign.
Cost scenarios to document before launch: free/low traffic (only if terms allow), modest growth, paid upgrade, domain/DNS/SSL, storage, backups and optional email. Use current official source citations and date when completing this scorecard. Do not promise free hosting indefinitely.

## 18. Backups, export and recovery
- Export products/categories/types/settings in CSV/JSON with Sinhala preserved.
- Export images and manifest linking product code, asset order, alt text and image metadata.
- DB backup schedule, retention, encryption, access control and provider restore process documented.
- Define RPO (acceptable data-loss window) and RTO (acceptable restoration time); proposed owner targets before launch: RPO ≤24 hours and RTO ≤24 hours, subject to chosen provider and cost.
- Test full restoration into a separate environment before launch and periodically thereafter.
- Keep a copy independent of the hosting/database provider; protect backups and never include secrets unnecessarily.
- Recovery checklist: isolate incident, restore DB/assets, rotate credentials, validate public/admin, document incident.
- Archive export should be portable, not proprietary-only.

## 19. Privacy and legal review (Sri Lanka)
- Publish bilingual privacy notice explaining data collected, purposes, storage, retention, contact, third-party providers and rights/process.
- R1 minimizes collection: no customer accounts, order records or persistent bouquet builder data.
- Admin security records, upload metadata and logs still may contain personal data; minimize, protect and define retention.
- Avoid analytics/cookies beyond strictly necessary unless reviewed; disclose any used.
- Verify current Sri Lankan PDPA requirements, amendments, commencement/regulations, obligations, data transfers and business applicability using official sources or qualified counsel before launch. This blueprint is not legal advice and does not claim legal compliance.
- Document incident response and a contact route for privacy requests.

## 20. Traceability and preservation matrix
| V4.2 area | R1 action | Status |
|---|---|---|
| Original logo/integrity | Preserve original; create optimized derivatives only | Preserve |
| Sinhala/English/Tamil support | R1 Sinhala/English; assess Tamil for later | Scope narrowed |
| Products/categories | R1 implement verified catalogue subset | Build |
| Product images | R1 secure upload/optimization pipeline | Build |
| WhatsApp handoff | R1 customer-initiated click-to-chat | Build |
| Admin/security/auth | R1 single-owner admin, MFA, audit | Build |
| Orders/order statuses | No order records or workflow in R1 | Deferred |
| Payment/bank transfers/gateways/webhooks/refunds | No website payment function in R1 | Deferred |
| Agents/approvals/commission/ledger | Preserve V4.2 specs/tests; not implement in R1 | Deferred |
| Delivery zones/slots/tracking | No delivery scheduling or tracking in R1 | Deferred |
| OTP/customer verification | Not needed for R1 customer journey; review if admin auth provider requires | Deferred/conditional |
| Coupons/reviews/wishlists | Not in R1 | Deferred |
| Invoices/quotations | Not in R1 | Deferred |
| Notification/outbox/push | Not in R1 except essential auth-provider messages | Deferred |
| Database migrations/tests | Re-review; create new R1 migration lineage and tests | Build |
| V4.2 historical evidence | Preserve; do not present as R1 production evidence | Preserve |
| V4.1 archive | Retain untouched | Preserve |

## 21. Security and QA test matrix
Tests must be performed against the actual deployed candidate, not just a reference app. Record test date, build, environment, result, evidence and issue.

### Public/catalogue
- Only published/visible products appear in public list, search, sitemap and APIs.
- Hidden/draft/archived items denied even by guessed URL/API.
- Product codes unique and immutable; race/concurrency test.
- Price modes and availability states render correctly, including no zero-price misrepresentation.
- Search and filters work in Sinhala and English.
- Slugs, canonical URLs, redirect and social preview validated.
- Broken images, empty states and errors handled.

### Bouquet builder
- Quantity caps, invalid IDs, hidden/out-of-stock product and unavailable options rejected/removed.
- Price estimate calculated from canonical public data; tampered client prices ignored.
- Incomplete estimate when any component is price-unknown.
- Builder reset/edit and WhatsApp text content correct.
- No order/enquiry saved in DB, no customer profile created, no stock reservation.
- WhatsApp message never implies confirmation or automated sending.

### Admin/auth/security
- Unauthorized requests denied; admin endpoints cannot be accessed by public.
- Login rate limits, reset protections, MFA/recovery code replay, session rotation and revocation.
- Session fixation, CSRF, origin validation, XSS, SQL injection, SSRF, IDOR and privilege escalation.
- Bootstrap cannot be reused after first admin.
- Secrets never exposed to browser or logs.
- Audit events for create/update/archive/publish, setting changes, upload, login, MFA, export.
- Admin export authorization and re-authentication.
- Dependency/security headers/CSP and HTTPS configuration.

### Upload/storage
- File signature/type mismatch, oversized file, excessive dimensions, malicious/invalid file, SVG handling.
- EXIF/GPS removed; safe generated filenames; no path traversal.
- Storage access, public/private separation, orphan cleanup, deletion and replace workflows.
- Upload retries, interrupted upload and multi-file partial failure.

### Database/operations
- Migration apply on clean DB, rollback/recovery plan, constraints, indexes and authorization.
- Provider role/RLS compatibility and least privilege.
- Backup export, independent backup and restoration test.
- Concurrency tests for code generation and builder pricing (builder is non-order, but backend estimate integrity).
- Error monitoring without sensitive payload leakage.
- Manual real-device checks, Sinhala font, accessibility and low-bandwidth.
- Load/performance checks appropriate to expected traffic.

## 22. Release gates — no skipping
**Gate 0: Source audit and decisions** — preserve source; close scope questions; owner signs off architecture, provider, cost and schema.
**Gate 1: Database/backend** — schema reviewed, migrations tested, authorization, audit and error handling proven.
**Gate 2: Admin** — CRUD, image handling, bilingual fields, settings, MFA, sessions and audit verified.
**Gate 3: Public website** — catalogue, product detail, builder lite, estimate and WhatsApp handoff verified on mobile/desktop.
**Gate 4: Security/privacy/backup** — security matrix, privacy notice, restore test, hosting terms and monitoring completed.
**Gate 5: Pre-launch owner review** — actual products/images/prices/content, logo, contact links, policies, SEO, no false ordering/payment UI.
**Gate 6: Publish** — deploy; validate live URLs, SSL, caching, sitemap, admin access, backups, rollback; owner explicitly approves launch.
A gate may not be marked PASS without evidence. Blueprint and included V4.2 test evidence alone are not gate evidence.

## 23. Implementation plan (recommended order)
1. Confirm final scope and owner decisions; preserve original ZIP and create project working copy.
2. Re-review package requirements and open findings; prepare R1 traceability map.
3. Select provider stack and verify commercial terms/limits; document portability and cost.
4. Prepare schema/ERD, data dictionary, migrations and authorization plan; owner review.
5. Build secure backend and admin authentication/bootstrap, settings, audit and API validation.
6. Build categories/types/products and bilingual catalogue data.
7. Build secure upload/processing/storage pipeline and image management.
8. Build public catalogue, search/filter, product detail, SEO and responsive design.
9. Build Bouquet Customization Lite and estimate logic; confirm no order persistence.
10. Build WhatsApp handoff, contact/privacy, export and backups.
11. Test security, functionality, performance, mobile, accessibility, recovery and provider compatibility.
12. Stage and owner review; correct findings; deployment approval.
13. Publish only after all release gates pass; maintain and monitor.

## 24. Owner decisions / approval checklist
- [ ] Approve R1 scope: catalogue + Bouquet Customization Lite, no online orders.
- [ ] Approve Sinhala and English only for R1.
- [ ] Confirm logo/brand treatment and content.
- [ ] Confirm products, categories, flower types, pricing and availability rules.
- [ ] Approve builder selection limits and options (wrapping/ribbon/card, if used).
- [ ] Approve price estimate disclaimer and WhatsApp prefill content.
- [ ] Approve single-owner admin and required MFA.
- [ ] Approve hosting/database/storage after official terms and cost comparison.
- [ ] Approve backup RPO/RTO targets and retention.
- [ ] Approve privacy notice and legal review.
- [ ] Approve implementation plan and release gates.

## 25. Final coding instructions for the implementation project
- Treat this document as the R1 implementation baseline after owner approval.
- Do not add online ordering, payment, delivery scheduling, customer accounts, agents, commissions, coupons, reviews, invoices, notifications, AI/MCP or any R2 module unless the owner explicitly approves a scope change.
- Do not delete or rewrite V4.2/V4.1 historical files or migrations; keep traceability.
- Do not claim features/tests/security/hosting are complete without evidence.
- Every implementation phase must produce code, test results, changed files, limitations, next phase and approval request.
- Use small, reversible phases; do not proceed through a gate without owner approval.
- Maintain a clear issue register for known limitations and unresolved findings.
- When current provider/legal facts are required, verify official sources and date the evidence.

---
**End of Master Blueprint V3.0.**  
**Owner approval is required before implementation.**
