// Pure text helpers for search (P9) and WhatsApp messages (P8). No imports, so they run in the browser, the build and the tests.

// Characters that are invisible or only steer layout: soft hyphen, zero-width non-joiner / joiner, LRM / RLM, word joiner and friends, BOM, bidi controls.
// Sinhala is often typed or pasted WITH or WITHOUT zero-width joiners (e.g. ශ්‍රී / ශ්රී), so search ignores them on both sides.
const INVISIBLE = /[\u00AD\u200C-\u200F\u2060-\u2064\uFEFF\u202A-\u202E\u2066-\u2069]/g;
const SINHALA_DIGIT = /[\u0DE6-\u0DEF]/g;   // Sinhala Lith digits -> 0-9

/** The one normal form used for search text AND for what the visitor types:
 *  Unicode NFKC (equal-looking Sinhala vowel signs and full-width Latin become one form), Sinhala digits to 0-9, invisible joiners removed,
 *  zero-width space = a word break, lower case, every run of white space = one space, trimmed. Applying it twice gives the same result. */
export function normalizeText(s: string): string {
  return s.normalize('NFKC').replace(SINHALA_DIGIT, c => String(c.charCodeAt(0) - 0x0DE6)).replace(/\u200B/g, ' ').replace(INVISIBLE, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Characters (code points, not UTF-16 units): an emoji or a Sinhala letter counts once. */
export const charCount = (s: string) => Array.from(s).length;

/** The first `max` characters, never cutting an emoji in half, never ending on a dangling joiner or space. */
export function cutChars(s: string, max: number): string {
  const a = Array.from(s);
  return a.length <= max ? s : a.slice(0, Math.max(0, max)).join('').replace(/[\s\u200C\u200D]+$/, '');
}

/** Text that is safe to put into a WhatsApp link: NFC, no lone surrogates (encodeURIComponent would throw on them), no control or bidi-override characters,
 *  line breaks kept as "\n". Zero-width joiners stay (Sinhala needs them). */
export function cleanMessageText(s: string): string {
  const noLone = Array.from(s.normalize('NFC')).filter(ch => !(ch.length === 1 && ch >= '\uD800' && ch <= '\uDFFF')).join('');
  // eslint-disable-next-line no-control-regex
  return noLone.replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim();
}
/** Same, on one line (names, labels). */
export const cleanOneLine = (s: string) => cleanMessageText(s).replace(/\s*\n\s*/g, ' ');
