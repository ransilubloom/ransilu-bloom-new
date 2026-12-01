// In-memory Repo used by tests (mirrors the database rules). Not for production.
import { RepoError } from './repo.ts';
import { DEFAULT_BUILDER, DEFAULT_HOME, DEFAULT_SETTINGS } from '../lib/catalog.ts';
import type { Repo } from './repo.ts';
import type { AdminUser, AuditEntry, AuditRecord, CategoryInput, CategoryPatch, CategoryRecord, ProductInput, ProductPatch, ProductRecord, SessionRecord, ImageAsset, ImageRecord, CategoryImage, SettingsRecord, HomeContentRecord, BuilderSettingsRecord, TaxonomyKind, WrapOptionPatch, WrapOptionRecord } from './types.ts';

export class MemoryRepo implements Repo {
  owner: (AdminUser & { password: string }) | null = null;
  bootstrapped = false;
  recovery: { id: number; userId: number; hash: string; used: boolean }[] = [];
  sessions: (SessionRecord & { hash: string })[] = [];
  failures: { key: string; at: Date }[] = [];
  auditLog: AuditRecord[] = [];
  products: ProductRecord[] = [];
  counters: Record<string, number> = {};
  redirects: { slug: string; productId: number }[] = [];
  categoriesList: CategoryRecord[] = [
    { id: 1, slug: 'roses', nameSi: 'රෝස', nameEn: 'Roses', sortOrder: 1, isActive: true },
    { id: 2, slug: 'bouquets', nameSi: 'මල් කළඹ', nameEn: 'Bouquets', sortOrder: 2, isActive: true },
  ];
  // reference data approved by the owner (same slugs as migration 0005)
  taxonomy: Record<TaxonomyKind, CategoryRecord[]> = {
    occasions: ['birthday', 'anniversary', 'graduation', 'love-romance', 'congratulations', 'thank-you', 'get-well-soon', 'new-baby', 'sympathy', 'wedding', 'housewarming', 'religious-cultural']
      .map((slug, i) => ({ id: i + 1, slug, nameSi: slug, nameEn: slug, sortOrder: (i + 1) * 10, isActive: true })),
    'flower-types': ['roses', 'lilies', 'gerbera', 'chrysanthemums', 'carnations', 'orchids', 'tulips', 'mixed-flowers']
      .map((slug, i) => ({ id: i + 1, slug, nameSi: slug, nameEn: slug, sortOrder: (i + 1) * 10, isActive: true })),
    colors: ['red', 'pink', 'white', 'yellow', 'peach', 'orange', 'purple', 'cream']
      .map((slug, i) => ({ id: i + 1, slug, nameSi: slug, nameEn: slug, sortOrder: (i + 1) * 10, isActive: true })),
  };
  settings: SettingsRecord = { ...DEFAULT_SETTINGS, social: { ...DEFAULT_SETTINGS.social } };
  home: HomeContentRecord = { ...DEFAULT_HOME };
  builder: BuilderSettingsRecord = { ...DEFAULT_BUILDER };
  wraps: WrapOptionRecord[] = [{ slug: 'simple', labelSi: 'සරල ඔතනය', labelEn: 'Simple wrap', priceLkr: null, isActive: true, sortOrder: 1 }];
  seq = 0;
  assets = new Map<string, Buffer>();
  imageRows: ImageRecord[] = [];
  categoryImages = new Map<number, CategoryImage>();   // categoryId -> image

