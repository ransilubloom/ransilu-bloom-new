import type {
  AdminUser, AuditEntry, AuditRecord, CategoryInput, CategoryPatch, CategoryRecord, ProductInput, ProductPatch,
  ProductRecord, SessionRecord, ImageAsset, ImageRecord, CategoryImage, SettingsRecord, HomeContentRecord, BuilderSettingsRecord, TaxonomyKind, WrapOptionPatch, WrapOptionRecord,
} from './types.ts';

export class RepoError extends Error {
  kind: 'conflict' | 'not_found' | 'invalid';
  constructor(kind: 'conflict' | 'not_found' | 'invalid', message: string) { super(message); this.kind = kind; }
}

/** Everything the admin API needs from storage. Implemented by PgRepo (PostgreSQL) and MemoryRepo (tests). */
export interface Repo {
  // owner + MFA
  getOwner(): Promise<AdminUser | null>;
  getOwnerByEmail(email: string): Promise<AdminUser | null>;
  bootstrapOwner(a: { email: string; passwordHash: string; totpSecretEnc: string; recoveryHashes: string[] }): Promise<{ ok: true } | { ok: false }>;
  enableTotp(userId: number, step: number): Promise<boolean>;
  advanceTotpStep(userId: number, step: number): Promise<boolean>;   // atomic replay guard: true only if step is newer
  listUnusedRecoveryCodes(userId: number): Promise<{ id: number; hash: string }[]>;
  markRecoveryUsed(id: number): Promise<boolean>;                    // atomic single-use
  updatePasswordHash(userId: number, hash: string): Promise<void>;
  rehashPassword(userId: number, hash: string): Promise<void>;       // same password, stronger hash parameters (does NOT count as a password change)
  resetMfa(userId: number, totpSecretEnc: string, recoveryHashes: string[]): Promise<void>;   // owner-run tool only: new authenticator secret (not yet enabled) + new recovery codes, old ones void
  // sessions + throttling
  createSession(a: { userId: number; tokenHash: string; createdAt: Date; expiresAt: Date; userAgent: string | null }): Promise<void>;
  getSessionByHash(hash: string): Promise<SessionRecord | null>;
  touchSession(id: number, at: Date): Promise<void>;
  revokeSession(id: number, at: Date): Promise<void>;
  revokeAllSessions(userId: number, at: Date): Promise<void>;
  listSessions(userId: number): Promise<SessionRecord[]>;   // not revoked, not past the absolute lifetime (the caller also drops idle ones); newest first
  recordFailure(keyHash: string, at: Date): Promise<void>;
  failuresSince(keyHash: string, since: Date): Promise<Date[]>;
  clearFailures(keyHash: string): Promise<void>;
  // audit
  audit(e: AuditEntry): Promise<void>;
  listAudit(limit: number): Promise<AuditRecord[]>;
  // catalogue
  listProducts(): Promise<ProductRecord[]>;
  getProduct(id: number): Promise<ProductRecord | null>;
  createProduct(i: ProductInput): Promise<ProductRecord>;
  updateProduct(id: number, p: ProductPatch): Promise<ProductRecord>;
  listCategories(): Promise<CategoryRecord[]>;
  createCategory(i: CategoryInput): Promise<CategoryRecord>;
  updateCategory(id: number, p: CategoryPatch): Promise<CategoryRecord>;
  // occasions / flower types / colours share one shape with categories
  listTaxonomy(kind: TaxonomyKind): Promise<CategoryRecord[]>;
  createTaxonomy(kind: TaxonomyKind, i: CategoryInput): Promise<CategoryRecord>;
  updateTaxonomy(kind: TaxonomyKind, id: number, p: CategoryPatch): Promise<CategoryRecord>;
  // images (Phase 5): bytes live in the database (owner choice A). Rules: max 3 per product, first = primary, keys are server generated.
  listImages(productId: number): Promise<ImageRecord[]>;
  listSlugRedirects(): Promise<{ slug: string; productId: number }[]>;   // old product addresses (T7, X8); the snapshot keeps those whose product is public
  listAllImages(): Promise<ImageRecord[]>;                       // for the published snapshot
  addImage(productId: number, a: ImageAsset, altSi: string, altEn: string): Promise<ImageRecord>;   // RepoError conflict 'max_images' when 3 exist
  replaceImage(productId: number, imageId: number, a: ImageAsset, alt?: { altSi: string; altEn: string }): Promise<ImageRecord>;
  updateImageAlt(productId: number, imageId: number, altSi: string, altEn: string): Promise<ImageRecord>;
  reorderImages(productId: number, ids: number[]): Promise<ImageRecord[]>;   // ids must be exactly the product's images
  deleteImage(productId: number, imageId: number): Promise<void>;
  setCategoryImage(categoryId: number, a: ImageAsset | null, altSi?: string, altEn?: string): Promise<void>;   // null removes
  listCategoryImages(): Promise<{ categorySlug: string; image: CategoryImage }[]>;
  /** Bytes for the public website build. Only images of PUBLISHED products / ACTIVE categories are returned. */
  getPublicImage(key: string): Promise<Buffer | null>;
  getImageData(key: string): Promise<Buffer | null>;             // any image (admin preview), never exposed publicly
  getSettings(): Promise<SettingsRecord>;
  updateSettings(s: SettingsRecord): Promise<SettingsRecord>;       // full replacement of the whole record (the admin form always sends everything)
  getHomeContent(): Promise<HomeContentRecord>;
  updateHomeContent(h: HomeContentRecord): Promise<HomeContentRecord>;
  getBuilderSettings(): Promise<BuilderSettingsRecord>;
  updateBuilderSettings(b: BuilderSettingsRecord): Promise<BuilderSettingsRecord>;
  listWrapOptions(): Promise<WrapOptionRecord[]>;
  updateWrapOption(slug: string, p: WrapOptionPatch): Promise<WrapOptionRecord>;
}
