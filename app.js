// Admin panel (Phase 4c). Plain browser JS, no framework, no inline code (CSP: script-src 'self').
// Security rule: every piece of data is put on the page as text nodes only (never parsed as HTML).
import { T } from './i18n.js';

const root = document.getElementById('app');
let lang = 'si';
try { const l = localStorage.getItem('rbn_admin_lang'); if (l === 'si' || l === 'en') lang = l; } catch { /* storage may be unavailable */ }
let session = null;     // { email }
let dirty = false;      // true while a form on the page has edits that are not saved yet
let flash = null;       // { kind: 'ok' | 'bad', text } shown once on the next page

const t = (k, vars) => { let s = T[lang].ui[k] ?? T.en.ui[k] ?? k; for (const [a, b] of Object.entries(vars ?? {})) s = s.replace(`{${a}}`, String(b)); return s; };
const errText = (code, vars) => {
  if (code.startsWith('invalid_size_option:')) return errText('invalid_size_option') + ' (' + code.slice(20).split(',').map(p => { const [f, c] = p.split('='); return fieldName(f) + ': ' + errText(c); }).join('; ') + ')'; let s = T[lang].err[code] ?? T.en.err[code] ?? T[lang].err.unknown; for (const [a, b] of Object.entries(vars ?? {})) s = s.replace(`{${a}}`, String(b)); return s; };