  async getOwner() { return this.owner ? { ...this.owner } : null; }
  async getOwnerByEmail(email: string) { return this.owner && this.owner.email === email ? { ...this.owner } : null; }
  async bootstrapOwner(a: { email: string; passwordHash: string; totpSecretEnc: string; recoveryHashes: string[] }) {
    if (this.bootstrapped) return { ok: false as const };
    this.bootstrapped = true;
    this.owner = { id: 1, email: a.email, passwordHash: a.passwordHash, totpSecretEnc: a.totpSecretEnc, totpEnabled: false, totpLastStep: null, password: '' };
    a.recoveryHashes.forEach(h => this.recovery.push({ id: ++this.seq, userId: 1, hash: h, used: false }));
    return { ok: true as const };
  }
  async enableTotp(_id: number, step: number) { if (!this.owner || this.owner.totpEnabled) return false; this.owner.totpEnabled = true; this.owner.totpLastStep = step; return true; }
  async advanceTotpStep(_id: number, step: number) { if (!this.owner) return false; if (this.owner.totpLastStep != null && this.owner.totpLastStep >= step) return false; this.owner.totpLastStep = step; return true; }
  async listUnusedRecoveryCodes(userId: number) { return this.recovery.filter(r => r.userId === userId && !r.used).map(r => ({ id: r.id, hash: r.hash })); }
  async markRecoveryUsed(id: number) { const r = this.recovery.find(x => x.id === id && !x.used); if (!r) return false; r.used = true; return true; }
  async rehashPassword(_id: number, hash: string) { if (this.owner) this.owner.passwordHash = hash; }
  async resetMfa(userId: number, totpSecretEnc: string, recoveryHashes: string[]) {
    if (!this.owner) return;
    this.owner.totpSecretEnc = totpSecretEnc; this.owner.totpEnabled = false; this.owner.totpLastStep = null;
    this.recovery.forEach(r => { if (r.userId === userId) r.used = true; });
    recoveryHashes.forEach(h => this.recovery.push({ id: ++this.seq, userId, hash: h, used: false }));
  }
  async updatePasswordHash(_id: number, hash: string) { if (this.owner) this.owner.passwordHash = hash; }
  async createSession(a: { userId: number; tokenHash: string; createdAt: Date; expiresAt: Date; userAgent: string | null }) {
    this.sessions.push({ id: ++this.seq, userId: a.userId, email: this.owner!.email, createdAt: a.createdAt, lastSeenAt: a.createdAt, expiresAt: a.expiresAt, revokedAt: null, userAgent: a.userAgent, hash: a.tokenHash });
  }
  async getSessionByHash(hash: string) { const s = this.sessions.find(x => x.hash === hash); if (!s) return null; const { hash: _h, ...rest } = s; return { ...rest }; }
  async listSessions(userId: number) { return this.sessions.filter(s => s.userId === userId && !s.revokedAt).map(({ hash: _h, ...rest }) => ({ ...rest })).sort((a, b) => b.id - a.id); }
  async touchSession(id: number, at: Date) { const s = this.sessions.find(x => x.id === id); if (s) s.lastSeenAt = at; }
  async revokeSession(id: number, at: Date) { const s = this.sessions.find(x => x.id === id); if (s && !s.revokedAt) s.revokedAt = at; }
  async revokeAllSessions(userId: number, at: Date) { this.sessions.filter(s => s.userId === userId && !s.revokedAt).forEach(s => { s.revokedAt = at; }); }
  async recordFailure(key: string, at: Date) { this.failures.push({ key, at }); }
  async failuresSince(key: string, since: Date) { return this.failures.filter(f => f.key === key && f.at > since).map(f => f.at).sort((a, b) => a.getTime() - b.getTime()); }
  async clearFailures(key: string) { this.failures = this.failures.filter(f => f.key !== key); }
  async audit(e: AuditEntry) { this.auditLog.push({ ...e, id: ++this.seq, at: new Date() }); }
  async listAudit(limit: number) { return [...this.auditLog].reverse().slice(0, limit); }

