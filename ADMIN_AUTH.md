# Admin authentication core (Phase 4a)

Hosting-neutral building blocks + database tables. NOT yet wired to any page or API (that is Phase 4b/4c).

| Piece | File | Notes |
|---|---|---|
| Tables | `db/migrations/0003_admin_auth.sql` | exactly one owner; bootstrap closes permanently after first owner; sessions/recovery codes/attempts store hashes only |
| Password | `lib/auth/password.ts` | Node scrypt N=32768, per-password salt, tampered/weak hash params refused, min 12 chars policy |
| MFA | `lib/auth/totp.ts` | RFC 6238 TOTP (checked against the RFC test vectors), +/-1 step window, replay protection via stored last step |
| Secrets at rest | `lib/auth/secretbox.ts` | AES-256-GCM for the TOTP secret; key from env `ADMIN_SECRET_KEY` (32 bytes base64), never in DB |
| Tokens / recovery | `lib/auth/tokens.ts` | 256-bit session token (only SHA-256 stored), 10 recovery codes (hashed), bootstrap token check |
| Sessions | `lib/auth/session-policy.ts` | 30 min idle, 12 h absolute, revocable |
| Cookies/CSRF | `lib/auth/http.ts` | `__Host-` + HttpOnly + Secure + SameSite=Strict; Origin check on state-changing requests |
| Rate limit | `lib/auth/rate-limit.ts` | 4 free failures, then 30 s doubling up to 15 min |

## Environment variables needed later (never commit)
`DATABASE_URL`, `ADMIN_SECRET_KEY` (base64, 32 bytes), `BOOTSTRAP_TOKEN` (random, >= 32 chars, remove after first login), `SITE_ORIGIN`.

## Important
- Uses standard primitives, but custom auth must get an independent security review before launch (Blueprint V3 Gate 2/4).
- Not yet built: login/logout/bootstrap API, MFA enrolment UI, product CRUD API, admin pages, image upload.