const fieldName = k => T[lang].field[k.replace('.', '_')] ?? k;   // server field 'social.instagram' -> text key 'social_instagram'
const enumName = k => T[lang].enum[k] ?? k;

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el) el[k] = v;
    else el.setAttribute(k, String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

async function api(method, path, body) {
  let res;
  try {
    res = await fetch('/api/admin/' + path, { method, credentials: 'same-origin', headers: body !== undefined ? { 'Content-Type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch { throw { status: 0, error: 'network', fields: {}, retryAfter: 0 }; }
  let data = null; try { data = await res.json(); } catch { /* empty body */ }
  if (res.ok) return data;
  const e = { status: res.status, error: data?.error ?? 'server_error', fields: data?.fields ?? {}, detail: typeof data?.detail === 'string' ? data.detail : '', retryAfter: Number(res.headers.get('Retry-After')) || 0 };
  if (res.status === 401 && e.error === 'not_signed_in') { dirty = false; session = null; flash = { kind: 'bad', text: t('sessionEnded') }; if (location.hash !== '#login') location.hash = '#login'; else render(); }
  throw e;
}
const apiErrorText = e => errText(e.error, { s: e.retryAfter });

// ---------- small UI helpers ----------
function banner() { const f = flash; return f ? h('div', { class: 'banner ' + f.kind, role: f.kind === 'bad' ? 'alert' : 'status' }, f.text) : null; }
function row(name, labelKey, input, hint) {
  return h('div', { class: 'row' }, h('label', { htmlFor: input.id }, labelKey ? t(labelKey) : fieldName(name)), input, hint ? h('p', { class: 'hint' }, hint) : null, h('p', { class: 'err', id: 'err-' + name, role: 'alert' }));
}
function showErrors(form, fields) {
  for (const p of form.querySelectorAll('.err')) p.textContent = '';
  const general = [];
  for (const [k, code] of Object.entries(fields ?? {})) {
    const slot = form.querySelector('#err-' + CSS.escape(k));
    const text = errText(code);
    if (slot) slot.textContent = text; else general.push(fieldName(k) + ': ' + text);
  }
  return general;
}
function formError(form, e) {
  const general = showErrors(form, e.fields);
  const box = form.querySelector('.form-error');
  box.textContent = [apiErrorText(e), e.detail, ...general].filter(Boolean).join(' ');
  box.hidden = false;
}
function clearFormError(form) { const b = form.querySelector('.form-error'); b.hidden = true; b.textContent = ''; for (const p of form.querySelectorAll('.err')) p.textContent = ''; }
const formErrorBox = () => h('div', { class: 'banner bad form-error', role: 'alert', hidden: true });
const input = (id, type, value, extra) => h('input', { id, name: id, type, value: value ?? '', ...extra });
const select = (id, options, value) => h('select', { id, name: id }, options.map(([v, label]) => h('option', { value: v, selected: v === value }, label)));
const money = n => t('rs') + ' ' + Number(n).toLocaleString('en-US');
const priceText = p => {
  if (p.sizes?.length) { const known = p.sizes.filter(s => s.priceMode === 'PRICE_SET' && s.priceLkr != null).map(s => s.priceLkr); return (known.length ? money(Math.min(...known)) + '+ ' : '') + '(' + p.sizes.map(s => t(SIZE_LABEL[s.size]).split(' ')[0]).join('/') + ')'; }
  return p.priceMode === 'PRICE_SET' && p.priceLkr != null ? money(p.priceLkr) : enumName(p.priceMode);
};
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const pname = p => (lang === 'si' ? p.nameSi : p.nameEn) || p.nameEn || p.nameSi;
const cname = c => (lang === 'si' ? c.nameSi : c.nameEn) || c.nameEn || c.nameSi;
async function submit(form, btn, work) {   // shared submit wrapper: disables the button, shows errors
  clearFormError(form); btn.disabled = true;
  try { await work(); } catch (e) { if (e && e.error) formError(form, e); else throw e; } finally { btn.disabled = false; }
}

// ---------- layout ----------
const NAV = [['#dashboard', 'navDashboard'], ['#products', 'navProducts'], ['#categories', 'navCategories'], ['#occasions', 'navOccasions'], ['#flower-types', 'navFlowerTypes'], ['#colors', 'navColors'], ['#home', 'navHome'], ['#builder', 'navBuilder'], ['#publish', 'navPublish'], ['#settings', 'navSettings'], ['#sessions', 'navSessions'], ['#export', 'navExport'], ['#password', 'navPassword'], ['#audit', 'navAudit']];
function langButton() {
  return h('button', { type: 'button', class: 'secondary small', onclick: () => { if (dirty && !confirm(t('unsavedWarn'))) return; dirty = false; lang = lang === 'si' ? 'en' : 'si'; try { localStorage.setItem('rbn_admin_lang', lang); } catch { /* ignore */ } render(); } }, t('lang'));
}
function shell(current, ...content) {
  const top = h('header', { class: 'top' },
    h('span', { class: 'brand' }, t('brand')),
    h('nav', { 'aria-label': 'Admin' }, NAV.map(([href, key]) => h('a', { href, 'aria-current': current === href ? 'page' : null }, t(key)))),
    langButton(),
    h('span', { class: 'hint mono' }, session?.email ?? ''),
    h('button', { type: 'button', class: 'secondary small', onclick: logout }, t('logout')));
  return [top, h('main', null, banner(), ...content)];
}
function mount(nodes, keepFlash = false) { dirty = false; root.replaceChildren(...nodes); if (!keepFlash) flash = null; document.documentElement.lang = lang; document.title = t('brand'); }
const go = hash => { dirty = false; if (location.hash === hash) render(); else location.hash = hash; };   // hashchange triggers render, so never do both
async function logout() { try { await api('POST', 'logout', {}); } catch { /* session may already be gone */ } session = null; go('#login'); }

// ---------- login ----------
function loginView(needsSetup = false) {
  let recovery = false;
  const box = h('div', { class: 'login' });
  const draw = () => {
    const form = h('form', { class: 'card', novalidate: true },
      h('h1', null, t('loginTitle')), banner(), formErrorBox(),
      row('email', 'email', input('email', 'email', '', { autocomplete: 'username', required: true })),
      row('password', 'password', input('password', 'password', '', { autocomplete: 'current-password', required: true })),
      recovery ? row('recoveryCode', 'recoveryCode', input('recoveryCode', 'text', '', { autocomplete: 'off', required: true, spellcheck: false }))
               : row('code', 'authCode', input('code', 'text', '', { autocomplete: 'one-time-code', inputMode: 'numeric', maxLength: 8, required: true })),
      h('p', { class: 'hint' }, t('loginNote')),
      h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('signIn')), h('a', { class: 'btn secondary', href: '#recover' }, t('forgot')), needsSetup ? h('a', { class: 'btn secondary', href: '#setup' }, t('firstTime')) : null, h('button', { type: 'button', class: 'secondary', onclick: () => { recovery = !recovery; draw(); } }, recovery ? t('useCode') : t('useRecovery')), langButton()));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      await submit(form, btn, async () => {
        const body = { email: form.email.value, password: form.password.value };
        if (recovery) body.recoveryCode = form.recoveryCode.value; else body.code = form.code.value;
        const r = await api('POST', 'login', body);
        session = { email: r.email };
        flash = r.mfaEnrolled ? { kind: 'ok', text: t('mfaEnrolled') } : null;
        go('#dashboard');
      });
    });
    box.replaceChildren(form);
  };
  draw();
  return [box];
}

// ---------- first-owner setup and forgotten password (shown before sign-in) ----------
function codeList(codes) { return h('ul', { class: 'mono' }, codes.map(c => h('li', null, c))); }
function setupView() {
  const box = h('div', { class: 'login' });
  const form = h('form', { class: 'card', novalidate: true }, h('h1', null, t('setupTitle')), h('p', null, t('setupIntro')), formErrorBox(),
    row('bootstrapToken', 'setupToken', input('bootstrapToken', 'password', '', { autocomplete: 'off', required: true })),
    row('email', 'email', input('email', 'email', '', { autocomplete: 'username', required: true })),
    row('password', 'password', input('password', 'password', '', { autocomplete: 'new-password', required: true })),
    row('password2', 'setupPassword2', input('password2', 'password', '', { autocomplete: 'new-password', required: true })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('setupBtn')), h('a', { class: 'btn secondary', href: '#login' }, t('backToLogin'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (form.password.value !== form.password2.value) { const b = form.querySelector('.form-error'); b.hidden = false; b.textContent = errText('passwords_differ'); return; }
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      const r = await api('POST', 'bootstrap', { bootstrapToken: form.bootstrapToken.value, email: form.email.value, password: form.password.value });
      form.password.value = ''; form.password2.value = ''; form.bootstrapToken.value = '';
      box.replaceChildren(h('div', { class: 'card' }, h('h1', null, t('setupDoneTitle')), h('div', { class: 'banner bad', role: 'alert' }, t('setupDoneWarn')),
        h('h2', null, t('setupSecret')), h('p', { class: 'mono' }, r.secret), h('h2', null, t('setupUri')), h('p', { class: 'mono' }, r.otpauthUri),
        h('h2', null, t('setupCodes')), codeList(r.recoveryCodes), h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#login' }, t('setupSaved')))));
    });
  });
  box.append(form); return [box];
}
function recoverView() {
  const form = h('form', { class: 'card', novalidate: true }, h('h1', null, t('recoverTitle')), h('p', null, t('recoverIntro')), formErrorBox(),
    row('email', 'email', input('email', 'email', '', { autocomplete: 'username', required: true })),
    row('recoveryCode', 'recoveryCode', input('recoveryCode', 'text', '', { autocomplete: 'off', required: true, spellcheck: false })),
    row('newPassword', 'newPassword2', input('newPassword', 'password', '', { autocomplete: 'new-password', required: true })),
    row('newPassword2', 'setupPassword2', input('newPassword2', 'password', '', { autocomplete: 'new-password', required: true })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('recoverBtn')), h('a', { class: 'btn secondary', href: '#login' }, t('backToLogin'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (form.newPassword.value !== form.newPassword2.value) { const b = form.querySelector('.form-error'); b.hidden = false; b.textContent = errText('passwords_differ'); return; }
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      await api('POST', 'recover', { email: form.email.value, recoveryCode: form.recoveryCode.value, newPassword: form.newPassword.value });
      flash = { kind: 'ok', text: t('recoverDone') }; go('#login');
    });
  });
  return [h('div', { class: 'login' }, form)];
}

// ---------- products ----------
async function productsView() {
  const [{ items }, cats] = await Promise.all([api('GET', 'products'), api('GET', 'categories')]);
  const catName = Object.fromEntries(cats.items.map(c => [c.slug, cname(c)]));
  let filter = 'all';
  const body = h('div', { class: 'scroll' });
  const toggleStock = async p => {
    try { const r = await api('PATCH', 'products/' + p.id, { availability: p.availability === 'AVAILABLE' ? 'OUT_OF_STOCK' : 'AVAILABLE' }); Object.assign(p, r); draw(); }
    catch (e) { flash = { kind: 'bad', text: apiErrorText(e) }; render(); }
  };
  const draw = () => {
    const rows = items.filter(p => filter === 'all' || p.visibility === filter);
    body.replaceChildren(rows.length === 0 ? h('p', null, t('emptyProducts')) : h('table', null,
      h('thead', null, h('tr', null, ['code', 'name', 'category', 'price', 'stock', 'status', ''].map(k => h('th', null, k ? t(k) : '')))),
      h('tbody', null, rows.map(p => h('tr', null,
        h('td', { class: 'mono' }, p.code), h('td', null, pname(p)), h('td', null, catName[p.categorySlug] ?? p.categorySlug), h('td', null, priceText(p)),
        h('td', null, h('button', { type: 'button', class: 'secondary small', onclick: () => toggleStock(p) }, enumName(p.availability))),
        h('td', null, h('span', { class: 'badge ' + p.visibility }, enumName(p.visibility))),
        h('td', null, h('a', { class: 'btn secondary small', href: '#product-' + p.id }, t('edit'))))))));
  };
  const filterSel = select('filter', [['all', t('all')], ...['draft', 'published', 'hidden', 'archived'].map(v => [v, enumName(v)])], 'all');
  filterSel.addEventListener('change', () => { filter = filterSel.value; draw(); });
  draw();
  return shell('#products', h('h1', null, t('productsTitle')),
    h('div', { class: 'inline' }, h('div', null, h('label', { htmlFor: 'filter' }, t('filter')), filterSel), h('div', null, h('a', { class: 'btn', href: '#product-new' }, t('newProduct')))),
    h('div', { class: 'card' }, body));
}

const SIZE_KEYS = ['small', 'medium', 'large'];
const SIZE_LABEL = { small: 'sizeSmall', medium: 'sizeMedium', large: 'sizeLarge' };
const sorted = list => [...list].sort();
function checkGroup(name, legend, items, selected) {
  const boxes = items.map(it => h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: name + '-' + it.slug, value: it.slug, checked: selected.includes(it.slug) }), cname(it) + (it.isActive ? '' : ' ✕')));
  const el = h('fieldset', { class: 'group' }, h('legend', null, legend), items.length ? h('div', { class: 'chips' }, boxes) : h('p', { class: 'hint' }, t('emptyList')), h('p', { class: 'err', id: 'err-' + name, role: 'alert' }));
  return { el, get: () => sorted([...el.querySelectorAll('input:checked')].map(cb => cb.value)) };
}
const modeOptions = () => ['PRICE_SET', 'ASK_FOR_PRICE', 'PRICE_MAY_CHANGE'].map(v => [v, enumName(v)]);
function sizesBlock(current, onChange) {
  const rows = SIZE_KEYS.map(key => {
    const cur = current.find(x => x.size === key);
    const on = h('input', { type: 'checkbox', id: 'size-on-' + key, checked: !!cur });
    const mode = select('size-mode-' + key, modeOptions(), cur?.priceMode ?? 'ASK_FOR_PRICE');
    const price = input('size-price-' + key, 'number', cur?.priceLkr ?? '', { min: 1, step: 1, inputMode: 'numeric', 'aria-label': t(SIZE_LABEL[key]) + ' — ' + fieldName('priceLkr') });
    const av = select('size-av-' + key, ['AVAILABLE', 'OUT_OF_STOCK'].map(v => [v, enumName(v)]), cur?.availability ?? 'AVAILABLE');
    const noteSi = input('size-nsi-' + key, 'text', cur?.noteSi ?? '', { maxLength: 120, placeholder: t('sizeNoteSi'), 'aria-label': t(SIZE_LABEL[key]) + ' — ' + t('sizeNoteSi') });
    const noteEn = input('size-nen-' + key, 'text', cur?.noteEn ?? '', { maxLength: 120, placeholder: t('sizeNoteEn'), 'aria-label': t(SIZE_LABEL[key]) + ' — ' + t('sizeNoteEn') });
    const sync = () => { for (const el of [mode, av, noteSi, noteEn]) el.disabled = !on.checked; price.disabled = !on.checked || mode.value !== 'PRICE_SET'; if (mode.value !== 'PRICE_SET') price.value = ''; };
    on.addEventListener('change', () => { sync(); onChange(); }); mode.addEventListener('change', sync); sync();
    const el = h('div', { class: 'sub' }, h('label', null, on, t(SIZE_LABEL[key])), h('div', { class: 'grid' }, h('div', null, mode), h('div', null, price), h('div', null, av), h('div', null), h('div', null, noteSi), h('div', null, noteEn)));
    return { key, on, el, get: () => ({ size: key, priceMode: mode.value, priceLkr: mode.value === 'PRICE_SET' && price.value !== '' ? Number(price.value) : null, availability: av.value, noteSi: noteSi.value.trim(), noteEn: noteEn.value.trim() }) };
  });
  const el = h('div', { class: 'card' }, h('h2', null, t('sizesTitle')), h('p', { class: 'hint' }, t('sizesHint')), rows.map(r => r.el), h('p', { class: 'err', id: 'err-sizes', role: 'alert' }));
  return { el, enabled: () => rows.filter(r => r.on.checked).map(r => r.key), get: () => rows.filter(r => r.on.checked).map(r => r.get()) };
}

