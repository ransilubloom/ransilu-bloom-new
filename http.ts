// Cookie + CSRF helpers (framework-neutral).
export const SESSION_COOKIE = (production: boolean) => (production ? '__Host-rbn_session' : 'rbn_session');

export function sessionCookie(token: string, production: boolean, maxAgeSeconds = 12 * 3600): string {
  return `${SESSION_COOKIE(production)}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}` + (production ? '; Secure' : '');
}
export const clearSessionCookie = (production: boolean) =>
  `${SESSION_COOKIE(production)}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` + (production ? '; Secure' : '');

export function readCookie(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null;
  }
  return null;
}

/** State-changing requests must carry an Origin header equal to our own origin (missing Origin => reject). */
export const isAllowedOrigin = (origin: string | null | undefined, allowed: string) => !!origin && origin === allowed;
