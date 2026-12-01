// PostgreSQL implementation. `Queryable` is the node-postgres (`pg`) shape: query(sql, params) -> { rows }.
import { RepoError } from './repo.ts';
import type { Repo } from './repo.ts';
import type { AdminUser, AuditEntry, AuditRecord, CategoryInput, CategoryPatch, CategoryRecord, ProductInput, ProductPatch, ProductRecord, ProductSize, SessionRecord, ImageAsset, ImageRecord, CategoryImage, SettingsRecord, HomeContentRecord, BuilderSettingsRecord, SizeKey, TaxonomyKind, WrapOptionPatch, WrapOptionRecord } from './types.ts';

export type Queryable = { query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> };

// pg returns bigint as string, timestamps as Date, booleans as boolean; the test adapter returns text. These helpers accept both.
const num = (v: unknown) => Number(v);
const numOrNull = (v: unknown) => (v == null || v === '' ? null : Number(v));
const bool = (v: unknown) => v === true || v === 't' || v === 'true';
const dateMs = (v: unknown) => new Date(Number(v));
const str = (v: unknown) => (v == null ? '' : String(v));
const strOrNull = (v: unknown) => (v == null || v === '' ? null : String(v));
const MS = (col: string, as: string) => `(extract(epoch from ${col}) * 1000)::bigint AS ${as}`;

const JSON_LIST = (v: unknown): unknown[] => (typeof v === 'string' ? JSON.parse(v) : Array.isArray(v) ? v : []);   // pg parses json columns, the test adapter returns text
const slugsOf = (link: string, ref: string, col: string) => `(SELECT COALESCE(json_agg(r.slug ORDER BY r.slug), '[]'::json) FROM ${link} l JOIN ${ref} r ON r.id = l.${col} WHERE l.product_id = p.id)`;
const PRODUCT_SELECT = `SELECT p.id, p.code, p.code_prefix, p.slug, p.name_si, p.name_en, p.description_si, p.description_en,
  c.slug AS category_slug, p.price_mode, p.price_lkr, p.availability, p.builder_eligible, p.visibility, p.is_featured, p.photo_size, ${MS('p.updated_at', 'updated_ms')},
  ${slugsOf('product_categories', 'categories', 'category_id')} AS extra_cats, ${slugsOf('product_occasions', 'occasions', 'occasion_id')} AS occasions,
  ${slugsOf('product_flower_types', 'flower_types', 'flower_type_id')} AS flower_types, ${slugsOf('product_colors', 'colors', 'color_id')} AS colors,
  (SELECT COALESCE(json_agg(json_build_object('size', s.size, 'priceMode', s.price_mode, 'priceLkr', s.price_lkr, 'availability', s.availability, 'noteSi', s.note_si, 'noteEn', s.note_en)
     ORDER BY CASE s.size WHEN 'small' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END), '[]'::json) FROM product_sizes s WHERE s.product_id = p.id) AS sizes
  FROM products p JOIN categories c ON c.id = p.category_id`;
const mapProduct = (r: Record<string, unknown>): ProductRecord => ({
  id: num(r.id), code: str(r.code), codePrefix: str(r.code_prefix), slug: str(r.slug), nameSi: str(r.name_si), nameEn: str(r.name_en),
  descriptionSi: str(r.description_si), descriptionEn: str(r.description_en), categorySlug: str(r.category_slug), priceMode: str(r.price_mode),
  priceLkr: numOrNull(r.price_lkr), availability: str(r.availability), builderEligible: bool(r.builder_eligible), visibility: str(r.visibility), updatedAt: dateMs(r.updated_ms),
  isFeatured: bool(r.is_featured), photoSize: (strOrNull(r.photo_size) as SizeKey | null),
  additionalCategorySlugs: JSON_LIST(r.extra_cats) as string[], occasionSlugs: JSON_LIST(r.occasions) as string[], flowerTypeSlugs: JSON_LIST(r.flower_types) as string[], colorSlugs: JSON_LIST(r.colors) as string[],
  sizes: (JSON_LIST(r.sizes) as Record<string, unknown>[]).map((x): ProductSize => ({ size: x.size as SizeKey, priceMode: str(x.priceMode), priceLkr: numOrNull(x.priceLkr), availability: str(x.availability), noteSi: str(x.noteSi), noteEn: str(x.noteEn) })),
});
// fixed whitelists: table/column names below are never taken from user input
const TAXONOMY_TABLE: Record<TaxonomyKind, string> = { occasions: 'occasions', 'flower-types': 'flower_types', colors: 'colors' };
const LINKS = { additionalCategorySlugs: ['product_categories', 'category_id', 'categories'], occasionSlugs: ['product_occasions', 'occasion_id', 'occasions'],
  flowerTypeSlugs: ['product_flower_types', 'flower_type_id', 'flower_types'], colorSlugs: ['product_colors', 'color_id', 'colors'] } as const;