async function productFormView(idStr) {
  const isNew = idStr === 'new';
  const [cats, occ, fts, cols, cur] = await Promise.all([api('GET', 'categories'), api('GET', 'occasions'), api('GET', 'flower-types'), api('GET', 'colors'), isNew ? null : api('GET', 'products/' + idStr)]);
  const p = cur ?? { slug: '', nameSi: '', nameEn: '', descriptionSi: '', descriptionEn: '', categorySlug: cats.items[0]?.slug ?? '', priceMode: 'ASK_FOR_PRICE', priceLkr: null, availability: 'AVAILABLE', builderEligible: false, visibility: 'draft',
    additionalCategorySlugs: [], occasionSlugs: [], flowerTypeSlugs: [], colorSlugs: [], sizes: [], photoSize: null, isFeatured: false };
  const prefix = isNew ? input('codePrefix', 'text', '', { maxLength: 3, autocomplete: 'off', required: true }) : null;
  const slug = input('slug', 'text', p.slug, { autocomplete: 'off', spellcheck: false, required: true });
  const nameEn = input('nameEn', 'text', p.nameEn, { maxLength: 120, required: true });
  const catSel = select('categorySlug', cats.items.map(c => [c.slug, cname(c) + (c.isActive ? '' : ' ✕')]), p.categorySlug);
  const modeSel = select('priceMode', modeOptions(), p.priceMode);
  const price = input('priceLkr', 'number', p.priceLkr ?? '', { min: 1, step: 1, inputMode: 'numeric' });
  const syncPrice = () => { price.disabled = modeSel.value !== 'PRICE_SET'; if (price.disabled) price.value = ''; };
  modeSel.addEventListener('change', syncPrice); syncPrice();
  if (prefix) prefix.addEventListener('input', () => { prefix.value = prefix.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  if (isNew) nameEn.addEventListener('input', () => { if (!slug.dataset.touched) slug.value = slugify(nameEn.value); });
  slug.addEventListener('input', () => { slug.dataset.touched = '1'; });
  const builder = h('input', { id: 'builderEligible', name: 'builderEligible', type: 'checkbox', checked: p.builderEligible });
  const featured = h('input', { id: 'isFeatured', name: 'isFeatured', type: 'checkbox', checked: p.isFeatured });
  const extra = checkGroup('additionalCategorySlugs', t('extraCategories'), cats.items, p.additionalCategorySlugs);
  const occasions = checkGroup('occasionSlugs', t('occasionsLabel'), occ.items, p.occasionSlugs);
  const types = checkGroup('flowerTypeSlugs', t('flowerTypesLabel'), fts.items, p.flowerTypeSlugs);
  const colors = checkGroup('colorSlugs', t('colorsLabel'), cols.items, p.colorSlugs);
  const syncExtra = () => { for (const cb of extra.el.querySelectorAll('input')) { cb.disabled = cb.value === catSel.value; if (cb.disabled) cb.checked = false; } };   // the main category is never also an "extra" one
  catSel.addEventListener('change', syncExtra); syncExtra();
  const photo = select('photoSize', [['', t('photoSizeNone')]], p.photoSize ?? '');
  const singlePrice = h('div', null, h('div', { class: 'grid' }, row('priceMode', null, modeSel, t('priceHint')), row('priceLkr', null, price)));
  const singleOff = h('p', { class: 'hint' }, t('singlePriceOff'));
  const refreshSizes = () => {
    const on = sizes.enabled(), keep = photo.value;
    photo.replaceChildren(h('option', { value: '' }, t('photoSizeNone')), ...on.map(k => h('option', { value: k, selected: k === keep }, t(SIZE_LABEL[k]))));
    singlePrice.hidden = on.length > 0; singleOff.hidden = on.length === 0;
  };
  const sizes = sizesBlock(p.sizes, () => refreshSizes());
  refreshSizes(); photo.value = p.photoSize && sizes.enabled().includes(p.photoSize) ? p.photoSize : '';
  const form = h('form', { class: 'card', novalidate: true },
    formErrorBox(),
    isNew ? row('codePrefix', null, prefix, t('prefixHint') + ' — ' + t('codeAuto')) : h('p', null, t('code') + ': ', h('strong', { class: 'mono' }, cur.code), ' ', h('span', { class: 'hint' }, t('codeAuto'))),
    h('div', { class: 'grid' },
      row('nameSi', null, input('nameSi', 'text', p.nameSi, { maxLength: 120, required: true })), row('nameEn', null, nameEn),
      row('descriptionSi', null, h('textarea', { id: 'descriptionSi', name: 'descriptionSi', maxLength: 1000, value: p.descriptionSi })), row('descriptionEn', null, h('textarea', { id: 'descriptionEn', name: 'descriptionEn', maxLength: 1000, value: p.descriptionEn })),
      row('slug', null, slug, t('slugHint')), row('categorySlug', null, catSel),
      row('availability', null, select('availability', ['AVAILABLE', 'OUT_OF_STOCK'].map(v => [v, enumName(v)]), p.availability)),
      row('visibility', null, select('visibility', ['draft', 'published', 'hidden', 'archived'].map(v => [v, enumName(v)]), p.visibility))),
    extra.el, occasions.el, types.el, colors.el,
    h('div', { class: 'row' }, h('label', null, featured, fieldName('isFeatured')), h('label', null, builder, fieldName('builderEligible')), h('p', { class: 'err', id: 'err-isFeatured', role: 'alert' }), h('p', { class: 'err', id: 'err-builderEligible', role: 'alert' })));
  form.append(sizes.el, h('div', { class: 'card' }, singlePrice, singleOff, row('photoSize', 'photoSizeLabel', photo, t('photoSizeHint'))),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('save')), h('a', { class: 'btn secondary', href: '#products' }, t('cancel'))));
  if (isNew && cats.items.length === 0) form.prepend(h('div', { class: 'banner bad' }, t('emptyCategories'), ' ', h('a', { href: '#categories' }, t('navCategories'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const sz = sizes.get(), hasSizes = sz.length > 0;
    const priceNum = !hasSizes && modeSel.value === 'PRICE_SET' && price.value !== '' ? Number(price.value) : null;
    const next = { slug: slug.value, nameSi: form.nameSi.value, nameEn: form.nameEn.value, descriptionSi: form.descriptionSi.value, descriptionEn: form.descriptionEn.value,
      categorySlug: catSel.value, priceMode: hasSizes ? 'ASK_FOR_PRICE' : modeSel.value, priceLkr: priceNum, availability: form.availability.value, builderEligible: builder.checked, visibility: form.visibility.value,
      additionalCategorySlugs: extra.get(), occasionSlugs: occasions.get(), flowerTypeSlugs: types.get(), colorSlugs: colors.get(), sizes: sz, photoSize: hasSizes && photo.value ? photo.value : null, isFeatured: featured.checked };
    if (next.visibility === 'published' && p.visibility !== 'published' && !confirm(t('confirmPublish'))) return;
    if (next.visibility === 'archived' && p.visibility !== 'archived' && !confirm(t('confirmArchive'))) return;
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      if (isNew) { await api('POST', 'products', { codePrefix: prefix.value, ...next }); }
      else {
        const diff = {}; for (const k of Object.keys(next)) if (JSON.stringify(next[k]) !== JSON.stringify(p[k])) diff[k] = next[k];
        if ('priceMode' in diff || 'priceLkr' in diff) { diff.priceMode = next.priceMode; diff.priceLkr = next.priceLkr; }   // always send the pair together
        if (Object.keys(diff).length === 0) { flash = { kind: 'ok', text: t('noChanges') }; go('#products'); return; }
        await api('PATCH', 'products/' + idStr, diff);
      }
      flash = { kind: 'ok', text: t('saved') }; go('#products');
    });
  });
  const photos = isNew ? h('div', { class: 'card' }, h('h2', null, t('photosTitle')), h('p', null, t('photosSaveFirst'))) : await photosBlock(idStr, render);
  return shell('#products', h('p', null, h('a', { href: '#products' }, t('back'))), h('h1', null, isNew ? t('productNew') : t('productEdit')), form, photos);
}