  private clone(p: ProductRecord): ProductRecord {
    return { ...p, additionalCategorySlugs: [...p.additionalCategorySlugs].sort(), occasionSlugs: [...p.occasionSlugs].sort(), flowerTypeSlugs: [...p.flowerTypeSlugs].sort(), colorSlugs: [...p.colorSlugs].sort(), sizes: p.sizes.map(s => ({ ...s })) };
  }
  // unknown slugs are rejected (never silently dropped), exactly like the database foreign keys
  private checkRefs(r: { additionalCategorySlugs?: string[]; occasionSlugs?: string[]; flowerTypeSlugs?: string[]; colorSlugs?: string[] }) {
    for (const [list, known, label] of [[r.additionalCategorySlugs, this.categoriesList, 'category'], [r.occasionSlugs, this.taxonomy.occasions, 'occasion'], [r.flowerTypeSlugs, this.taxonomy['flower-types'], 'flower type'], [r.colorSlugs, this.taxonomy.colors, 'colour']] as const)
      for (const slug of list ?? []) if (!known.some(k => k.slug === slug)) throw new RepoError('invalid', `unknown ${label}: ${slug}`);
  }
  async listProducts() { return this.products.map(p => this.clone(p)); }
  async getProduct(id: number) { const p = this.products.find(x => x.id === id); return p ? this.clone(p) : null; }
  async createProduct(i: ProductInput) {
    if (!this.categoriesList.some(c => c.slug === i.categorySlug)) throw new RepoError('not_found', 'category');
    if (this.products.some(p => p.slug === i.slug) || this.redirects.some(r => r.slug === i.slug)) throw new RepoError('conflict', 'slug');
    this.checkRefs(i);
    const n = (this.counters[i.codePrefix] = (this.counters[i.codePrefix] ?? 0) + 1);
    const p: ProductRecord = { id: ++this.seq, code: `RBN-${i.codePrefix}-${String(n).padStart(4, '0')}`, codePrefix: i.codePrefix, slug: i.slug, nameSi: i.nameSi, nameEn: i.nameEn, descriptionSi: i.descriptionSi, descriptionEn: i.descriptionEn, categorySlug: i.categorySlug, priceMode: i.priceMode, priceLkr: i.priceLkr, availability: i.availability, builderEligible: i.builderEligible, visibility: i.visibility, updatedAt: new Date(),
      additionalCategorySlugs: i.additionalCategorySlugs, occasionSlugs: i.occasionSlugs, flowerTypeSlugs: i.flowerTypeSlugs, colorSlugs: i.colorSlugs, sizes: i.sizes, photoSize: i.photoSize, isFeatured: i.isFeatured };
    this.products.push(p); return this.clone(p);
  }
  async updateProduct(id: number, patch: ProductPatch) {
    const p = this.products.find(x => x.id === id); if (!p) throw new RepoError('not_found', 'product');
    if (patch.slug && patch.slug !== p.slug) {
      if (this.products.some(x => x.slug === patch.slug) || this.redirects.some(r => r.slug === patch.slug && r.productId !== p.id)) throw new RepoError('conflict', 'slug');
      this.redirects = this.redirects.filter(r => !(r.slug === patch.slug && r.productId === p.id));
      this.redirects.push({ slug: p.slug, productId: p.id });
    }
    if (patch.categorySlug && !this.categoriesList.some(c => c.slug === patch.categorySlug)) throw new RepoError('invalid', 'category');
    this.checkRefs(patch);
    Object.assign(p, patch, { updatedAt: new Date() }); return this.clone(p);
  }
  async listCategories() { return this.categoriesList.map(c => ({ ...c })); }
  async createCategory(i: CategoryInput) {
    if (this.categoriesList.some(c => c.slug === i.slug)) throw new RepoError('conflict', 'slug');
    const c = { id: ++this.seq, slug: i.slug, nameSi: i.nameSi, nameEn: i.nameEn, sortOrder: i.sortOrder, isActive: true }; this.categoriesList.push(c); return { ...c };
  }
  async updateCategory(id: number, p: CategoryPatch) { const c = this.categoriesList.find(x => x.id === id); if (!c) throw new RepoError('not_found', 'category'); Object.assign(c, p); return { ...c }; }
  async listTaxonomy(kind: TaxonomyKind) { return this.taxonomy[kind].map(c => ({ ...c })); }
  async createTaxonomy(kind: TaxonomyKind, i: CategoryInput) {
    if (this.taxonomy[kind].some(c => c.slug === i.slug)) throw new RepoError('conflict', 'slug');
    const c = { id: ++this.seq, slug: i.slug, nameSi: i.nameSi, nameEn: i.nameEn, sortOrder: i.sortOrder, isActive: true }; this.taxonomy[kind].push(c); return { ...c };
  }
  async updateTaxonomy(kind: TaxonomyKind, id: number, p: CategoryPatch) { const c = this.taxonomy[kind].find(x => x.id === id); if (!c) throw new RepoError('not_found', kind); Object.assign(c, p); return { ...c }; }
  // ---- images ----
  private normalize(productId: number) { this.imageRows.filter(i => i.productId === productId).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).forEach((i, n) => { i.sortOrder = n; i.isPrimary = n === 0; }); }
  private forProduct(productId: number) { return this.imageRows.filter(i => i.productId === productId).sort((a, b) => a.sortOrder - b.sortOrder).map(i => ({ ...i })); }
  private needProduct(id: number) { if (!this.products.some(p => p.id === id)) throw new RepoError('not_found', 'product'); }
  private needImage(productId: number, imageId: number) { const i = this.imageRows.find(x => x.id === imageId && x.productId === productId); if (!i) throw new RepoError('not_found', 'image'); return i; }
  async listImages(productId: number) { return this.forProduct(productId); }
  async listSlugRedirects() { return this.redirects.map(r => ({ ...r })); }
  async listAllImages() { return this.imageRows.map(i => ({ ...i })); }
  async addImage(productId: number, a: ImageAsset, altSi: string, altEn: string) {
    this.needProduct(productId);
    if (this.imageRows.filter(i => i.productId === productId).length >= 3) throw new RepoError('conflict', 'max_images');
    this.assets.set(a.key, a.data);
    const r: ImageRecord = { id: ++this.seq, productId, key: a.key, altSi, altEn, sortOrder: 99, isPrimary: false, width: a.width, height: a.height, byteSize: a.byteSize };
    this.imageRows.push(r); this.normalize(productId); return { ...r };
  }
  async replaceImage(productId: number, imageId: number, a: ImageAsset, alt?: { altSi: string; altEn: string }) {
    const i = this.needImage(productId, imageId);
    this.assets.delete(i.key); this.assets.set(a.key, a.data);
    Object.assign(i, { key: a.key, width: a.width, height: a.height, byteSize: a.byteSize }, alt ?? {}); return { ...i };
  }
  async updateImageAlt(productId: number, imageId: number, altSi: string, altEn: string) { const i = this.needImage(productId, imageId); i.altSi = altSi; i.altEn = altEn; return { ...i }; }
  async reorderImages(productId: number, ids: number[]) {
    const mine = this.imageRows.filter(i => i.productId === productId);
    if (ids.length !== mine.length || new Set(ids).size !== ids.length || !ids.every(id => mine.some(i => i.id === id))) throw new RepoError('invalid', 'ids must list every image of the product exactly once');
    ids.forEach((id, n) => { mine.find(i => i.id === id)!.sortOrder = n; }); this.normalize(productId); return this.forProduct(productId);
  }
  async deleteImage(productId: number, imageId: number) {
    const i = this.needImage(productId, imageId); this.assets.delete(i.key);
    this.imageRows = this.imageRows.filter(x => x !== i); this.normalize(productId);
  }
  async setCategoryImage(categoryId: number, a: ImageAsset | null, altSi = '', altEn = '') {
    if (!this.categoriesList.some(c => c.id === categoryId)) throw new RepoError('not_found', 'category');
    const old = this.categoryImages.get(categoryId); if (old) this.assets.delete(old.key);
    if (!a) { this.categoryImages.delete(categoryId); return; }
    this.assets.set(a.key, a.data); this.categoryImages.set(categoryId, { key: a.key, altSi, altEn });
  }
  async listCategoryImages() { return [...this.categoryImages].flatMap(([id, image]) => { const c = this.categoriesList.find(x => x.id === id); return c ? [{ categorySlug: c.slug, image: { ...image } }] : []; }); }
  async getPublicImage(key: string) {
    const data = this.assets.get(key); if (!data) return null;
    const pubProduct = this.imageRows.some(i => i.key === key && this.products.some(p => p.id === i.productId && p.visibility === 'published' && this.categoriesList.some(c => c.slug === p.categorySlug && c.isActive)));
    const pubCategory = [...this.categoryImages].some(([id, im]) => im.key === key && this.categoriesList.some(c => c.id === id && c.isActive));
    return pubProduct || pubCategory ? Buffer.from(data) : null;
  }
  async getImageData(key: string) { const d = this.assets.get(key); return d ? Buffer.from(d) : null; }
  async getSettings() { return structuredClone(this.settings); }
  async updateSettings(s: SettingsRecord) { this.settings = structuredClone(s); return structuredClone(s); }
  async getHomeContent() { return structuredClone(this.home); }
  async updateHomeContent(h: HomeContentRecord) { this.home = structuredClone(h); return structuredClone(h); }
  async getBuilderSettings() { return structuredClone(this.builder); }
  async updateBuilderSettings(b: BuilderSettingsRecord) { this.builder = structuredClone(b); return structuredClone(b); }
  async listWrapOptions() { return this.wraps.map(w => ({ ...w })); }
  async updateWrapOption(slug: string, p: WrapOptionPatch) { const w = this.wraps.find(x => x.slug === slug); if (!w) throw new RepoError('not_found', 'wrap'); Object.assign(w, p); return { ...w }; }
}
