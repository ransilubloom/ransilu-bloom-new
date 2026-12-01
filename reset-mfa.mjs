// npm run admin:reset-mfa -- --yes     (needs: npm install, DATABASE_URL, ADMIN_SECRET_KEY = the SAME key the admin server uses)
// Use ONLY when the authenticator app AND all recovery codes are lost. Prints a new authenticator key + 10 new recovery codes ONCE.
// Afterwards: sign in at /admin/ with your password and a 6-digit code from the NEW key. Old codes no longer work; all sessions are signed out.
import { PgRepo } from '../server/pg-repo.ts';
import { resetOwnerMfa } from '../server/reset-mfa.ts';
import { parseKey } from '../lib/auth/secretbox.ts';

if (!process.argv.includes('--yes')) {
  console.error('This replaces the owner\'s authenticator secret and recovery codes.\nRun again with --yes to continue:  npm run admin:reset-mfa -- --yes');
  process.exit(1);
}
const url = process.env.DATABASE_URL; if (!url) { console.error('Missing DATABASE_URL'); process.exit(1); }
let secretKey; try { secretKey = parseKey(process.env.ADMIN_SECRET_KEY); } catch { console.error('ADMIN_SECRET_KEY missing or not 32 bytes of base64'); process.exit(1); }
let pg; try { pg = (await import('pg')).default ?? (await import('pg')); } catch { console.error('The "pg" package is missing. Run: npm install'); process.exit(1); }
const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  const r = await resetOwnerMfa(new PgRepo({ query: (s, p) => pool.query(s, p) }), secretKey, new Date());
  console.log(`\nOwner: ${r.email}\n\nNEW authenticator key (type it into your authenticator app):\n  ${r.secret}\n\nNEW recovery codes (print them, keep them in two places; shown only now):`);
  r.recoveryCodes.forEach(c => console.log('  ' + c));
  console.log('\nNext: sign in at /admin/ with your password and a 6-digit code from the new key.');
} catch (e) { console.error('Failed: ' + (e instanceof Error ? e.message : 'unknown error')); process.exitCode = 1; }
finally { await pool.end(); }