// ---------- photos (Phase 5) ----------
const MAX_UPLOAD = 6 * 1024 * 1024;
async function uploadApi(method, path, file, alt) {   // raw bytes (not JSON); the server decides the type from the file content
  const q = alt ? '?altSi=' + encodeURIComponent(alt.si) + '&altEn=' + encodeURIComponent(alt.en) : '';
  let res;
  try { res = await fetch('/api/admin/' + path + q, { method, credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file }); }
  catch { throw { status: 0, error: 'network', fields: {}, retryAfter: 0 }; }
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  if (res.ok) return data;
  if (res.status === 401) { dirty = false; session = null; flash = { kind: 'bad', text: t('sessionEnded') }; location.hash = '#login'; }
  throw { status: res.status, error: data?.error ?? 'server_error', fields: data?.fields ?? {}, retryAfter: 0 };
}
function pickAlt(siIn, enIn) { return { si: siIn.value.trim(), en: enIn.value.trim() }; }
function photoFile(fileIn) {
  const f = fileIn.files[0];
  if (!f) throw { error: 'image_required', fields: {} };
  if (f.size > MAX_UPLOAD) throw { error: 'image_too_large', fields: {} };
  return f;
}
const thumb = (url, alt) => h('img', { class: 'thumb', src: url, alt: alt || '', width: 120, height: 120 });

/** Upload wrapper: on a network / server failure the chosen file stays selected and a "Try again" button appears.
 *  `check` (optional) asks "did the first attempt actually go through?" before a retry, so a lost response never duplicates a picture. */
async function retryableRun(box, work, onDone, check) {
  const attempt = async isRetry => {
    const b = box.querySelector('.form-error');
    try { if (isRetry && check && await check()) { onDone(); return; } b.hidden = true; await work(); onDone(); }
    catch (e) {
      b.hidden = false; b.replaceChildren(apiErrorText(e));
      if (e && (e.status === 0 || e.status >= 500)) b.append(' ', t('uploadFailedKeep'), ' ', h('button', { type: 'button', class: 'small secondary', onclick: () => attempt(true) }, t('retryUpload')));
    }
  };
  return attempt(false);
}

