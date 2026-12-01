export const IDLE_MS = 30 * 60 * 1000;        // log out after 30 min of inactivity
export const ABSOLUTE_MS = 12 * 60 * 60 * 1000; // and always after 12 h

export type SessionRow = { createdAt: Date; lastSeenAt: Date; expiresAt: Date; revokedAt: Date | null };
export type SessionState = 'valid' | 'revoked' | 'idle_timeout' | 'expired';

export function evaluateSession(s: SessionRow, now: Date): SessionState {
  if (s.revokedAt) return 'revoked';
  if (now >= s.expiresAt) return 'expired';
  if (now.getTime() - s.lastSeenAt.getTime() >= IDLE_MS) return 'idle_timeout';
  return 'valid';
}
export const newSessionTimes = (now: Date) => ({ createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + ABSOLUTE_MS) });