const mapCategory = (r: Record<string, unknown>): CategoryRecord => ({ id: num(r.id), slug: str(r.slug), nameSi: str(r.name_si), nameEn: str(r.name_en), sortOrder: num(r.sort_order), isActive: bool(r.is_active) });
const mapUser = (r: Record<string, unknown>): AdminUser => ({ id: num(r.id), email: str(r.email), passwordHash: str(r.password_hash), totpSecretEnc: strOrNull(r.totp_secret_enc), totpEnabled: bool(r.totp_enabled), totpLastStep: numOrNull(r.totp_last_step) });
const mapWrap = (r: Record<string, unknown>): WrapOptionRecord => ({ slug: str(r.slug), labelSi: str(r.label_si), labelEn: str(r.label_en), priceLkr: numOrNull(r.price_lkr), isActive: bool(r.is_active), sortOrder: num(r.sort_order) });
const biDb = (si: unknown, en: unknown) => (si == null || en == null ? null : { si: String(si), en: String(en) });   // the database guarantees both or neither
const SETTINGS_COLS = `whatsapp_digits, hotline, email, facebook_url, instagram_url, tiktok_url, youtube_url, telegram_url, x_url, linkedin_url, pinterest_url, google_business_url, map_url,
  address_si, address_en, opening_hours_si, opening_hours_en, delivery_areas_si, delivery_areas_en`;
const mapSettings = (r: Record<string, unknown>): SettingsRecord => ({
  whatsappDigits: str(r.whatsapp_digits), hotline: strOrNull(r.hotline), email: strOrNull(r.email), facebookUrl: strOrNull(r.facebook_url),
  social: { instagram: strOrNull(r.instagram_url), tiktok: strOrNull(r.tiktok_url), youtube: strOrNull(r.youtube_url), telegram: strOrNull(r.telegram_url), x: strOrNull(r.x_url), linkedin: strOrNull(r.linkedin_url), pinterest: strOrNull(r.pinterest_url), googleBusiness: strOrNull(r.google_business_url) },
  address: biDb(r.address_si, r.address_en), openingHours: biDb(r.opening_hours_si, r.opening_hours_en), deliveryAreas: biDb(r.delivery_areas_si, r.delivery_areas_en), mapUrl: strOrNull(r.map_url),
});
const HOME_COLS = `hero_eyebrow_si, hero_eyebrow_en, hero_title_si, hero_title_en, hero_highlight_si, hero_highlight_en, hero_text_si, hero_text_en, banner_text_si, banner_text_en, featured_heading_si, featured_heading_en, featured_count`;
const mapHome = (r: Record<string, unknown>): HomeContentRecord => ({
  heroEyebrow: biDb(r.hero_eyebrow_si, r.hero_eyebrow_en), heroTitle: biDb(r.hero_title_si, r.hero_title_en), heroHighlight: biDb(r.hero_highlight_si, r.hero_highlight_en), heroText: biDb(r.hero_text_si, r.hero_text_en),
  bannerText: biDb(r.banner_text_si, r.banner_text_en), featuredHeading: biDb(r.featured_heading_si, r.featured_heading_en), featuredCount: num(r.featured_count),
});
const BUILDER_COLS = `min_items, max_items, max_per_item, note_max_length, card_message_enabled, card_message_max_length, estimate_note_si, estimate_note_en, inquiry_disclaimer_si, inquiry_disclaimer_en`;
const mapBuilder = (r: Record<string, unknown>): BuilderSettingsRecord => ({
  minItems: num(r.min_items), maxItems: num(r.max_items), maxPerItem: num(r.max_per_item), noteMaxLength: num(r.note_max_length), cardMessageEnabled: bool(r.card_message_enabled), cardMessageMaxLength: num(r.card_message_max_length),
  estimateNote: biDb(r.estimate_note_si, r.estimate_note_en), inquiryDisclaimer: biDb(r.inquiry_disclaimer_si, r.inquiry_disclaimer_en),
});

export class PgRepo implements Repo {
  db: Queryable;
  constructor(db: Queryable) { this.db = db; }

  private async q(sql: string, params: unknown[] = []) {
    try { return (await this.db.query(sql, params)).rows; }
    catch (e) {
      const code = (e as { code?: string }).code, msg = e instanceof Error ? e.message : 'database error';
      if (code === '23505') throw new RepoError('conflict', 'duplicate value');
      if (code && ['23514', '23000', '23502', '23503', '22P02', '22001', '22003'].includes(code)) throw new RepoError('invalid', msg.split('\n')[0].slice(0, 200));
      throw e;
    }
  }

