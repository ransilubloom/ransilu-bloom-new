import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = '';
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, '').toUpperCase();
  let bits = 0, value = 0; const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error('invalid base32');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const generateTotpSecret = () => randomBytes(20);

export function hotp(secret: Buffer, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', secret).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}
export const totpStep = (unixSeconds: number, period = 30) => Math.floor(unixSeconds / period);
export const totpAt = (secret: Buffer, unixSeconds: number, digits = 6) => hotp(secret, totpStep(unixSeconds), digits);

/** Accepts the current step +/- `window`; a step at or below `lastUsedStep` is rejected (replay protection). Caller stores the returned step. */
export function verifyTotp(secret: Buffer, code: string, nowSeconds: number, opts: { window?: number; lastUsedStep?: number | null } = {}): { ok: boolean; step?: number } {
  if (!/^\d{6}$/.test(code)) return { ok: false };
  const win = opts.window ?? 1, cur = totpStep(nowSeconds);
  let hit: number | undefined;
  for (let s = cur - win; s <= cur + win; s++) {
    const want = Buffer.from(hotp(secret, s)), got = Buffer.from(code);
    if (timingSafeEqual(want, got) && hit === undefined) hit = s;   // keep scanning: constant work regardless of match position
  }
  if (hit === undefined) return { ok: false };
  if (opts.lastUsedStep != null && hit <= opts.lastUsedStep) return { ok: false };
  return { ok: true, step: hit };
}

export const otpauthUri = (secret: Buffer, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${base32Encode(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