async function photosBlock(productId, reload) {
  const { items } = await api('GET', 'products/' + productId + '/images');
  const box = h('div', { class: 'card' }, h('h2', null, t('photosTitle')), h('p', { class: 'muted' }, t('photosHint')), h('p', null, t('photosCount').replace('{n}', String(items.length))), formErrorBox());
  const run = (work, doneKey, check) => retryableRun(box, work, () => { flash = { kind: 'ok', text: t(doneKey) }; reload(); }, check);
  const ids = items.map(i => i.id);
  items.forEach((im, n) => {
    const si = input('altSi-' + im.id, 'text', im.altSi, { maxLength: 200 }), en = input('altEn-' + im.id, 'text', im.altEn, { maxLength: 200 });
    const file = h('input', { id: 'replace-' + im.id, type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    const move = (d) => { const next = [...ids]; [next[n], next[n + d]] = [next[n + d], next[n]]; return run(() => api('PUT', 'products/' + productId + '/images/order', { ids: next }), 'saved'); };
    box.append(h('div', { class: 'photo' }, thumb(im.url, im.altEn), h('div', null,
      im.isPrimary ? h('p', { class: 'badge' }, t('mainPhoto')) : null,
      h('label', { for: 'altSi-' + im.id }, t('altSiLabel')), si, h('label', { for: 'altEn-' + im.id }, t('altEnLabel')), en,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'small secondary', onclick: () => run(() => api('PATCH', 'products/' + productId + '/images/' + im.id, { altSi: si.value.trim(), altEn: en.value.trim() }), 'saved') }, t('saveAlt')),
        n > 0 ? h('button', { type: 'button', class: 'small secondary', onclick: () => move(-1) }, t('moveUp')) : null,
        n < items.length - 1 ? h('button', { type: 'button', class: 'small secondary', onclick: () => move(1) }, t('moveDown')) : null,
        h('button', { type: 'button', class: 'small danger', onclick: () => { if (confirm(t('confirmDeletePhoto'))) run(() => api('DELETE', 'products/' + productId + '/images/' + im.id), 'photoDeleted'); } }, t('deletePhoto'))),
      h('div', { class: 'inline' }, file, h('button', { type: 'button', class: 'small secondary', onclick: () => run(() => uploadApi('POST', 'products/' + productId + '/images/' + im.id + '/replace', photoFile(file)), 'photoDone') }, t('replacePhoto'))))));
  });
  if (items.length < 3) {
    const file = h('input', { id: 'newPhoto', type: 'file', accept: 'image/jpeg,image/png,image/webp' }), si = input('newAltSi', 'text', '', { maxLength: 200 }), en = input('newAltEn', 'text', '', { maxLength: 200 });
    box.append(h('div', { class: 'photo' }, h('div', null, h('h3', null, t('addPhoto')),
      h('label', { for: 'newPhoto' }, t('choosePhoto')), file, h('label', { for: 'newAltSi' }, t('altSiLabel')), si, h('label', { for: 'newAltEn' }, t('altEnLabel')), en, h('p', { class: 'muted' }, t('altHint')),
      h('button', { type: 'button', onclick: () => run(() => { const a = pickAlt(si, en); return uploadApi('POST', 'products/' + productId + '/images', photoFile(file), a); }, 'photoDone', async () => (await api('GET', 'products/' + productId + '/images')).items.length > items.length) }, t('addPhoto')))));
  }
  return box;
}

async function categoryImageBlock(c, current, reload) {
  const file = h('input', { id: 'catfile-' + c.id, type: 'file', accept: 'image/jpeg,image/png,image/webp' }), si = input('catAltSi-' + c.id, 'text', current?.altSi ?? '', { maxLength: 200 }), en = input('catAltEn-' + c.id, 'text', current?.altEn ?? '', { maxLength: 200 });
  const box = h('div', { class: 'card' }, h('h3', null, t('categoryImageTitle')), h('p', { class: 'muted' }, t('categoryImageHint')), formErrorBox());
  const run = work => retryableRun(box, work, () => { flash = { kind: 'ok', text: t('imageSaved') }; reload(); });
  if (current) box.append(thumb('/api/admin/images/' + current.key, current.altEn));
  box.append(h('label', { for: 'catfile-' + c.id }, t('choosePhoto')), file, h('label', { for: 'catAltSi-' + c.id }, t('altSiLabel')), si, h('label', { for: 'catAltEn-' + c.id }, t('altEnLabel')), en,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'small', onclick: () => run(() => uploadApi('PUT', 'categories/' + c.id + '/image', photoFile(file), pickAlt(si, en))) }, t('addPhoto')),
      current ? h('button', { type: 'button', class: 'small danger', onclick: () => { if (confirm(t('confirmDeletePhoto'))) run(() => api('DELETE', 'categories/' + c.id + '/image')); } }, t('removeImage')) : null));
  return box;
}

// ---------- categories ----------
const LISTS = { categories: ['categoriesTitle', 'newCategory', 'emptyCategories'], occasions: ['occasionsTitle', 'newOccasion', 'emptyList'], 'flower-types': ['flowerTypesTitle', 'newFlowerType', 'emptyList'], colors: ['colorsTitle', 'newColor', 'emptyList'] };
async function listView(kind) {
  const [titleKey, newKey, emptyKey] = LISTS[kind];
  const { items } = await api('GET', kind);
  const catImgs = kind === 'categories' ? (await api('GET', 'category-images')).items : [];
  const catBlocks = new Map(); if (kind === 'categories') for (const c of items) catBlocks.set(c.id, await categoryImageBlock(c, catImgs.find(x => x.categorySlug === c.slug)?.image, render));
  const list = items.length === 0 ? h('p', null, t(emptyKey)) : items.map(c => {
    const si = input('nameSi', 'text', c.nameSi, { maxLength: 80 }), en = input('nameEn', 'text', c.nameEn, { maxLength: 80 }), so = input('sortOrder', 'number', c.sortOrder, { min: 0, max: 10000, step: 1 });
    const act = h('input', { id: 'isActive-' + c.id, type: 'checkbox', checked: c.isActive });
    const form = h('form', { class: 'card', novalidate: true }, formErrorBox(), h('p', { class: 'mono' }, c.slug),
      h('div', { class: 'inline' }, row('nameSi', null, si), row('nameEn', null, en), row('sortOrder', null, so), h('div', null, h('label', null, act, t('active')))),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'small' }, t('save'))));
    form.addEventListener('submit', async ev => { ev.preventDefault(); await submit(form, form.querySelector('button'), async () => { await api('PATCH', kind + '/' + c.id, { nameSi: si.value, nameEn: en.value, sortOrder: Number(so.value), isActive: act.checked }); flash = { kind: 'ok', text: t('saved') }; render(); }); });
    return kind === 'categories' ? h('div', null, form, catBlocks.get(c.id)) : form;
  });
  const nSlug = input('slug', 'text', '', { autocomplete: 'off', spellcheck: false }), nSi = input('nameSi', 'text', '', { maxLength: 80 }), nEn = input('nameEn', 'text', '', { maxLength: 80 }), nSo = input('sortOrder', 'number', items.length + 1, { min: 0, max: 10000, step: 1 });
  nEn.addEventListener('input', () => { if (!nSlug.dataset.touched) nSlug.value = slugify(nEn.value); }); nSlug.addEventListener('input', () => { nSlug.dataset.touched = '1'; });
  const add = h('form', { class: 'card', novalidate: true }, h('h2', null, t(newKey)), formErrorBox(),
    h('div', { class: 'inline' }, row('slug', null, nSlug), row('nameSi', null, nSi), row('nameEn', null, nEn), row('sortOrder', null, nSo)),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('add'))));
  add.addEventListener('submit', async ev => { ev.preventDefault(); await submit(add, add.querySelector('button'), async () => { await api('POST', kind, { slug: nSlug.value, nameSi: nSi.value, nameEn: nEn.value, sortOrder: Number(nSo.value) }); flash = { kind: 'ok', text: t('saved') }; render(); }); });
  return shell('#' + kind, h('h1', null, t(titleKey)), list, add);
}