  async getOwner() { const r = await this.q('SELECT id, email, password_hash, totp_secret_enc, totp_enabled, totp_last_step FROM admin_users LIMIT 1'); return r[0] ? mapUser(r[0]) : null; }
  async getOwnerByEmail(email: string) { const r = await this.q('SELECT id, email, password_hash, totp_secret_enc, totp_enabled, totp_last_step FROM admin_users WHERE email = $1', [email]); return r[0] ? mapUser(r[0]) : null; }
  async bootstrapOwner(a: { email: string; passwordHash: string; totpSecretEnc: string; recoveryHashes: string[] }) {
    try {
      // One statement => atomic: owner + recovery codes together or nothing.
      await this.q(`WITH u AS (INSERT INTO admin_users (email, password_hash, totp_secret_enc) VALUES ($1, $2, $3) RETURNING id),
        r AS (INSERT INTO admin_recovery_codes (user_id, code_hash) SELECT u.id, h FROM u, unnest($4::text[]) AS h RETURNING id)
        SELECT (SELECT id FROM u) AS id, (SELECT count(*) FROM r) AS codes`, [a.email, a.passwordHash, a.totpSecretEnc, a.recoveryHashes]);
      return { ok: true as const };
    } catch (e) { if (e instanceof RepoError) return { ok: false as const }; throw e; }
  }
  async enableTotp(id: number, step: number) { return (await this.q('UPDATE admin_users SET totp_enabled = TRUE, totp_last_step = $2 WHERE id = $1 AND NOT totp_enabled RETURNING id', [id, step])).length === 1; }
  async advanceTotpStep(id: number, step: number) { return (await this.q('UPDATE admin_users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING id', [id, step])).length === 1; }
  async listUnusedRecoveryCodes(userId: number) { return (await this.q('SELECT id, code_hash FROM admin_recovery_codes WHERE user_id = $1 AND used_at IS NULL ORDER BY id', [userId])).map(r => ({ id: num(r.id), hash: str(r.code_hash) })); }
  async markRecoveryUsed(id: number) { return (await this.q('UPDATE admin_recovery_codes SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id', [id])).length === 1; }
  async rehashPassword(id: number, hash: string) { await this.q('UPDATE admin_users SET password_hash = $2 WHERE id = $1 RETURNING id', [id, hash]); }
  async resetMfa(id: number, totpSecretEnc: string, recoveryHashes: string[]) {
    // One statement => atomic: new secret (MFA off until the first valid code), old recovery codes marked used, new ones inserted.
    await this.q(`WITH u AS (UPDATE admin_users SET totp_secret_enc = $2, totp_enabled = FALSE, totp_last_step = NULL WHERE id = $1 RETURNING id),
      o AS (UPDATE admin_recovery_codes SET used_at = now() WHERE user_id = $1 AND used_at IS NULL RETURNING id),
      n AS (INSERT INTO admin_recovery_codes (user_id, code_hash) SELECT u.id, h FROM u, unnest($3::text[]) AS h RETURNING id)
      SELECT (SELECT count(*) FROM u) AS users, (SELECT count(*) FROM o) AS voided, (SELECT count(*) FROM n) AS added`, [id, totpSecretEnc, recoveryHashes]);
  }
  async updatePasswordHash(id: number, hash: string) { await this.q('UPDATE admin_users SET password_hash = $2, password_changed_at = now() WHERE id = $1 RETURNING id', [id, hash]); }

  async createSession(a: { userId: number; tokenHash: string; createdAt: Date; expiresAt: Date; userAgent: string | null }) {
    await this.q('INSERT INTO admin_sessions (user_id, token_hash, created_at, last_seen_at, expires_at, user_agent) VALUES ($1, $2, $3::timestamptz, $3::timestamptz, $4::timestamptz, $5) RETURNING id',
      [a.userId, a.tokenHash, a.createdAt.toISOString(), a.expiresAt.toISOString(), a.userAgent]);
  }
  async getSessionByHash(hash: string): Promise<SessionRecord | null> {
    const r = await this.q(`${PgRepo.SESSION_SELECT} WHERE s.token_hash = $1`, [hash]);
    return r[0] ? PgRepo.mapSession(r[0]) : null;
  }
  async listSessions(userId: number): Promise<SessionRecord[]> {
    return (await this.q(`${PgRepo.SESSION_SELECT} WHERE s.user_id = $1 AND s.revoked_at IS NULL ORDER BY s.id DESC LIMIT 200`, [userId])).map(PgRepo.mapSession);
  }
  private static SESSION_SELECT = `SELECT s.id, s.user_id, u.email, s.user_agent, ${MS('s.created_at', 'created_ms')}, ${MS('s.last_seen_at', 'seen_ms')}, ${MS('s.expires_at', 'expires_ms')}, ${MS('s.revoked_at', 'revoked_ms')}
      FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id`;
  private static mapSession = (x: Record<string, unknown>): SessionRecord => ({ id: num(x.id), userId: num(x.user_id), email: str(x.email), userAgent: strOrNull(x.user_agent), createdAt: dateMs(x.created_ms), lastSeenAt: dateMs(x.seen_ms), expiresAt: dateMs(x.expires_ms), revokedAt: x.revoked_ms == null || x.revoked_ms === '' ? null : dateMs(x.revoked_ms) });
  async touchSession(id: number, at: Date) { await this.q('UPDATE admin_sessions SET last_seen_at = $2::timestamptz WHERE id = $1 RETURNING id', [id, at.toISOString()]); }
  async revokeSession(id: number, at: Date) { await this.q('UPDATE admin_sessions SET revoked_at = $2::timestamptz WHERE id = $1 AND revoked_at IS NULL RETURNING id', [id, at.toISOString()]); }
  async revokeAllSessions(userId: number, at: Date) { await this.q('UPDATE admin_sessions SET revoked_at = $2::timestamptz WHERE user_id = $1 AND revoked_at IS NULL RETURNING id', [userId, at.toISOString()]); }
  async recordFailure(key: string, at: Date) { await this.q('INSERT INTO login_attempts (key_hash, succeeded, occurred_at) VALUES ($1, FALSE, $2::timestamptz) RETURNING id', [key, at.toISOString()]); }
  async failuresSince(key: string, since: Date) { return (await this.q(`SELECT ${MS('occurred_at', 'ms')} FROM login_attempts WHERE key_hash = $1 AND NOT succeeded AND occurred_at > $2::timestamptz ORDER BY occurred_at`, [key, since.toISOString()])).map(r => dateMs(r.ms)); }
  async clearFailures(key: string) { await this.q('DELETE FROM login_attempts WHERE key_hash = $1 AND NOT succeeded RETURNING id', [key]); }

