// The ONE place that holds the business name, slogan and brand colours. Everything else (page titles, header, footer, WhatsApp text, admin, share image) reads from here.
// Changing the name later = change this file (and the logo files in public/brand/); tests/brand.test.mjs fails if an old name is still found anywhere in the code.
// Status (owner, 2026-11-29): name chosen, trademark / domain / Facebook name NOT yet checked.
export const BRAND = {
  name: { si: 'ඩ්‍රීමෝරා', en: 'DREAMORA' },
  /** Part of the logo artwork (English only, as designed). Shown only inside the logo, never as separate translated text. */
  slogan: 'Blooms of Happiness',
  /** Admin / authenticator-app label */
  adminName: 'DREAMORA Admin',
} as const;

/** Brand colours (owner's palette). The website CSS uses the same values; tests/brand.test.mjs checks they match. */
export const BRAND_COLORS = { emerald: '#064E3B', gold: '#C8A96A', pink: '#D98FA3', ivory: '#F8F5EE', black: '#111111', white: '#FFFFFF' } as const;
