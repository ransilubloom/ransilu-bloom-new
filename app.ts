// Framework-neutral admin API. index.ts adapts node:http to this; tests call handle() directly.
import { hashPassword, needsRehash, validatePassword, verifyPassword } from '../lib/auth/password.ts';
import { generateTotpSecret, base32Encode, otpauthUri, verifyTotp } from '../lib/auth/totp.ts';
import { attemptKey, generateRecoveryCodes, hashRecoveryCode, newSessionToken, sha256Hex, verifyBootstrapToken, verifyRecoveryCode } from '../lib/auth/tokens.ts';
import { decryptSecret, encryptSecret } from '../lib/auth/secretbox.ts';
import { evaluateSession, newSessionTimes } from '../lib/auth/session-policy.ts';
import { SESSION_COOKIE, clearSessionCookie, isAllowedOrigin, readCookie, sessionCookie } from '../lib/auth/http.ts';
import { WINDOW_MS, retryAfterMs } from '../lib/auth/rate-limit.ts';
import { RepoError } from './repo.ts';
import type { Repo } from './repo.ts';
import type { AdminUser, SessionRecord } from './types.ts';
import { CatalogError, buildCatalog, catalogJson, publishReport } from './catalog.ts';
import { BRAND } from '../lib/brand.ts';
import { exportJson, productsCsv } from './export.ts';
import { ImageError, MAX_UPLOAD_BYTES, processImage } from './images.ts';
import { MAX_PRODUCT_IMAGES } from './types.ts';
import type { ImageRecord } from './types.ts';
import { isObj, parseId, validateCategoryCreate, validateCategoryPatch, validateEmail, validateProductCreate, validateProductPatch, validateSettings, validateWrapOption, validateHomeContent, validateBuilderSettings } from './validate.ts';

export type Config = { production: boolean; origin: string; secretKey: Buffer; bootstrapToken?: string; deployHookUrl?: string };   // deployHookUrl: optional https URL that starts a website rebuild (set by the owner, never by a request)
export type Deps = { repo: Repo; config: Config; now: () => Date; fetch?: typeof fetch };
export type Req = { method: string; path: string; headers: Record<string, string | undefined>; body: string | null; ip: string; query?: Record<string, string>; rawBody?: Buffer };   // rawBody: image uploads only
export type Res = { status: number; headers: Record<string, string>; body: unknown };   // body: JSON value, or a Buffer for image downloads

export const MAX_BODY_BYTES = 100_000;
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};
const json = (status: number, body: unknown, headers: Record<string, string> = {}): Res => ({ status, headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers }, body });
const err = (status: number, error: string, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) => json(status, { error, ...extra }, headers);