  async audit(e: AuditEntry) { await this.q('INSERT INTO audit_logs (actor, action, entity, entity_id, detail) VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id', [e.actor, e.action, e.entity ?? null, e.entityId ?? null, e.detail ? JSON.stringify(e.detail) : null]); }
  async listAudit(limit: number): Promise<AuditRecord[]> {
    return (await this.q(`SELECT id, ${MS('occurred_at', 'ms')}, actor, action, entity, entity_id, detail::text AS detail FROM audit_logs ORDER BY id DESC LIMIT $1::int`, [Math.min(Math.max(limit, 1), 500)]))
      .map(r => ({ id: num(r.id), at: dateMs(r.ms), actor: str(r.actor), action: str(r.action), entity: strOrNull(r.entity) ?? undefined, entityId: strOrNull(r.entity_id) ?? undefined, detail: r.detail ? JSON.parse(str(r.detail)) : undefined }));
  }

  async listProducts() { return (await this.q(`${PRODUCT_SELECT} ORDER BY p.id`)).map(mapProduct); }
  async getProduct(id: number) { const r = await this.q(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]); return r[0] ? mapProduct(r[0]) : null; }
  /** Unknown slugs are an error. createProduct calls this BEFORE inserting, because products can never be deleted (trigger) and a rejected request must leave nothing behind. */
  private async assertKnown(key: keyof typeof LINKS, slugs: string[]) {
    const ref = LINKS[key][2];
    const known = await this.q(`SELECT id FROM ${ref} WHERE slug = ANY($1::text[])`, [slugs]);
    if (known.length !== new Set(slugs).size) throw new RepoError('invalid', `unknown value in ${key}`);
  }
  /** Replace one many-to-many list in a single atomic statement. Unknown slugs are an error, never silently ignored. */
  private async syncLinks(id: number, key: keyof typeof LINKS, slugs: string[]) {
    const [table, col, ref] = LINKS[key];
    await this.assertKnown(key, slugs);
    await this.q(`WITH keep AS (SELECT id FROM ${ref} WHERE slug = ANY($2::text[])),
      d AS (DELETE FROM ${table} WHERE product_id = $1 AND ${col} NOT IN (SELECT id FROM keep) RETURNING 1),
      i AS (INSERT INTO ${table} (product_id, ${col}) SELECT $1::bigint, id FROM keep ON CONFLICT DO NOTHING RETURNING 1)
      SELECT (SELECT count(*) FROM d) AS removed, (SELECT count(*) FROM i) AS added`, [id, slugs]);
  }
  private async syncSizes(id: number, sizes: ProductSize[]) {
    await this.q(`WITH incoming AS (SELECT x->>'size' AS size, x->>'priceMode' AS price_mode, (x->>'priceLkr')::bigint AS price_lkr, x->>'availability' AS availability, x->>'noteSi' AS note_si, x->>'noteEn' AS note_en
        FROM jsonb_array_elements($2::jsonb) AS x),
      d AS (DELETE FROM product_sizes WHERE product_id = $1 AND size NOT IN (SELECT size FROM incoming) RETURNING 1),
      u AS (INSERT INTO product_sizes (product_id, size, price_mode, price_lkr, availability, note_si, note_en)
        SELECT $1::bigint, size, price_mode, price_lkr, availability, note_si, note_en FROM incoming
        ON CONFLICT (product_id, size) DO UPDATE SET price_mode = EXCLUDED.price_mode, price_lkr = EXCLUDED.price_lkr, availability = EXCLUDED.availability, note_si = EXCLUDED.note_si, note_en = EXCLUDED.note_en RETURNING 1)
      SELECT (SELECT count(*) FROM d) AS removed, (SELECT count(*) FROM u) AS saved`, [id, JSON.stringify(sizes)]);
  }
  private async syncRelations(id: number, r: Partial<Pick<ProductPatch, 'additionalCategorySlugs' | 'occasionSlugs' | 'flowerTypeSlugs' | 'colorSlugs' | 'sizes'>>) {
    for (const key of Object.keys(LINKS) as (keyof typeof LINKS)[]) { const v = r[key]; if (v !== undefined) await this.syncLinks(id, key, v); }
    if (r.sizes !== undefined) await this.syncSizes(id, r.sizes);
  }
  async createProduct(i: ProductInput) {
    for (const key of Object.keys(LINKS) as (keyof typeof LINKS)[]) await this.assertKnown(key, i[key]);   // nothing is inserted unless every list is valid
    const r = await this.q(`INSERT INTO products (code_prefix, slug, name_si, name_en, description_si, description_en, category_id, price_mode, price_lkr, availability, builder_eligible, visibility, is_featured, photo_size)
      SELECT $1, $2, $3, $4, $5, $6, c.id, $7, $8::bigint, $9, $10::boolean, $11, $13::boolean, $14 FROM categories c WHERE c.slug = $12 RETURNING id`,
      [i.codePrefix, i.slug, i.nameSi, i.nameEn, i.descriptionSi, i.descriptionEn, i.priceMode, i.priceLkr, i.availability, i.builderEligible, i.visibility, i.categorySlug, i.isFeatured, i.photoSize]);
    if (!r[0]) throw new RepoError('not_found', 'category');
    const id = num(r[0].id);
    await this.syncRelations(id, { additionalCategorySlugs: i.additionalCategorySlugs, occasionSlugs: i.occasionSlugs, flowerTypeSlugs: i.flowerTypeSlugs, colorSlugs: i.colorSlugs, sizes: i.sizes });
    return (await this.getProduct(id))!;
  }
  async updateProduct(id: number, p: ProductPatch) {
    const cols: Record<string, [string, string]> = { slug: ['slug', ''], nameSi: ['name_si', ''], nameEn: ['name_en', ''], descriptionSi: ['description_si', ''], descriptionEn: ['description_en', ''], priceMode: ['price_mode', ''], priceLkr: ['price_lkr', '::bigint'], availability: ['availability', ''], builderEligible: ['builder_eligible', '::boolean'], visibility: ['visibility', ''], isFeatured: ['is_featured', '::boolean'], photoSize: ['photo_size', ''] };
    const sets: string[] = [], params: unknown[] = [id];
    let relationKeys = 0;
    for (const [k, v] of Object.entries(p)) {
      if (k === 'categorySlug') { params.push(v); sets.push(`category_id = (SELECT id FROM categories WHERE slug = $${params.length})`); }
      else if (cols[k]) { params.push(v); sets.push(`${cols[k][0]} = $${params.length}${cols[k][1]}`); }   // column names come from this fixed whitelist only
      else if (k in LINKS || k === 'sizes') relationKeys++;
    }
    if (!sets.length && !relationKeys) throw new RepoError('invalid', 'nothing to update');
    const r = await this.q(`UPDATE products SET ${[...sets, 'updated_at = now()'].join(', ')} WHERE id = $1 RETURNING id`, params);
    if (!r[0]) throw new RepoError('not_found', 'product');
    await this.syncRelations(id, p);   // product columns first, then each list as one atomic statement (the "extra category != main category" trigger sees the new main category)
    return (await this.getProduct(id))!;
  }

  async listCategories() { return (await this.q('SELECT id, slug, name_si, name_en, sort_order, is_active FROM categories ORDER BY sort_order, id')).map(mapCategory); }
  async createCategory(i: CategoryInput) { const r = await this.q('INSERT INTO categories (slug, name_si, name_en, sort_order) VALUES ($1, $2, $3, $4::int) RETURNING id, slug, name_si, name_en, sort_order, is_active', [i.slug, i.nameSi, i.nameEn, i.sortOrder]); return mapCategory(r[0]); }
  async updateCategory(id: number, p: CategoryPatch) {
    const map: Record<string, [string, string]> = { nameSi: ['name_si', ''], nameEn: ['name_en', ''], sortOrder: ['sort_order', '::int'], isActive: ['is_active', '::boolean'] };
    const sets: string[] = [], params: unknown[] = [id];
    for (const [k, v] of Object.entries(p)) if (map[k]) { params.push(v); sets.push(`${map[k][0]} = $${params.length}${map[k][1]}`); }
    if (!sets.length) throw new RepoError('invalid', 'nothing to update');
    const r = await this.q(`UPDATE categories SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING id, slug, name_si, name_en, sort_order, is_active`, params);
    if (!r[0]) throw new RepoError('not_found', 'category');
    return mapCategory(r[0]);
  }
  async listTaxonomy(kind: TaxonomyKind) { return (await this.q(`SELECT id, slug, name_si, name_en, sort_order, is_active FROM ${TAXONOMY_TABLE[kind]} ORDER BY sort_order, id`)).map(mapCategory); }
  async createTaxonomy(kind: TaxonomyKind, i: CategoryInput) { const r = await this.q(`INSERT INTO ${TAXONOMY_TABLE[kind]} (slug, name_si, name_en, sort_order) VALUES ($1, $2, $3, $4::int) RETURNING id, slug, name_si, name_en, sort_order, is_active`, [i.slug, i.nameSi, i.nameEn, i.sortOrder]); return mapCategory(r[0]); }
  async updateTaxonomy(kind: TaxonomyKind, id: number, p: CategoryPatch) {
    const map: Record<string, [string, string]> = { nameSi: ['name_si', ''], nameEn: ['name_en', ''], sortOrder: ['sort_order', '::int'], isActive: ['is_active', '::boolean'] };
    const sets: string[] = [], params: unknown[] = [id];
    for (const [k, v] of Object.entries(p)) if (map[k]) { params.push(v); sets.push(`${map[k][0]} = $${params.length}${map[k][1]}`); }
    if (!sets.length) throw new RepoError('invalid', 'nothing to update');
    const r = await this.q(`UPDATE ${TAXONOMY_TABLE[kind]} SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING id, slug, name_si, name_en, sort_order, is_active`, params);
    if (!r[0]) throw new RepoError('not_found', kind);
    return mapCategory(r[0]);
  }

  // ---------------- images (Phase 5; the PostgreSQL API scenario in tests/api.test.mjs ran against a real PostgreSQL 16 for the first time in T5) ----------------
  // pool.query() may use a different connection each time, so every step is ONE statement (data-modifying CTEs), never BEGIN/COMMIT.
  private static IMG = `SELECT i.id, i.product_id, i.storage_key, i.alt_si, i.alt_en, i.sort_order, i.is_primary, a.width, a.height, a.byte_size
    FROM product_images i JOIN image_assets a ON a.storage_key = i.storage_key`;
  private mapImage = (r: Record<string, unknown>): ImageRecord => ({ id: num(r.id), productId: num(r.product_id), key: str(r.storage_key), altSi: str(r.alt_si), altEn: str(r.alt_en),
    sortOrder: num(r.sort_order), isPrimary: bool(r.is_primary), width: num(r.width), height: num(r.height), byteSize: num(r.byte_size) });
  /** first image (by sort_order, id) becomes primary; the unique "one primary" index forbids doing both flips in one statement */
  private async normalizeImages(productId: number) {
    await this.q(`UPDATE product_images i SET sort_order = r.rn - 1 FROM (SELECT id, row_number() OVER (ORDER BY sort_order, id) AS rn FROM product_images WHERE product_id = $1) r WHERE r.id = i.id AND i.product_id = $1`, [productId]);
    await this.q(`UPDATE product_images SET is_primary = FALSE WHERE product_id = $1 AND is_primary AND sort_order <> 0`, [productId]);
    await this.q(`UPDATE product_images SET is_primary = TRUE WHERE product_id = $1 AND sort_order = 0 AND NOT is_primary`, [productId]);
  }
  private async oneImage(productId: number, imageId: number) {
    const r = await this.q(`${PgRepo.IMG} WHERE i.id = $1 AND i.product_id = $2`, [imageId, productId]);
    if (!r[0]) throw new RepoError('not_found', 'image'); return this.mapImage(r[0]);
  }
  async listImages(productId: number) { return (await this.q(`${PgRepo.IMG} WHERE i.product_id = $1 ORDER BY i.sort_order, i.id`, [productId])).map(this.mapImage); }
  async listSlugRedirects() { return (await this.q('SELECT old_slug, product_id FROM slug_redirects ORDER BY old_slug')).map(r => ({ slug: String(r.old_slug), productId: Number(r.product_id) })); }
  async listAllImages() { return (await this.q(`${PgRepo.IMG} ORDER BY i.product_id, i.sort_order, i.id`)).map(this.mapImage); }
  async addImage(productId: number, a: ImageAsset, altSi: string, altEn: string) {
    if (!(await this.q('SELECT 1 FROM products WHERE id = $1', [productId]))[0]) throw new RepoError('not_found', 'product');
    if (num((await this.q('SELECT count(*) AS n FROM product_images WHERE product_id = $1', [productId]))[0].n) >= 3) throw new RepoError('conflict', 'max_images');
    // the trigger from migration 0007 re-checks the limit under a row lock (two simultaneous uploads); it aborts the whole statement, asset included
    const r = await this.q(`WITH a AS (INSERT INTO image_assets (storage_key, data, byte_size, width, height) VALUES ($1, $2::bytea, $3::int, $4::int, $5::int) RETURNING storage_key)
      INSERT INTO product_images (product_id, storage_key, alt_si, alt_en, sort_order, is_primary)
      SELECT $6::bigint, a.storage_key, $7, $8, COALESCE((SELECT max(sort_order) + 1 FROM product_images WHERE product_id = $6::bigint), 0), FALSE FROM a RETURNING id`,
      [a.key, a.data, a.byteSize, a.width, a.height, productId, altSi, altEn]);
    await this.normalizeImages(productId);
    return this.oneImage(productId, num(r[0].id));
  }
  async replaceImage(productId: number, imageId: number, a: ImageAsset, alt?: { altSi: string; altEn: string }) {
    const old = await this.oneImage(productId, imageId);
    await this.q(`INSERT INTO image_assets (storage_key, data, byte_size, width, height) VALUES ($1, $2::bytea, $3::int, $4::int, $5::int)`, [a.key, a.data, a.byteSize, a.width, a.height]);
    await this.q(`UPDATE product_images SET storage_key = $1${alt ? ', alt_si = $4, alt_en = $5' : ''} WHERE id = $2 AND product_id = $3`, alt ? [a.key, imageId, productId, alt.altSi, alt.altEn] : [a.key, imageId, productId]);
    await this.q('DELETE FROM image_assets WHERE storage_key = $1', [old.key]);
    return this.oneImage(productId, imageId);
  }
  async updateImageAlt(productId: number, imageId: number, altSi: string, altEn: string) {
    const r = await this.q('UPDATE product_images SET alt_si = $3, alt_en = $4 WHERE id = $1 AND product_id = $2 RETURNING id', [imageId, productId, altSi, altEn]);
    if (!r[0]) throw new RepoError('not_found', 'image'); return this.oneImage(productId, imageId);
  }
  async reorderImages(productId: number, ids: number[]) {
    const mine = (await this.listImages(productId)).map(i => i.id);
    if (ids.length !== mine.length || new Set(ids).size !== ids.length || !ids.every(id => mine.includes(id))) throw new RepoError('invalid', 'ids must list every image of the product exactly once');
    await this.q(`UPDATE product_images i SET sort_order = o.ord::int - 1 FROM jsonb_array_elements_text($2::jsonb) WITH ORDINALITY AS o(id, ord) WHERE i.id = o.id::bigint AND i.product_id = $1`, [productId, JSON.stringify(ids)]);
    await this.normalizeImages(productId);
    return this.listImages(productId);
  }
  async deleteImage(productId: number, imageId: number) {
    const r = await this.q(`WITH d AS (DELETE FROM product_images WHERE id = $1 AND product_id = $2 RETURNING storage_key)
      DELETE FROM image_assets WHERE storage_key IN (SELECT storage_key FROM d) RETURNING storage_key`, [imageId, productId]);
    if (!r[0]) throw new RepoError('not_found', 'image');
    await this.normalizeImages(productId);
  }
  async setCategoryImage(categoryId: number, a: ImageAsset | null, altSi = '', altEn = '') {
    const cur = await this.q('SELECT image_key FROM categories WHERE id = $1', [categoryId]);
    if (!cur[0]) throw new RepoError('not_found', 'category');
    const oldKey = strOrNull(cur[0].image_key);
    if (a) await this.q(`INSERT INTO image_assets (storage_key, data, byte_size, width, height) VALUES ($1, $2::bytea, $3::int, $4::int, $5::int)`, [a.key, a.data, a.byteSize, a.width, a.height]);
    await this.q('UPDATE categories SET image_key = $2, image_alt_si = $3, image_alt_en = $4 WHERE id = $1', a ? [categoryId, a.key, altSi, altEn] : [categoryId, null, null, null]);
    if (oldKey) await this.q('DELETE FROM image_assets WHERE storage_key = $1', [oldKey]);
  }
  async listCategoryImages() {
    return (await this.q('SELECT slug, image_key, image_alt_si, image_alt_en FROM categories WHERE image_key IS NOT NULL')).map(r => ({ categorySlug: str(r.slug), image: { key: str(r.image_key), altSi: str(r.image_alt_si), altEn: str(r.image_alt_en) } as CategoryImage }));
  }
  async getPublicImage(key: string) {
    const r = await this.q(`SELECT a.data FROM image_assets a WHERE a.storage_key = $1 AND (
      EXISTS (SELECT 1 FROM product_images i JOIN products p ON p.id = i.product_id JOIN categories c ON c.id = p.category_id WHERE i.storage_key = a.storage_key AND p.visibility = 'published' AND c.is_active)
      OR EXISTS (SELECT 1 FROM categories c WHERE c.image_key = a.storage_key AND c.is_active))`, [key]);
    if (!r[0]) return null;
    const d = r[0].data;   // pg gives a Buffer; the psql test adapter gives hex text like \x52494646...
    return Buffer.isBuffer(d) ? d : typeof d === 'string' && d.startsWith('\\x') ? Buffer.from(d.slice(2), 'hex') : null;
  }

  async getImageData(key: string) {
    const r = await this.q('SELECT data FROM image_assets WHERE storage_key = $1', [key]); const d = r[0]?.data;
    return Buffer.isBuffer(d) ? d : typeof d === 'string' && d.startsWith('\\x') ? Buffer.from(d.slice(2), 'hex') : null;
  }
  async getSettings() { return mapSettings((await this.q(`SELECT ${SETTINGS_COLS} FROM site_settings WHERE id = 1`))[0]); }
  async updateSettings(s: SettingsRecord) {
    const so = s.social;
    const r = await this.q(`UPDATE site_settings SET whatsapp_digits = $1, hotline = $2, email = $3, facebook_url = $4,
      instagram_url = $5, tiktok_url = $6, youtube_url = $7, telegram_url = $8, x_url = $9, linkedin_url = $10, pinterest_url = $11, google_business_url = $12, map_url = $13,
      address_si = $14, address_en = $15, opening_hours_si = $16, opening_hours_en = $17, delivery_areas_si = $18, delivery_areas_en = $19, updated_at = now() WHERE id = 1 RETURNING ${SETTINGS_COLS}`,
      [s.whatsappDigits, s.hotline, s.email, s.facebookUrl, so.instagram, so.tiktok, so.youtube, so.telegram, so.x, so.linkedin, so.pinterest, so.googleBusiness, s.mapUrl,
        s.address?.si ?? null, s.address?.en ?? null, s.openingHours?.si ?? null, s.openingHours?.en ?? null, s.deliveryAreas?.si ?? null, s.deliveryAreas?.en ?? null]);
    return mapSettings(r[0]);
  }
  async getHomeContent() { return mapHome((await this.q(`SELECT ${HOME_COLS} FROM home_content WHERE id = 1`))[0]); }
  async updateHomeContent(h: HomeContentRecord) {
    const r = await this.q(`UPDATE home_content SET hero_eyebrow_si = $1, hero_eyebrow_en = $2, hero_title_si = $3, hero_title_en = $4, hero_highlight_si = $5, hero_highlight_en = $6, hero_text_si = $7, hero_text_en = $8,
      banner_text_si = $9, banner_text_en = $10, featured_heading_si = $11, featured_heading_en = $12, featured_count = $13::smallint, updated_at = now() WHERE id = 1 RETURNING ${HOME_COLS}`,
      [h.heroEyebrow?.si ?? null, h.heroEyebrow?.en ?? null, h.heroTitle?.si ?? null, h.heroTitle?.en ?? null, h.heroHighlight?.si ?? null, h.heroHighlight?.en ?? null, h.heroText?.si ?? null, h.heroText?.en ?? null,
        h.bannerText?.si ?? null, h.bannerText?.en ?? null, h.featuredHeading?.si ?? null, h.featuredHeading?.en ?? null, h.featuredCount]);
    return mapHome(r[0]);
  }
  async getBuilderSettings() { return mapBuilder((await this.q(`SELECT ${BUILDER_COLS} FROM builder_settings WHERE id = 1`))[0]); }
  async updateBuilderSettings(b: BuilderSettingsRecord) {
    const r = await this.q(`UPDATE builder_settings SET min_items = $1::smallint, max_items = $2::smallint, max_per_item = $3::smallint, note_max_length = $4::smallint, card_message_enabled = $5::boolean, card_message_max_length = $6::smallint,
      estimate_note_si = $7, estimate_note_en = $8, inquiry_disclaimer_si = $9, inquiry_disclaimer_en = $10, updated_at = now() WHERE id = 1 RETURNING ${BUILDER_COLS}`,
      [b.minItems, b.maxItems, b.maxPerItem, b.noteMaxLength, b.cardMessageEnabled, b.cardMessageMaxLength, b.estimateNote?.si ?? null, b.estimateNote?.en ?? null, b.inquiryDisclaimer?.si ?? null, b.inquiryDisclaimer?.en ?? null]);
    return mapBuilder(r[0]);
  }
  async listWrapOptions() { return (await this.q('SELECT slug, label_si, label_en, price_lkr, is_active, sort_order FROM wrap_options ORDER BY sort_order, id')).map(mapWrap); }
  async updateWrapOption(slug: string, p: WrapOptionPatch) {
    const r = await this.q('UPDATE wrap_options SET label_si = $2, label_en = $3, price_lkr = $4::bigint, is_active = $5::boolean WHERE slug = $1 RETURNING slug, label_si, label_en, price_lkr, is_active, sort_order', [slug, p.labelSi, p.labelEn, p.priceLkr, p.isActive]);
    if (!r[0]) throw new RepoError('not_found', 'wrap option');
    return mapWrap(r[0]);
  }
}
