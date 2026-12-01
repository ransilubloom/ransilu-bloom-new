// The owner's social links in a fixed order (Owner decision P5). Empty = hidden (never a dead icon). Names are brand names, not translated.
import type { SiteSettings } from './types';

export type SocialLink = { id: string; name: string; href: string };

const ORDER: { id: string; name: string; get: (s: SiteSettings) => string | null }[] = [
  { id: 'facebook', name: 'Facebook', get: s => s.facebookUrl },
  { id: 'instagram', name: 'Instagram', get: s => s.social.instagram },
  { id: 'tiktok', name: 'TikTok', get: s => s.social.tiktok },
  { id: 'youtube', name: 'YouTube', get: s => s.social.youtube },
  { id: 'telegram', name: 'Telegram', get: s => s.social.telegram },
  { id: 'x', name: 'X', get: s => s.social.x },
  { id: 'linkedin', name: 'LinkedIn', get: s => s.social.linkedin },
  { id: 'pinterest', name: 'Pinterest', get: s => s.social.pinterest },
  { id: 'googleBusiness', name: 'Google Business Profile', get: s => s.social.googleBusiness },
];

/** Only https links that the owner filled in (the snapshot parser already refuses anything else; this checks again before a link is written into a page). */
export function socialLinks(s: SiteSettings): SocialLink[] {
  return ORDER.flatMap(o => { const href = o.get(s); return href && /^https:\/\//.test(href) ? [{ id: o.id, name: o.name, href }] : []; });
}