let dummyHash: Promise<string> | null = null;   // equalises timing when the e-mail is unknown
const getDummyHash = () => (dummyHash ??= hashPassword('timing-equaliser-not-a-real-password'));

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseBody(req: Req): { ok: true; body: unknown } | { ok: false; res: Res } {
  if (req.body == null || req.body === '') return { ok: true, body: {} };
  if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) return { ok: false, res: err(413, 'body_too_large') };
  if (!(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return { ok: false, res: err(415, 'json_required') };
  try { return { ok: true, body: JSON.parse(req.body) }; } catch { return { ok: false, res: err(400, 'invalid_json') }; }
}

type Auth = { ok: true; session: SessionRecord } | { ok: false; res: Res };
async function authenticate(req: Req, d: Deps): Promise<Auth> {
  const name = SESSION_COOKIE(d.config.production);
  const token = readCookie(req.headers.cookie, name);
  const deny = () => ({ ok: false as const, res: err(401, 'not_signed_in', {}, { 'Set-Cookie': clearSessionCookie(d.config.production) }) });
  if (!token) return deny();
  const s = await d.repo.getSessionByHash(sha256Hex(token));
  if (!s) return deny();
  const now = d.now();
  if (evaluateSession(s, now) !== 'valid') { await d.repo.revokeSession(s.id, now); return deny(); }
  if (now.getTime() - s.lastSeenAt.getTime() > 60_000) await d.repo.touchSession(s.id, now);
  return { ok: true, session: s };
}

export async function handle(req: Req, d: Deps): Promise<Res> {
  try {
    const path = req.path.replace(/\/+$/, '') || '/';
    if (path === '/api/public/catalog.json') return await publicCatalog(req, d);
    if (path.startsWith('/api/public/images/')) return await publicImage(req, path.slice('/api/public/images/'.length), d);   // the only unauthenticated data endpoint: published products only
    if (!path.startsWith('/api/admin/')) return err(404, 'not_found');
    const m = req.method.toUpperCase();
    const route = path.slice('/api/admin/'.length).split('/');   // e.g. ['products','12']
    let body: unknown = {};
    const upload = isUploadRoute(m, route);   // image uploads carry raw bytes, everything else is JSON
    if (MUTATING.has(m)) {
      if (!isAllowedOrigin(req.headers.origin, d.config.origin)) return err(403, 'bad_origin');   // CSRF defence (plus SameSite=Strict)
      if (!upload) { const p = parseBody(req); if (!p.ok) return p.res; body = p.body; }
    }

    // ---- public (pre-login) ----
    if (route[0] === 'bootstrap' && route.length === 1) return m === 'POST' ? await bootstrap(req, body, d) : err(405, 'method_not_allowed');
    if (route[0] === 'setup-status' && route.length === 1) return m === 'GET' ? json(200, { needsSetup: !(await d.repo.getOwner()), tokenConfigured: Boolean(d.config.bootstrapToken) }) : err(405, 'method_not_allowed');   // no secrets: only lets the page choose between "set up" and "sign in"
    if (route[0] === 'recover' && route.length === 1) return m === 'POST' ? await recoverPassword(req, body, d) : err(405, 'method_not_allowed');
    if (route[0] === 'login' && route.length === 1) return m === 'POST' ? await login(req, body, d) : err(405, 'method_not_allowed');

    // ---- everything else needs a valid session ----
    const a = await authenticate(req, d); if (!a.ok) return a.res;
    const actor = a.session.email;
    const audit = (action: string, entity?: string, entityId?: string, detail?: Record<string, unknown>) => d.repo.audit({ actor, action, entity, entityId, detail });

    switch (route[0]) {
      case 'session': return m === 'GET' ? json(200, { email: actor, expiresAt: a.session.expiresAt.toISOString() }) : err(405, 'method_not_allowed');
      case 'logout':
        if (m !== 'POST') return err(405, 'method_not_allowed');
        await d.repo.revokeSession(a.session.id, d.now()); await audit('auth.logout');
        return json(200, { ok: true }, { 'Set-Cookie': clearSessionCookie(d.config.production) });
      case 'sessions': return await sessions(m, route, d, a.session, audit);
      case 'dashboard': return route.length === 1 && m === 'GET' ? await dashboard(d, a.session) : err(route.length === 1 ? 405 : 404, route.length === 1 ? 'method_not_allowed' : 'not_found');
      case 'export': return route.length === 1 && m === 'POST' ? await exportData(body, d, a.session, audit) : err(route.length === 1 ? 405 : 404, route.length === 1 ? 'method_not_allowed' : 'not_found');
      case 'password': return m === 'POST' ? await changePassword(req, body, d, a.session) : err(405, 'method_not_allowed');
      case 'audit': return m === 'GET' ? json(200, { items: (await d.repo.listAudit(100)).map(x => ({ ...x, at: x.at.toISOString() })) }) : err(405, 'method_not_allowed');
      case 'publish': return route.length === 1 ? await publish(m, d, audit) : err(404, 'not_found');
      case 'products': return route[2] === 'images' ? await productImages(req, m, route, body, d, audit) : await products(m, route, body, d, audit);
      case 'images': return route.length === 2 && m === 'GET' ? await adminImage(route[1], d) : err(404, 'not_found');
      case 'category-images': return route.length === 1 && m === 'GET' ? json(200, { items: await d.repo.listCategoryImages() }) : err(404, 'not_found');
      case 'categories': return route[2] === 'image' ? await categoryImage(req, m, route, d, audit) : await categories(m, route, body, d, audit);
      case 'occasions': return await categories(m, route, body, d, audit, 'occasions');
      case 'flower-types': return await categories(m, route, body, d, audit, 'flower-types');
      case 'colors': return await categories(m, route, body, d, audit, 'colors');
      case 'settings': {
        if (route.length !== 1) return err(404, 'not_found');
        if (m === 'GET') return json(200, await d.repo.getSettings());
        if (m !== 'PUT') return err(405, 'method_not_allowed');
        const v = validateSettings(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
        const s = await d.repo.updateSettings(v.value); await audit('settings.update', 'settings', '1', { fields: Object.keys(body as object) });
        return json(200, s);
      }
      case 'home-content': {
        if (route.length !== 1) return err(404, 'not_found');
        if (m === 'GET') return json(200, await d.repo.getHomeContent());
        if (m !== 'PUT') return err(405, 'method_not_allowed');
        const v = validateHomeContent(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
        const h = await d.repo.updateHomeContent(v.value); await audit('homeContent.update', 'home_content', '1', { fields: Object.keys(body as object) });
        return json(200, h);
      }
      case 'builder-settings': {
        if (route.length !== 1) return err(404, 'not_found');
        if (m === 'GET') return json(200, await d.repo.getBuilderSettings());
        if (m !== 'PUT') return err(405, 'method_not_allowed');
        const v = validateBuilderSettings(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
        const bs = await d.repo.updateBuilderSettings(v.value); await audit('builderSettings.update', 'builder_settings', '1', { fields: Object.keys(body as object) });
        return json(200, bs);
      }
      case 'wrap-options': {
        if (route.length === 1) return m === 'GET' ? json(200, { items: await d.repo.listWrapOptions() }) : err(405, 'method_not_allowed');
        if (route.length !== 2 || m !== 'PUT') return err(route.length === 2 ? 405 : 404, 'not_found');
        const slug = route[1]; if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return err(404, 'not_found');
        const v = validateWrapOption(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
        const w = await d.repo.updateWrapOption(slug, v.value); await audit('wrapOption.update', 'wrap_option', slug);
        return json(200, w);
      }
      default: return err(404, 'not_found');
    }
  } catch (e) {
    if (e instanceof RepoError) return err(e.kind === 'conflict' ? 409 : e.kind === 'not_found' ? 404 : 400, e.kind === 'invalid' ? 'validation' : e.kind, e.kind === 'invalid' ? { fields: { body: e.message } } : {});
    console.error('admin api error:', e instanceof Error ? e.message : 'unknown');   // never log request bodies / secrets
    return err(500, 'server_error');
  }
}

// ---------------- first-owner setup ----------------
async function bootstrap(req: Req, b: unknown, d: Deps): Promise<Res> {
  if (!isObj(b)) return err(400, 'validation');
  const now = d.now(), key = sha256Hex('bootstrap|' + req.ip);
  const wait = retryAfterMs((await d.repo.failuresSince(key, new Date(now.getTime() - WINDOW_MS))).map(x => x.getTime()), now.getTime(), 4);
  if (wait > 0) return err(429, 'too_many_attempts', {}, { 'Retry-After': String(Math.ceil(wait / 1000)) });
  if (await d.repo.getOwner()) return err(409, 'already_set_up');
  if (typeof b.bootstrapToken !== 'string' || !verifyBootstrapToken(b.bootstrapToken, d.config.bootstrapToken)) {
    await d.repo.recordFailure(key, now); await d.repo.audit({ actor: 'anonymous', action: 'auth.bootstrap_denied' });
    return err(403, 'forbidden');
  }
  const email = validateEmail(b.email);
  const fields: Record<string, string> = {};
  if (!email) fields.email = 'invalid_email';
  if (typeof b.password !== 'string') fields.password = 'required';
  else { const issues = validatePassword(b.password, email ?? ''); if (issues.length) fields.password = issues.join(','); }
  if (Object.keys(fields).length) return err(400, 'validation', { fields });

  const secret = generateTotpSecret(), codes = generateRecoveryCodes(10);
  const r = await d.repo.bootstrapOwner({
    email: email!, passwordHash: await hashPassword(b.password as string),
    totpSecretEnc: encryptSecret(secret, d.config.secretKey), recoveryHashes: await Promise.all(codes.map(hashRecoveryCode)),
  });
  if (!r.ok) return err(409, 'already_set_up');
  await d.repo.audit({ actor: email!, action: 'auth.bootstrap' });
  // Shown ONCE. The owner must now sign in with a code from the authenticator app to finish enrolment.
  return json(201, { otpauthUri: otpauthUri(secret, email!, BRAND.adminName), secret: base32Encode(secret), recoveryCodes: codes,
    next: 'Add the secret to an authenticator app, save the recovery codes, then sign in with your password and a 6-digit code.' });
}

// ---------------- login ----------------
async function login(req: Req, b: unknown, d: Deps): Promise<Res> {
  if (!isObj(b)) return err(400, 'validation');
  const email = validateEmail(b.email);
  if (!email || typeof b.password !== 'string' || b.password.length > 1024) return err(401, 'invalid_credentials');
  const code = typeof b.code === 'string' ? b.code.replace(/\s/g, '') : '';
  const recovery = typeof b.recoveryCode === 'string' ? b.recoveryCode : '';
  const now = d.now(), since = new Date(now.getTime() - WINDOW_MS);
  const k1 = attemptKey(req.ip, email), k2 = sha256Hex('acct|' + email);   // per IP+email, and per account (stops IP rotation)
  const [f1, f2] = await Promise.all([d.repo.failuresSince(k1, since), d.repo.failuresSince(k2, since)]);
  const wait = Math.max(retryAfterMs(f1.map(x => x.getTime()), now.getTime(), 4), retryAfterMs(f2.map(x => x.getTime()), now.getTime(), 20));
  if (wait > 0) return err(429, 'too_many_attempts', {}, { 'Retry-After': String(Math.ceil(wait / 1000)) });

  const user = await d.repo.getOwnerByEmail(email);
  const passOk = await verifyPassword(b.password, user?.passwordHash ?? await getDummyHash());
  let ok = false, enrolledNow = false;
  if (user && passOk) { const r = await secondFactor(user, code, recovery, now, d); ok = r.ok; enrolledNow = r.enrolledNow; }
  if (!ok) {
    await Promise.all([d.repo.recordFailure(k1, now), d.repo.recordFailure(k2, now), d.repo.audit({ actor: 'anonymous', action: 'auth.login_failed' })]);
    return err(401, 'invalid_credentials');            // identical for unknown e-mail / bad password / bad code
  }
  await Promise.all([d.repo.clearFailures(k1), d.repo.clearFailures(k2)]);
  const { token, hash } = newSessionToken(), t = newSessionTimes(now);
  await d.repo.createSession({ userId: user!.id, tokenHash: hash, createdAt: t.createdAt, expiresAt: t.expiresAt, userAgent: (req.headers['user-agent'] ?? '').slice(0, 200) || null });
  if (needsRehash(user!.passwordHash)) { try { await d.repo.rehashPassword(user!.id, await hashPassword(b.password)); } catch { /* best effort: the old hash still works */ } }   // upgrade old hashes (e.g. scrypt p=1 -> p=3) now that we hold the right password
  await d.repo.audit({ actor: email, action: enrolledNow ? 'auth.login_mfa_enrolled' : 'auth.login' });
  return json(200, { email, mfaEnrolled: enrolledNow }, { 'Set-Cookie': sessionCookie(token, d.config.production) });
}

async function secondFactor(user: AdminUser, code: string, recovery: string, now: Date, d: Deps): Promise<{ ok: boolean; enrolledNow: boolean }> {
  const no = { ok: false, enrolledNow: false };
  if (!user.totpSecretEnc) return no;
  if (code) {
    let secret: Buffer; try { secret = decryptSecret(user.totpSecretEnc, d.config.secretKey); } catch { return no; }
    const r = verifyTotp(secret, code, Math.floor(now.getTime() / 1000), { lastUsedStep: user.totpLastStep });
    if (!r.ok || r.step === undefined) return no;
    if (!user.totpEnabled) return { ok: await d.repo.enableTotp(user.id, r.step), enrolledNow: true };   // first valid code confirms enrolment
    return { ok: await d.repo.advanceTotpStep(user.id, r.step), enrolledNow: false };                      // atomic replay guard
  }
  if (recovery && user.totpEnabled) {
    for (const rc of await d.repo.listUnusedRecoveryCodes(user.id)) {
      if (await verifyRecoveryCode(recovery, rc.hash)) return { ok: await d.repo.markRecoveryUsed(rc.id), enrolledNow: false };
    }
  }
  return no;
}

// ---------------- password change ----------------
/** Password + current authenticator code, with the same throttle for everything that needs "prove it is you again" (password change, data export). A used code can never be replayed. */
async function reauthenticate(d: Deps, s: SessionRecord, purpose: string, password: unknown, code: unknown): Promise<{ ok: true; user: AdminUser } | { ok: false; res: Res }> {
  if (typeof password !== 'string' || typeof code !== 'string') return { ok: false, res: err(400, 'validation') };
  const user = await d.repo.getOwnerByEmail(s.email);
  if (!user || !user.totpSecretEnc) return { ok: false, res: err(401, 'invalid_credentials') };
  const now = d.now();
  const key = sha256Hex(purpose + '|' + s.email);
  const wait = retryAfterMs((await d.repo.failuresSince(key, new Date(now.getTime() - WINDOW_MS))).map(x => x.getTime()), now.getTime(), 4);
  if (wait > 0) return { ok: false, res: err(429, 'too_many_attempts', {}, { 'Retry-After': String(Math.ceil(wait / 1000)) }) };
  const t = verifyTotp(decryptSecret(user.totpSecretEnc, d.config.secretKey), code.replace(/\s/g, ''), Math.floor(now.getTime() / 1000), { lastUsedStep: user.totpLastStep });
  const good = (await verifyPassword(password, user.passwordHash)) && t.ok && t.step !== undefined && (await d.repo.advanceTotpStep(user.id, t.step));
  if (!good) { await d.repo.recordFailure(key, now); return { ok: false, res: err(401, 'invalid_credentials') }; }
  await d.repo.clearFailures(key);
  return { ok: true, user };
}

async function changePassword(req: Req, b: unknown, d: Deps, s: SessionRecord): Promise<Res> {
  if (!isObj(b) || typeof b.newPassword !== 'string') return err(400, 'validation');
  const re = await reauthenticate(d, s, 'pwchange', b.currentPassword, b.code); if (!re.ok) return re.res;
  const user = re.user, now = d.now(), key = sha256Hex('pwchange|' + s.email);
  const issues = validatePassword(b.newPassword, user.email);
  if (issues.length) return err(400, 'validation', { fields: { newPassword: issues.join(',') } });
  await d.repo.updatePasswordHash(user.id, await hashPassword(b.newPassword));
  await d.repo.revokeAllSessions(user.id, now);                       // every device must sign in again
  await d.repo.audit({ actor: user.email, action: 'auth.password_changed' });
  return json(200, { ok: true, signedOut: true }, { 'Set-Cookie': clearSessionCookie(d.config.production) });
}

// ---------------- sessions (X5) ----------------
const sessionOut = (x: SessionRecord, current: number) => ({ id: x.id, createdAt: x.createdAt.toISOString(), lastSeenAt: x.lastSeenAt.toISOString(), expiresAt: x.expiresAt.toISOString(), userAgent: x.userAgent, current: x.id === current });
async function sessions(m: string, route: string[], d: Deps, me: SessionRecord, audit: AuditFn): Promise<Res> {
  const now = d.now();
  const live = async () => (await d.repo.listSessions(me.userId)).filter(x => evaluateSession(x, now) === 'valid');
  if (route.length === 1) return m === 'GET' ? json(200, { items: (await live()).map(x => sessionOut(x, me.id)) }) : err(405, 'method_not_allowed');
  if (route.length === 2 && route[1] === 'revoke-others') {
    if (m !== 'POST') return err(405, 'method_not_allowed');
    const others = (await live()).filter(x => x.id !== me.id);
    for (const x of others) await d.repo.revokeSession(x.id, now);
    await audit('session.revoke_others', 'session', undefined, { count: others.length });
    return json(200, { revoked: others.length });
  }
  const id = route.length === 2 ? parseId(route[1]) : null;
  if (id === null) return err(404, 'not_found');
  if (m !== 'DELETE') return err(405, 'method_not_allowed');
  const target = (await live()).find(x => x.id === id);   // only this owner's own, still-valid sessions can be addressed
  if (!target) return err(404, 'not_found');
  await d.repo.revokeSession(target.id, now); await audit('session.revoke', 'session', String(target.id), { current: target.id === me.id });
  return json(200, { ok: true, signedOut: target.id === me.id }, target.id === me.id ? { 'Set-Cookie': clearSessionCookie(d.config.production) } : {});
}

// ---------------- dashboard (X5) ----------------
async function dashboard(d: Deps, me: SessionRecord): Promise<Res> {
  const now = d.now();
  const [products, report, audit, sess, settings, home, builder] = await Promise.all([d.repo.listProducts(), publishReport(d.repo), d.repo.listAudit(200), d.repo.listSessions(me.userId), d.repo.getSettings(), d.repo.getHomeContent(), d.repo.getBuilderSettings()]);
  const n = (v: string) => products.filter(p => p.visibility === v).length;
  const outOfStock = products.filter(p => p.visibility === 'published' && (p.sizes.length ? p.sizes.every(s => s.availability !== 'AVAILABLE') : p.availability !== 'AVAILABLE')).length;
  const lastPublish = audit.find(x => x.action === 'catalog.publish');
  const lastEdit = products.reduce<Date | null>((m, p) => (!m || p.updatedAt > m ? p.updatedAt : m), null);
  return json(200, {
    products: { total: products.length, published: n('published'), draft: n('draft'), hidden: n('hidden'), archived: n('archived'), outOfStock },
    publish: { willBePublic: report.counts.willBePublic, warnings: report.warnings, lastPublishedAt: lastPublish ? lastPublish.at.toISOString() : null, changedSincePublish: Boolean(lastEdit && (!lastPublish || lastEdit > lastPublish.at)) },
    site: { socialLinks: Object.values(settings.social).filter(Boolean).length + (settings.facebookUrl ? 1 : 0), hasAddress: Boolean(settings.address), hasHours: Boolean(settings.openingHours), hasDeliveryAreas: Boolean(settings.deliveryAreas), hasMap: Boolean(settings.mapUrl),
      bannerOn: Boolean(home.bannerText), minItems: builder.minItems, cardMessage: builder.cardMessageEnabled },
    sessions: { active: sess.filter(x => evaluateSession(x, now) === 'valid').length },
    recent: audit.slice(0, 6).map(x => ({ at: x.at.toISOString(), actor: x.actor, action: x.action, entity: x.entity ?? null, entityId: x.entityId ?? null })),
  });
}

// ---------------- export (X6): needs password + authenticator code again ----------------
async function exportData(b: unknown, d: Deps, me: SessionRecord, audit: AuditFn): Promise<Res> {
  if (!isObj(b) || (b.format !== 'csv' && b.format !== 'json')) return err(400, 'validation', { fields: { format: 'invalid_value' } });
  const re = await reauthenticate(d, me, 'export', b.currentPassword, b.code); if (!re.ok) return re.res;
  const now = d.now(), r = d.repo;
  const [products, categories, occasions, flowerTypes, colors, wrapOptions, settings, home, builder, images] = await Promise.all([r.listProducts(), r.listCategories(), r.listTaxonomy('occasions'), r.listTaxonomy('flower-types'), r.listTaxonomy('colors'),
    r.listWrapOptions(), r.getSettings(), r.getHomeContent(), r.getBuilderSettings(), r.listAllImages()]);
  const text = b.format === 'csv' ? productsCsv(products) : exportJson({ products, categories, occasions, flowerTypes, colors, wrapOptions, settings, home, builder, images }, now);
  await audit('export.download', 'export', undefined, { format: b.format, products: products.length });
  const stamp = now.toISOString().slice(0, 10);
  return { status: 200, headers: { ...SECURITY_HEADERS, 'Content-Type': b.format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="rbn-${b.format === 'csv' ? 'products' : 'export'}-${stamp}.${b.format}"` }, body: Buffer.from(text, 'utf8') };
}

// ---------------- catalogue ----------------
type AuditFn = (action: string, entity?: string, entityId?: string, detail?: Record<string, unknown>) => Promise<void>;

async function products(m: string, route: string[], body: unknown, d: Deps, audit: AuditFn): Promise<Res> {
  if (route.length === 1) {
    if (m === 'GET') return json(200, { items: (await d.repo.listProducts()).map(pOut) });
    if (m !== 'POST') return err(405, 'method_not_allowed');
    const v = validateProductCreate(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
    const p = await d.repo.createProduct(v.value); await audit('product.create', 'product', String(p.id), { code: p.code });
    return json(201, pOut(p));
  }
  const id = route.length === 2 ? parseId(route[1]) : null;
  if (id === null) return err(404, 'not_found');
  if (m === 'GET') { const p = await d.repo.getProduct(id); return p ? json(200, pOut(p)) : err(404, 'not_found'); }
  if (m !== 'PATCH') return err(405, 'method_not_allowed');     // no DELETE: products are archived, never deleted
  const cur = await d.repo.getProduct(id); if (!cur) return err(404, 'not_found');
  const v = validateProductPatch(body, cur); if (!v.ok) return err(400, 'validation', { fields: v.fields });
  const p = await d.repo.updateProduct(id, v.value);
  await audit('product.update', 'product', String(id), { code: p.code, fields: Object.keys(v.value) });
  return json(200, pOut(p));
}
const pOut = (p: import('./types.ts').ProductRecord) => ({ ...p, updatedAt: p.updatedAt.toISOString() });

// categories, occasions, flower types and colours share one shape and one handler
async function categories(m: string, route: string[], body: unknown, d: Deps, audit: AuditFn, kind?: import('./types.ts').TaxonomyKind): Promise<Res> {
  const name = kind ? ({ occasions: 'occasion', 'flower-types': 'flower_type', colors: 'color' } as const)[kind] : 'category';   // audit entity names
  const list = () => (kind ? d.repo.listTaxonomy(kind) : d.repo.listCategories());
  const create = (i: import('./types.ts').CategoryInput) => (kind ? d.repo.createTaxonomy(kind, i) : d.repo.createCategory(i));
  const update = (id: number, p: import('./types.ts').CategoryPatch) => (kind ? d.repo.updateTaxonomy(kind, id, p) : d.repo.updateCategory(id, p));
  if (route.length === 1) {
    if (m === 'GET') return json(200, { items: await list() });
    if (m !== 'POST') return err(405, 'method_not_allowed');
    const v = validateCategoryCreate(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
    const c = await create(v.value); await audit(name + '.create', name, String(c.id));
    return json(201, c);
  }
  const id = route.length === 2 ? parseId(route[1]) : null;
  if (id === null) return err(404, 'not_found');
  if (m !== 'PATCH') return err(405, 'method_not_allowed');
  const v = validateCategoryPatch(body); if (!v.ok) return err(400, 'validation', { fields: v.fields });
  const c = await update(id, v.value); await audit(name + '.update', name, String(id), { fields: Object.keys(v.value) });
  return json(200, c);
}



// ---------------- publishing (Phase 4d) ----------------
const publicCache = new WeakMap<Deps, { at: number; res: Res }>();
async function publicCatalog(req: Req, d: Deps): Promise<Res> {
  const m = req.method.toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') return err(405, 'method_not_allowed');
  const cached = publicCache.get(d);
  if (d.config.production && cached && d.now().getTime() - cached.at < 15_000) return cached.res;   // protects the small free database from repeated downloads
  try {
    const res = json(200, catalogJson(await buildCatalog(d.repo, d.now())), { 'Cache-Control': 'public, max-age=60' });
    if (d.config.production) publicCache.set(d, { at: d.now().getTime(), res });
    return res;
  } catch (e) { if (e instanceof CatalogError) return err(503, 'catalog_invalid'); throw e; }
}

async function publish(m: string, d: Deps, audit: AuditFn): Promise<Res> {
  if (m === 'GET') return json(200, { ...(await publishReport(d.repo)), hookConfigured: Boolean(d.config.deployHookUrl) });
  if (m !== 'POST') return err(405, 'method_not_allowed');
  let snap;
  try { snap = await buildCatalog(d.repo, d.now()); }
  catch (e) { if (e instanceof CatalogError) { await audit('catalog.publish_refused', 'catalog'); return err(422, 'catalog_invalid', { detail: e.message.slice(0, 500) }); } throw e; }
  let hook: { triggered: boolean; ok?: boolean; status?: number } = { triggered: false };
  await audit('catalog.publish', 'catalog', undefined, { products: snap.products.length, hook: Boolean(d.config.deployHookUrl) });
  if (d.config.deployHookUrl) {
    try {
      const r = await (d.fetch ?? fetch)(d.config.deployHookUrl, { method: 'POST', signal: AbortSignal.timeout(8000), redirect: 'manual' });
      hook = { triggered: true, ok: r.ok, status: r.status };
    } catch { hook = { triggered: true, ok: false }; }
  }
  return json(200, { products: snap.products.length, generatedAt: snap.generatedAt, hook });
}


// ---------------- images (Phase 5) ----------------
const KEY_RE = /^[a-f0-9]{32}\.webp$/;
function isUploadRoute(m: string, r: string[]) {
  return (m === 'POST' && r[0] === 'products' && r[2] === 'images' && (r.length === 3 || (r.length === 5 && r[4] === 'replace')))
    || (m === 'PUT' && r[0] === 'categories' && r.length === 3 && r[2] === 'image');
}
const imgOut = (i: ImageRecord) => ({ ...i, url: `/api/admin/images/${i.key}` });
const IMAGE_ERRORS: Record<ImageError['code'], number> = { empty: 400, too_large: 413, unsupported_type: 415, corrupt: 422, too_small: 422, bad_shape: 422, animated: 422, processing_unavailable: 503 };

function validAlt(v: string | undefined): string | null {
  if (typeof v !== 'string') return null;
  const t = v.normalize('NFC').trim();
  return t.length >= 1 && t.length <= 200 && !/[\u0000-\u001f\u007f<>]/.test(t) ? t : null;
}
function altFrom(q: Record<string, string> | undefined): { ok: true; altSi: string; altEn: string } | { ok: false; res: Res } {
  const altSi = validAlt(q?.altSi), altEn = validAlt(q?.altEn), fields: Record<string, string> = {};
  if (!altSi) fields.altSi = 'required_1_to_200_chars'; if (!altEn) fields.altEn = 'required_1_to_200_chars';
  return Object.keys(fields).length ? { ok: false, res: err(400, 'validation', { fields }) } : { ok: true, altSi: altSi!, altEn: altEn! };
}
/** Checks size + type + decodes + re-encodes. Returns the asset or an error response. */
async function intake(req: Req): Promise<{ ok: true; asset: Awaited<ReturnType<typeof processImage>> } | { ok: false; res: Res }> {
  const b = req.rawBody;
  if (!b || b.length === 0) return { ok: false, res: err(400, 'image_required') };
  if (b.length > MAX_UPLOAD_BYTES) return { ok: false, res: err(413, 'image_too_large', { maxBytes: MAX_UPLOAD_BYTES }) };
  try { return { ok: true, asset: await processImage(b) }; }
  catch (e) { if (e instanceof ImageError) return { ok: false, res: err(IMAGE_ERRORS[e.code], 'image_' + e.code) }; throw e; }
}

async function productImages(req: Req, m: string, route: string[], body: unknown, d: Deps, audit: AuditFn): Promise<Res> {
  const pid = parseId(route[1]); if (pid === null) return err(404, 'not_found');
  const product = await d.repo.getProduct(pid); if (!product) return err(404, 'not_found');
  const detail = (extra: Record<string, unknown> = {}) => ({ code: product.code, ...extra });
  if (route.length === 3) {
    if (m === 'GET') return json(200, { items: (await d.repo.listImages(pid)).map(imgOut), max: MAX_PRODUCT_IMAGES });
    if (m !== 'POST') return err(405, 'method_not_allowed');
    const alt = altFrom(req.query); if (!alt.ok) return alt.res;
    if ((await d.repo.listImages(pid)).length >= MAX_PRODUCT_IMAGES) return err(409, 'max_images', { max: MAX_PRODUCT_IMAGES });   // checked BEFORE the costly processing
    const x = await intake(req); if (!x.ok) return x.res;
    const rec = await d.repo.addImage(pid, x.asset, alt.altSi, alt.altEn);
    await audit('image.upload', 'product', String(pid), detail({ imageId: rec.id, bytes: rec.byteSize }));
    return json(201, imgOut(rec));
  }
  if (route[3] === 'order' && route.length === 4) {
    if (m !== 'PUT') return err(405, 'method_not_allowed');
    if (!isObj(body) || Object.keys(body).some(k => k !== 'ids') || !Array.isArray(body.ids) || !body.ids.every(x => Number.isSafeInteger(x) && (x as number) > 0)) return err(400, 'validation', { fields: { ids: 'list_of_ids' } });
    const list = await d.repo.reorderImages(pid, body.ids as number[]);
    await audit('image.reorder', 'product', String(pid), detail({ ids: body.ids }));
    return json(200, { items: list.map(imgOut), max: MAX_PRODUCT_IMAGES });
  }
  const iid = parseId(route[3]); if (iid === null) return err(404, 'not_found');
  if (route.length === 4) {
    if (m === 'DELETE') { await d.repo.deleteImage(pid, iid); await audit('image.delete', 'product', String(pid), detail({ imageId: iid })); return json(200, { ok: true }); }
    if (m !== 'PATCH') return err(405, 'method_not_allowed');
    if (!isObj(body) || Object.keys(body).some(k => k !== 'altSi' && k !== 'altEn') || (body.altSi === undefined && body.altEn === undefined)) return err(400, 'validation', { fields: { body: 'altSi_altEn_only' } });
    const cur = (await d.repo.listImages(pid)).find(i => i.id === iid); if (!cur) return err(404, 'not_found');
    const altSi = body.altSi === undefined ? cur.altSi : validAlt(body.altSi as string), altEn = body.altEn === undefined ? cur.altEn : validAlt(body.altEn as string);
    if (!altSi || !altEn) return err(400, 'validation', { fields: { alt: 'required_1_to_200_chars' } });
    const rec = await d.repo.updateImageAlt(pid, iid, altSi, altEn);
    await audit('image.alt', 'product', String(pid), detail({ imageId: iid }));
    return json(200, imgOut(rec));
  }
  if (route.length === 5 && route[4] === 'replace' && m === 'POST') {
    const hasAlt = req.query?.altSi !== undefined || req.query?.altEn !== undefined;
    const alt = hasAlt ? altFrom(req.query) : null; if (alt && !alt.ok) return alt.res;
    if (!(await d.repo.listImages(pid)).some(i => i.id === iid)) return err(404, 'not_found');
    const x = await intake(req); if (!x.ok) return x.res;
    const rec = await d.repo.replaceImage(pid, iid, x.asset, alt && alt.ok ? { altSi: alt.altSi, altEn: alt.altEn } : undefined);
    await audit('image.replace', 'product', String(pid), detail({ imageId: iid, bytes: rec.byteSize }));
    return json(200, imgOut(rec));
  }
  return err(404, 'not_found');
}

async function categoryImage(req: Req, m: string, route: string[], d: Deps, audit: AuditFn): Promise<Res> {
  const id = route.length === 3 ? parseId(route[1]) : null; if (id === null) return err(404, 'not_found');
  if (!(await d.repo.listCategories()).some(c => c.id === id)) return err(404, 'not_found');
  if (m === 'DELETE') { await d.repo.setCategoryImage(id, null); await audit('categoryImage.delete', 'category', String(id)); return json(200, { ok: true }); }
  if (m !== 'PUT') return err(405, 'method_not_allowed');
  const alt = altFrom(req.query); if (!alt.ok) return alt.res;
  const x = await intake(req); if (!x.ok) return x.res;
  await d.repo.setCategoryImage(id, x.asset, alt.altSi, alt.altEn);
  await audit('categoryImage.set', 'category', String(id), { bytes: x.asset.byteSize });
  return json(200, { ok: true, url: `/api/admin/images/${x.asset.key}` });
}

const imageRes = (data: Buffer, headers: Record<string, string>): Res => ({ status: 200, headers: { ...SECURITY_HEADERS, 'Content-Type': 'image/webp', 'Content-Length': String(data.length), ...headers }, body: data });
async function adminImage(key: string, d: Deps): Promise<Res> {   // signed-in owner only: previews of drafts too
  if (!KEY_RE.test(key)) return err(404, 'not_found');
  const data = await d.repo.getImageData(key); return data ? imageRes(data, { 'Cache-Control': 'private, max-age=3600' }) : err(404, 'not_found');
}
async function publicImage(req: Req, key: string, d: Deps): Promise<Res> {   // only images of PUBLISHED products / ACTIVE categories; used by the website build
  const m = req.method.toUpperCase(); if (m !== 'GET' && m !== 'HEAD') return err(405, 'method_not_allowed');
  if (!KEY_RE.test(key)) return err(404, 'not_found');
  const data = await d.repo.getPublicImage(key); if (!data) return err(404, 'not_found');
  return imageRes(data, { 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin' });   // keys are random and never reused: safe to cache forever
}


// ---------------- forgot password (recovery code) ----------------
// Needs the account e-mail AND one unused recovery code (shown once at setup). The code is consumed, the password changes, every session
// is signed out, and the owner still needs the authenticator app (or another recovery code) to sign in. Identical answer for every failure.
async function recoverPassword(req: Req, b: unknown, d: Deps): Promise<Res> {
  if (!isObj(b) || Object.keys(b).some(k => !['email', 'recoveryCode', 'newPassword'].includes(k))) return err(400, 'validation');
  const email = validateEmail(b.email);
  if (!email || typeof b.recoveryCode !== 'string' || typeof b.newPassword !== 'string' || b.recoveryCode.length > 64 || b.newPassword.length > 1024) return err(401, 'invalid_credentials');
  const now = d.now(), since = new Date(now.getTime() - WINDOW_MS);
  const k1 = sha256Hex('recover|' + req.ip + '|' + email), k2 = sha256Hex('recoveracct|' + email);
  const [f1, f2] = await Promise.all([d.repo.failuresSince(k1, since), d.repo.failuresSince(k2, since)]);
  const wait = Math.max(retryAfterMs(f1.map(x => x.getTime()), now.getTime(), 4), retryAfterMs(f2.map(x => x.getTime()), now.getTime(), 10));
  if (wait > 0) return err(429, 'too_many_attempts', {}, { 'Retry-After': String(Math.ceil(wait / 1000)) });
  const issues = validatePassword(b.newPassword, email);
  if (issues.length) return err(400, 'validation', { fields: { newPassword: issues.join(',') } });   // checked first so a weak password does not burn the code
  const user = await d.repo.getOwnerByEmail(email);
  let ok = false;
  if (user && user.totpEnabled) {
    for (const rc of await d.repo.listUnusedRecoveryCodes(user.id)) {
      if (await verifyRecoveryCode(b.recoveryCode, rc.hash)) { ok = await d.repo.markRecoveryUsed(rc.id); break; }
    }
  } else await getDummyHash();
  if (!ok) {
    await Promise.all([d.repo.recordFailure(k1, now), d.repo.recordFailure(k2, now), d.repo.audit({ actor: 'anonymous', action: 'auth.recover_failed' })]);
    return err(401, 'invalid_credentials');
  }
  await d.repo.updatePasswordHash(user!.id, await hashPassword(b.newPassword));
  await d.repo.revokeAllSessions(user!.id, now);
  await Promise.all([d.repo.clearFailures(k1), d.repo.clearFailures(k2), d.repo.audit({ actor: email, action: 'auth.password_recovered' })]);
  return json(200, { ok: true, next: 'sign_in' });
}