// ---------- settings (+ wrap options) ----------
const SOCIALS = ['instagram', 'tiktok', 'youtube', 'telegram', 'x', 'linkedin', 'pinterest', 'googleBusiness'];
/** A Sinhala + English pair of one text (labels, two inputs, one shared error slot). Empty in both = not set. */
function pairRow(name, value, area = false) {
  const ctl = (id, v) => (area ? h('textarea', { id, name: id, value: v ?? '' }) : input(id, 'text', v ?? ''));
  return h('div', { class: 'row' }, h('label', { htmlFor: name + 'Si' }, fieldName(name)),
    h('div', { class: 'grid' }, h('div', null, h('span', { class: 'hint' }, t('langSiShort')), ctl(name + 'Si', value?.si)), h('div', null, h('span', { class: 'hint' }, t('langEnShort')), ctl(name + 'En', value?.en))),
    h('p', { class: 'err', id: 'err-' + name, role: 'alert' }));
}
const readPair = (form, name) => { const si = form.elements[name + 'Si'].value.trim(), en = form.elements[name + 'En'].value.trim(); return si === '' && en === '' ? null : { si, en }; };
const numField = (form, id) => (form.elements[id].value.trim() === '' ? NaN : Number(form.elements[id].value));

async function settingsView() {
  const [s, w] = await Promise.all([api('GET', 'settings'), api('GET', 'wrap-options')]);
  const form = h('form', { class: 'card', novalidate: true }, h('h2', null, t('contactTitle')), formErrorBox(),
    h('div', { class: 'grid' },
      row('whatsappDigits', null, input('whatsappDigits', 'tel', s.whatsappDigits, { inputMode: 'numeric', autocomplete: 'off' }), t('whatsappHint')),
      row('hotline', null, input('hotline', 'tel', s.hotline ?? '', { inputMode: 'numeric', autocomplete: 'off' }), t('hotlineHint')),
      row('email', null, input('email', 'email', s.email ?? '', { autocomplete: 'off' })),
      row('facebookUrl', null, input('facebookUrl', 'url', s.facebookUrl ?? '', { autocomplete: 'off' }), t('fbHint'))),
    h('h2', null, t('socialTitle')), h('p', { class: 'hint' }, t('socialHint')),
    h('div', { class: 'grid' }, SOCIALS.map(k => row('social.' + k, null, input('social-' + k, 'url', s.social?.[k] ?? '', { autocomplete: 'off' })))),
    h('h2', null, t('businessTitle')), h('p', { class: 'hint' }, t('businessHint')),
    pairRow('address', s.address), pairRow('openingHours', s.openingHours, true), pairRow('deliveryAreas', s.deliveryAreas, true),
    row('mapUrl', null, input('mapUrl', 'url', s.mapUrl ?? '', { autocomplete: 'off' })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('save'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    await submit(form, form.querySelector('button'), async () => {
      const el = form.elements, social = Object.fromEntries(SOCIALS.map(k => [k, el['social-' + k].value.trim()]));
      await api('PUT', 'settings', { whatsappDigits: el.whatsappDigits.value, hotline: el.hotline.value, email: el.email.value, facebookUrl: el.facebookUrl.value, social,
        address: readPair(form, 'address'), openingHours: readPair(form, 'openingHours'), deliveryAreas: readPair(form, 'deliveryAreas'), mapUrl: el.mapUrl.value.trim() });
      flash = { kind: 'ok', text: t('saved') }; render();
    });
  });
  const wraps = w.items.length === 0 ? h('p', null, t('emptyWrap')) : w.items.map(o => {
    const si = input('labelSi', 'text', o.labelSi, { maxLength: 80 }), en = input('labelEn', 'text', o.labelEn, { maxLength: 80 }), pr = input('priceLkr', 'number', o.priceLkr ?? '', { min: 0, step: 1, inputMode: 'numeric' });
    const act = h('input', { id: 'wrap-active-' + o.slug, type: 'checkbox', checked: o.isActive });
    const f = h('form', { class: 'card', novalidate: true }, formErrorBox(), h('p', { class: 'mono' }, o.slug),
      h('div', { class: 'inline' }, row('labelSi', null, si), row('labelEn', null, en), row('priceLkr', null, pr), h('div', null, h('label', null, act, t('active')))),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'small' }, t('save'))));
    f.addEventListener('submit', async ev => { ev.preventDefault(); await submit(f, f.querySelector('button'), async () => { await api('PUT', 'wrap-options/' + o.slug, { labelSi: si.value, labelEn: en.value, priceLkr: pr.value === '' ? null : Number(pr.value), isActive: act.checked }); flash = { kind: 'ok', text: t('saved') }; render(); }); });
    return f;
  });
  return shell('#settings', h('h1', null, t('settingsTitle')), form, h('h2', null, t('wrapTitle')), h('p', { class: 'hint' }, t('wrapHint')), wraps);
}


// ---------- publish (Phase 4d) ----------
async function publishView() {
  const r = await api('GET', 'publish');
  const count = (k, n) => h('tr', null, h('td', null, t(k)), h('td', { class: 'mono' }, String(n)));
  const form = h('form', { class: 'card', novalidate: true }, formErrorBox(), h('p', null, t('publishIntro')),
    h('div', { class: 'scroll' }, h('table', null, h('tbody', null, count('cntPublic', r.counts.willBePublic), count('cntDraft', r.counts.draft), count('cntHidden', r.counts.hidden), count('cntArchived', r.counts.archived), count('cntCategories', r.counts.categories)))),
    h('p', { class: 'hint' }, r.hookConfigured ? t('hookOn') : t('hookOff')),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('publishNow'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!confirm(t('publishConfirm', { n: r.counts.willBePublic }))) return;
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      const out = await api('POST', 'publish', {});
      const hook = out.hook ?? { triggered: false };
      flash = { kind: hook.triggered && !hook.ok ? 'bad' : 'ok', text: t('publishedOk', { n: out.products }) + ' ' + (!hook.triggered ? t('hookNotConfigured') : hook.ok ? t('hookStarted') : t('hookFailed', { s: hook.status ?? '—' })) };
      render();
    });
  });
  const warnings = r.warnings.length === 0 ? h('p', null, t('noWarnings')) : h('ul', null, r.warnings.map(w => h('li', null, t('warn_' + w.code) + ': ', h('strong', null, String(w.count)), ' ', h('span', { class: 'hint mono' }, t('warnExamples') + ' ' + w.examples.join(', ')))));
  return shell('#publish', h('h1', null, t('publishTitle')), form, h('div', { class: 'card' }, h('h2', null, t('warnTitle')), warnings));
}

