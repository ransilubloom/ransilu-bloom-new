// Owner-run recovery tool (Blueprint S2): used when the authenticator phone AND every recovery code are lost.
// Not reachable from the web: it needs direct database access (DATABASE_URL) and the ADMIN_SECRET_KEY, see scripts/reset-mfa.mjs.
import type { Repo } from './repo.ts';
import { encryptSecret } from '../lib/auth/secretbox.ts';
import { base32Encode, generateTotpSecret, otpauthUri } from '../lib/auth/totp.ts';
import { generateRecoveryCodes, hashRecoveryCode } from '../lib/auth/tokens.ts';
import { BRAND } from '../lib/brand.ts';

export type ResetResult = { email: string; secret: string; otpauthUri: string; recoveryCodes: string[] };

/** Sets a NEW authenticator secret and 10 NEW recovery codes, voids the old codes, signs out every session. The password is unchanged.
 *  MFA stays "not enabled" until the owner signs in with a first valid 6-digit code from the new secret. Secrets are returned once, never logged. */
export async function resetOwnerMfa(repo: Repo, secretKey: Buffer, now: Date): Promise<ResetResult> {
  const owner = await repo.getOwner();
  if (!owner) throw new Error('No owner account exists yet: use the first-time setup page instead.');
  const secret = generateTotpSecret(), codes = generateRecoveryCodes(10);
  await repo.resetMfa(owner.id, encryptSecret(secret, secretKey), await Promise.all(codes.map(hashRecoveryCode)));
  await repo.revokeAllSessions(owner.id, now);
  await repo.audit({ actor: 'cli', action: 'auth.mfa_reset_cli' });
  return { email: owner.email, secret: base32Encode(secret), otpauthUri: otpauthUri(secret, owner.email, BRAND.adminName), recoveryCodes: codes };
}
