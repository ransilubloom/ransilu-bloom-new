import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/** AES-256-GCM for the TOTP secret. Key: 32 random bytes, base64 in env (e.g. ADMIN_SECRET_KEY); never stored in the database. */
export function parseKey(b64: string | undefined): Buffer {
  const k = Buffer.from(b64 ?? '', 'base64');
  if (k.length !== 32) throw new Error('secret key must be 32 bytes (base64)');
  return k;
}
export function encryptSecret(plain: Buffer | string, key: Buffer): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return 'v1.' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}
export function decryptSecret(boxed: string, key: Buffer): Buffer {
  if (!boxed.startsWith('v1.')) throw new Error('unknown format');
  const raw = Buffer.from(boxed.slice(3), 'base64');
  const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]); // throws if tampered / wrong key
}