// ---------- password ----------
function passwordView() {
  const form = h('form', { class: 'card', novalidate: true, 'data-nodirty': '1' }, formErrorBox(), h('p', { class: 'hint' }, t('passwordNote')),
    row('currentPassword', null, input('currentPassword', 'password', '', { autocomplete: 'current-password', required: true })),
    row('newPassword', null, input('newPassword', 'password', '', { autocomplete: 'new-password', required: true, minLength: 12 })),
    row('confirmPassword', 'confirmPassword', input('confirmPassword', 'password', '', { autocomplete: 'new-password', required: true })),
    row('code', null, input('code', 'text', '', { autocomplete: 'one-time-code', inputMode: 'numeric', maxLength: 8, required: true })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('save'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (form.newPassword.value !== form.confirmPassword.value) { clearFormError(form); form.querySelector('#err-confirmPassword').textContent = errText('passwords_differ'); return; }
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      await api('POST', 'password', { currentPassword: form.currentPassword.value, newPassword: form.newPassword.value, code: form.code.value });
      session = null; flash = { kind: 'ok', text: t('passwordChanged') }; go('#login');
    });
  });
  return shell('#password', h('h1', null, t('passwordTitle')), form);
}

// ---------- audit ----------
async function auditView() {
  const { items } = await api('GET', 'audit');
  const ent = x => [x.entity, x.entityId].filter(Boolean).join(' #');
  return shell('#audit', h('h1', null, t('auditTitle')), h('div', { class: 'card scroll' }, items.length === 0 ? h('p', null, t('emptyAudit')) : h('table', null,
    h('thead', null, h('tr', null, ['time', 'actor', 'action', 'entity'].map(k => h('th', null, t(k))))),
    h('tbody', null, items.map(x => h('tr', null, h('td', null, new Date(x.at).toLocaleString(lang === 'si' ? 'si-LK' : 'en-GB')), h('td', null, x.actor), h('td', { class: 'mono' }, x.action), h('td', { class: 'mono' }, ent(x))))))));
}


