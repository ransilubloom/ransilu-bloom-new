// Shared limits and tiny checkers for the owner-editable site content (T5). Used by BOTH the strict snapshot parser (lib/catalog.ts)
// and the admin API validators (server/validate.ts), and mirrored by CHECK constraints in db/migrations/0008. No imports: pure.
import type { Bi } from './types';

export const LIMITS = {
  url: 500,
  address: 300, openingHours: 300, deliveryAreas: 500,
  heroEyebrow: 60, heroTitle: 80, heroHighlight: 40, heroText: 300, banner: 200, featuredHeading: 80,
  disclaimer: 400,
  featuredCount: { min: 0, max: 12, def: 8 },
  minItems: { min: 1, max: 50, def: 1 }, maxItems: { min: 1, max: 100, def: 50 }, maxPerItem: { min: 1, max: 50, def: 20 },
  noteMax: { min: 0, max: 500, def: 300 }, cardMax: { min: 1, max: 300, def: 150 },
} as const;

export const SOCIAL_KEYS = ['instagram', 'tiktok', 'youtube', 'telegram', 'x', 'linkedin', 'pinterest', 'googleBusiness'] as const;   // Facebook keeps its own field (facebookUrl, owner decision P6 = A)
export type SocialKey = (typeof SOCIAL_KEYS)[number];

/** Letters, digits and ordinary punctuation; line breaks allowed; no other control characters. */
// eslint-disable-next-line no-control-regex
export const hasControlChars = (s: string) => /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s);
export const isHttpsUrl = (s: unknown): s is string => typeof s === 'string' && s.length <= LIMITS.url && /^https:\/\/[^\s"'<>]+$/.test(s) && (() => { try { return new URL(s).protocol === 'https:'; } catch { return false; } })();
/** Both languages filled (non-blank, within `max`) or neither. */
export const biOk = (b: Bi, max: number) => b.si.trim().length > 0 && b.en.trim().length > 0 && b.si.length <= max && b.en.length <= max && !hasControlChars(b.si) && !hasControlChars(b.en);
