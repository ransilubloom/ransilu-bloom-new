// Share links for a product page (Owner decision P5): WhatsApp, Facebook, Telegram, X (+ "copy link" in the component).
// A share link needs the page's FULL address, so these are built only when the final domain is known (RBN_SITE_URL); nothing is guessed.
// Plain links to the networks' own share pages: no network script, no tracking (P11). Pure, tested in tests/public-pages.test.mjs.
export type ShareId = 'whatsapp' | 'facebook' | 'telegram' | 'x';
export type ShareLink = { id: ShareId; name: string; href: string };

const enc = encodeURIComponent;

/** `url` must be an absolute https address; anything else gives no links. `text` is the product name. */
export function shareLinks(url: string, text: string): ShareLink[] {
  if (!/^https:\/\/[^\s"'<>]+$/.test(url)) return [];
  const t = text.trim().slice(0, 120);
  return [
    { id: 'whatsapp', name: 'WhatsApp', href: `https://wa.me/?text=${enc(t ? `${t} ${url}` : url)}` },
    { id: 'facebook', name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { id: 'telegram', name: 'Telegram', href: `https://t.me/share/url?url=${enc(url)}${t ? `&text=${enc(t)}` : ''}` },
    { id: 'x', name: 'X', href: `https://x.com/intent/post?url=${enc(url)}${t ? `&text=${enc(t)}` : ''}` },
  ];
}
