import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { hashPassword, verifyPassword } from './password.ts';

export const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex');

/** Cookie value is random (256 bit); only its SHA-256 goes into the database. */
export function newSessionToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: sha256Hex(token) };
}

const RC_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1
export function generateRecoveryCodes(n = 10): string[] {
  return Array.from({ length: n }, () => {
    const c = Array.from({ length: 10 }, () => RC_ALPHABET[randomInt(RC_ALPHABET.length)]).join('');
    return `${c.slice(0, 5)}-${c.slice(5)}`;
  });
}
export const normalizeRecoveryCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashRecoveryCode = (code: string) => hashPassword('rc:' + normalizeRecoveryCode(code));
export const verifyRecoveryCode = (code: string, stored: string) => verifyPassword('rc:' + normalizeRecoveryCode(code), stored);

/** One-time first-owner setup: compares against BOOTSTRAP_TOKEN from the environment (min 32 chars). */
export function verifyBootstrapToken(provided: string, expected: string | undefined): boolean {
  if (!expected || expected.length < 32 || !provided) return false;
  const a = createHash('sha256').update(provided).digest(), b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Rate-limit key: hash only, never raw IP/email. */
export const attemptKey = (ip: string, email: string) => sha256Hex(`${ip}|${email.trim().toLowerCase()}`);