// ---------- dashboard (T6) ----------
const when = iso => new Date(iso).toLocaleString(lang === 'si' ? 'si-LK' : 'en-GB');
function deviceName(ua) {
  if (!ua) return t('unknownDevice');
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  const o = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return [b, o].filter(Boolean).join(' · ') || ua.slice(0, 40);
}
const statRow = (label, value) => h('tr', null, h('td', null, label), h('td', { class: 'mono' }, String(value)));
async function dashboardView() {
  const d = await api('GET', 'dashboard');
  const yn = v => (v ? t('dashYes') : t('dashNo'));
  const warn = d.publish.warnings.length === 0 ? h('p', null, t('noWarnings')) : h('ul', null, d.publish.warnings.map(w => h('li', null, t('warn_' + w.code) + ': ', h('strong', null, String(w.count)))));
  return shell('#dashboard', h('h1', null, t('dashTitle')),
    h('div', { class: 'card' }, h('h2', null, t('dashProducts')), h('div', { class: 'scroll' }, h('table', null, h('tbody', null,
      statRow(t('dashPublished'), d.products.published), statRow(t('dashDraft'), d.products.draft), statRow(t('dashHidden'), d.products.hidden), statRow(t('dashArchived'), d.products.archived), statRow(t('dashOutOfStock'), d.products.outOfStock))))),
    h('div', { class: 'card' }, h('h2', null, t('dashPublishTitle')),
      h('p', null, t('dashWillBePublic') + ': ', h('strong', null, String(d.publish.willBePublic))),
      h('p', null, t('dashLastPublished') + ': ', h('strong', null, d.publish.lastPublishedAt ? when(d.publish.lastPublishedAt) : t('dashNever'))),
      h('p', { class: d.publish.changedSincePublish ? 'banner' : 'hint' }, d.publish.changedSincePublish ? t('dashChanged') : t('dashUpToDate')),
      h('h3', null, t('dashWarnings')), warn, h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#publish' }, t('navPublish')))),
    h('div', { class: 'card' }, h('h2', null, t('dashSiteTitle')), h('div', { class: 'scroll' }, h('table', null, h('tbody', null,
      statRow(t('dashSocial'), d.site.socialLinks), statRow(t('dashAddress'), yn(d.site.hasAddress)), statRow(t('dashHours'), yn(d.site.hasHours)), statRow(t('dashDelivery'), yn(d.site.hasDeliveryAreas)),
      statRow(t('dashMap'), yn(d.site.hasMap)), statRow(t('dashBanner'), yn(d.site.bannerOn))))),
      h('div', { class: 'actions' }, h('a', { class: 'btn secondary', href: '#settings' }, t('navSettings')), h('a', { class: 'btn secondary', href: '#home' }, t('navHome')))),
    h('div', { class: 'card' }, h('h2', null, t('dashSessions') + ': ' + d.sessions.active), h('a', { class: 'btn secondary small', href: '#sessions' }, t('navSessions'))),
    h('div', { class: 'card scroll' }, h('h2', null, t('dashRecent')), d.recent.length === 0 ? h('p', null, t('emptyAudit')) : h('table', null, h('tbody', null, d.recent.map(x => h('tr', null, h('td', null, when(x.at)), h('td', null, x.actor), h('td', { class: 'mono' }, x.action))))),
      h('a', { class: 'btn secondary small', href: '#audit' }, t('dashSeeAll'))));
}

// ---------- home page texts + builder settings (T6) ----------
async function homeView() {
  const c = await api('GET', 'home-content');
  const form = h('form', { class: 'card', novalidate: true }, formErrorBox(), h('p', { class: 'hint' }, t('homeHint')),
    pairRow('heroEyebrow', c.heroEyebrow), pairRow('heroTitle', c.heroTitle), pairRow('heroHighlight', c.heroHighlight), pairRow('heroText', c.heroText, true),
    pairRow('bannerText', c.bannerText, true), pairRow('featuredHeading', c.featuredHeading),
    row('featuredCount', null, input('featuredCount', 'number', c.featuredCount, { min: 0, step: 1, inputMode: 'numeric' })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('save'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    await submit(form, form.querySelector('button'), async () => {
      await api('PUT', 'home-content', { heroEyebrow: readPair(form, 'heroEyebrow'), heroTitle: readPair(form, 'heroTitle'), heroHighlight: readPair(form, 'heroHighlight'), heroText: readPair(form, 'heroText'),
        bannerText: readPair(form, 'bannerText'), featuredHeading: readPair(form, 'featuredHeading'), featuredCount: numField(form, 'featuredCount') });
      flash = { kind: 'ok', text: t('homeSaved') }; render();
    });
  });
  return shell('#home', h('h1', null, t('homeTitle')), form);
}
async function builderView() {
  const c = await api('GET', 'builder-settings');
  const num = id => row(id, null, input(id, 'number', c[id], { min: 0, step: 1, inputMode: 'numeric' }));
  const card = h('input', { id: 'cardMessageEnabled', name: 'cardMessageEnabled', type: 'checkbox', checked: c.cardMessageEnabled });
  const form = h('form', { class: 'card', novalidate: true }, formErrorBox(), h('p', { class: 'hint' }, t('builderHint')),
    h('div', { class: 'grid' }, num('minItems'), num('maxItems'), num('maxPerItem'), num('noteMaxLength')),
    h('div', { class: 'row' }, h('label', { htmlFor: 'cardMessageEnabled' }, card, fieldName('cardMessageEnabled')), h('p', { class: 'err', id: 'err-cardMessageEnabled', role: 'alert' })), num('cardMessageMaxLength'),
    pairRow('estimateNote', c.estimateNote, true), pairRow('inquiryDisclaimer', c.inquiryDisclaimer, true),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('save'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    await submit(form, form.querySelector('button'), async () => {
      await api('PUT', 'builder-settings', { minItems: numField(form, 'minItems'), maxItems: numField(form, 'maxItems'), maxPerItem: numField(form, 'maxPerItem'), noteMaxLength: numField(form, 'noteMaxLength'),
        cardMessageEnabled: card.checked, cardMessageMaxLength: numField(form, 'cardMessageMaxLength'), estimateNote: readPair(form, 'estimateNote'), inquiryDisclaimer: readPair(form, 'inquiryDisclaimer') });
      flash = { kind: 'ok', text: t('builderSaved') }; render();
    });
  });
  return shell('#builder', h('h1', null, t('builderTitle')), form);
}

// ---------- signed-in devices (T6) ----------
async function sessionsView() {
  const { items } = await api('GET', 'sessions');
  const out = async (x) => {
    if (x.current && !confirm(t('confirmSignOutThis'))) return;
    try { const r = await api('DELETE', 'sessions/' + x.id); if (r.signedOut) { session = null; flash = { kind: 'ok', text: t('sessionRevoked') }; go('#login'); } else { flash = { kind: 'ok', text: t('sessionRevoked') }; render(); } }
    catch (e) { if (e && e.error) { flash = { kind: 'bad', text: apiErrorText(e) }; render(); } }
  };
  const others = items.filter(x => !x.current);
  const outOthers = async () => {
    if (!confirm(t('confirmSignOutOthers'))) return;
    try { const r = await api('POST', 'sessions/revoke-others', {}); flash = { kind: 'ok', text: t('othersRevoked', { n: r.revoked }) }; render(); } catch (e) { if (e && e.error) { flash = { kind: 'bad', text: apiErrorText(e) }; render(); } }
  };
  return shell('#sessions', h('h1', null, t('sessionsTitle')), h('p', { class: 'hint' }, t('sessionsHint')),
    h('div', { class: 'card scroll' }, h('table', null, h('thead', null, h('tr', null, ['deviceCol', 'created', 'lastSeen', ''].map(k => h('th', null, k ? t(k) : '')))),
      h('tbody', null, items.map(x => h('tr', null, h('td', null, deviceName(x.userAgent), x.current ? h('span', { class: 'badge published' }, t('thisDevice')) : null), h('td', null, when(x.createdAt)), h('td', null, when(x.lastSeenAt)),
        h('td', null, h('button', { type: 'button', class: 'secondary small', onclick: () => out(x) }, t('signOutDevice')))))))),
    others.length === 0 ? h('p', { class: 'hint' }, t('noOtherSessions')) : h('div', { class: 'actions' }, h('button', { type: 'button', onclick: outOthers }, t('signOutOthers'))));
}

// ---------- export (T6): password + authenticator code again; download via fetch -> blob (works under the strict CSP) ----------
async function downloadExport(body) {
  let res;
  try { res = await fetch('/api/admin/export', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw { status: 0, error: 'network', fields: {}, retryAfter: 0 }; }
  if (!res.ok) { let data = null; try { data = await res.json(); } catch { /* empty */ } throw { status: res.status, error: data?.error ?? 'server_error', fields: data?.fields ?? {}, detail: '', retryAfter: Number(res.headers.get('Retry-After')) || 0 }; }
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'export.' + body.format;
  const url = URL.createObjectURL(await res.blob());
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function exportView() {
  const form = h('form', { class: 'card', novalidate: true, 'data-nodirty': '1' }, formErrorBox(), h('p', { class: 'hint' }, t('exportHint')),
    row('format', 'exportFormat', select('format', [['csv', t('exportCsv')], ['json', t('exportJson')]], 'csv')),
    row('currentPassword', null, input('currentPassword', 'password', '', { autocomplete: 'current-password', required: true })),
    row('code', null, input('code', 'text', '', { autocomplete: 'one-time-code', inputMode: 'numeric', maxLength: 8, required: true })),
    h('div', { class: 'actions' }, h('button', { type: 'submit' }, t('exportDownload'))));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    await submit(form, form.querySelector('button[type=submit]'), async () => {
      await downloadExport({ format: form.format.value, currentPassword: form.currentPassword.value, code: form.code.value });
      form.currentPassword.value = ''; form.code.value = '';
      const f = form.querySelector('.form-error'); f.hidden = false; f.classList.remove('bad'); f.classList.add('ok'); f.textContent = t('exportDone');
    });
  });
  return shell('#export', h('h1', null, t('exportTitle')), form);
}

// ---------- routing ----------
let renderToken = 0;
async function render() {
  const token = ++renderToken;
  const hash = location.hash || '#dashboard';
  if (!session && (hash === '#setup' || hash === '#recover')) return mount(hash === '#setup' ? setupView() : recoverView(), true);
  if (!session && hash !== '#login') {
    try { const s = await api('GET', 'session'); session = { email: s.email }; } catch (e) { if (token !== renderToken) return; if (location.hash !== '#login') { location.hash = '#login'; return; } }
  }
  if (token !== renderToken) return;
  if (!session) { let needs = false; try { needs = (await api('GET', 'setup-status')).needsSetup === true; } catch { /* not critical */ } if (token !== renderToken) return; return mount(loginView(needs)); }
  if (hash === '#login') { location.hash = '#dashboard'; return; }
  mount([h('main', null, h('p', null, t('loading')))], true);
  try {
    let nodes;
    const m = /^#product-(new|[1-9][0-9]{0,15})$/.exec(hash);
    if (m) nodes = await productFormView(m[1]);
    else if (hash === '#categories') nodes = await listView('categories');
    else if (hash === '#occasions') nodes = await listView('occasions');
    else if (hash === '#flower-types') nodes = await listView('flower-types');
    else if (hash === '#colors') nodes = await listView('colors');
    else if (hash === '#settings') nodes = await settingsView();
    else if (hash === '#dashboard') nodes = await dashboardView();
    else if (hash === '#home') nodes = await homeView();
    else if (hash === '#builder') nodes = await builderView();
    else if (hash === '#sessions') nodes = await sessionsView();
    else if (hash === '#export') nodes = exportView();
    else if (hash === '#products') nodes = await productsView();
    else if (hash === '#publish') nodes = await publishView();
    else if (hash === '#password') nodes = passwordView();
    else if (hash === '#audit') nodes = await auditView();
    else nodes = await dashboardView();
    if (token === renderToken) mount(nodes);
  } catch (e) {
    if (token !== renderToken || !e || e.error === 'not_signed_in') return;
    mount(shell(hash, h('div', { class: 'banner bad', role: 'alert' }, apiErrorText(e || {}))));
  }
}
// unsaved-change protection: leaving a page (menu, back button, language switch, closing the tab) asks first
let lastHash = location.hash, suppressHash = false;
window.addEventListener('hashchange', () => {
  if (suppressHash) { suppressHash = false; return; }
  if (dirty && !confirm(t('unsavedWarn'))) { suppressHash = true; location.hash = lastHash; return; }
  dirty = false; lastHash = location.hash; render();
});
const markDirty = ev => { const el = ev.target; if (el && el.closest && el.closest('form') && !el.closest('[data-nodirty]')) dirty = true; };
root.addEventListener('input', markDirty); root.addEventListener('change', markDirty);
window.addEventListener('beforeunload', ev => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });
render();
