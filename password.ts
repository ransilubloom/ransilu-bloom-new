import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const N = 32768, R = 8, P = 3, KEYLEN = 32, MAXMEM = 128 * 1024 * 1024;

// NOTE: standard Node scrypt, OWASP-equivalent parameters (N=32768, r=8, p=3; old p=1 hashes still verify; automatic upgrade at login via needsRehash is NOT wired yet, see HANDOFF task T2). Must still get an independent security review before launch (Blueprint V3 §13).
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(pw.normalize('NFKC'), salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${h.toString('base64')}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const m = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return false;
  const [n, r, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (n > 2 ** 20 || r > 16 || p > 4 || n < 2 ** 14) return false;  // refuse absurd / weak parameters from a tampered row
  const salt = Buffer.from(m[4], 'base64'), want = Buffer.from(m[5], 'base64');
  const got = await scrypt(pw.normalize('NFKC'), salt, want.length, { N: n, r, p, maxmem: MAXMEM });
  return got.length === want.length && timingSafeEqual(got, want);
}

export const needsRehash = (stored: string) => !stored.startsWith(`scrypt$${N}$${R}$${P}$`);

const COMMON = ['password', 'password1', 'qwertyuiop', '1234567890', '123456789012', 'iloveyou123', 'letmein12345', 'welcome12345', 'dreamora', 'dreamora123', 'admin1234567'];

/** Returns a list of problems (empty = acceptable). */
export function validatePassword(pw: string, email = ''): string[] {
  const out: string[] = [];
  if (pw.length < 12) out.push('too_short');
  if (pw.length > 128) out.push('too_long');
  if (/^(.)\1+$/.test(pw)) out.push('single_character');
  const low = pw.toLowerCase();
  if (COMMON.some(c => low.includes(c))) out.push('too_common');
  const local = email.split('@')[0].toLowerCase();
  if (local.length >= 4 && low.includes(local)) out.push('contains_email');
  if (new Set(pw).size < 5) out.push('too_few_distinct_characters');
  return out;
}
