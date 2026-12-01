\set ON_ERROR_STOP on
\o /dev/null
CREATE FUNCTION pg_temp.expect_fail(stmt TEXT, label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN RETURN; END;
  RAISE EXCEPTION 'EXPECTED FAILURE DID NOT HAPPEN: %', label;
END $$;

-- bootstrap not yet completed
DO $$ BEGIN ASSERT (SELECT completed_at FROM admin_bootstrap) IS NULL, 'bootstrap open at start'; END $$;

-- bad owner rows are rejected
SELECT pg_temp.expect_fail($$INSERT INTO admin_users (email,password_hash) VALUES ('Owner@Example.com','scrypt$32768$8$1$c2FsdA==$aGFzaA==')$$, 'uppercase email');
SELECT pg_temp.expect_fail($$INSERT INTO admin_users (email,password_hash) VALUES ('owner@example.com','plaintext-password')$$, 'plaintext password');
SELECT pg_temp.expect_fail($$INSERT INTO admin_users (email,password_hash,totp_enabled) VALUES ('owner@example.com','scrypt$32768$8$1$c2FsdA==$aGFzaA==',TRUE)$$, 'totp enabled without secret');
SELECT pg_temp.expect_fail($$INSERT INTO admin_users (email,password_hash,totp_secret_enc) VALUES ('owner@example.com','scrypt$32768$8$1$c2FsdA==$aGFzaA==','JBSWY3DPEHPK3PXP')$$, 'plaintext totp secret');

-- first owner works and closes bootstrap
INSERT INTO admin_users (email,password_hash) VALUES ('owner@example.com','scrypt$32768$8$1$c2FsdA==$aGFzaA==');
DO $$ BEGIN ASSERT (SELECT completed_at FROM admin_bootstrap) IS NOT NULL, 'bootstrap closed'; END $$;

-- second admin impossible; owner cannot be deleted; bootstrap cannot be reopened
SELECT pg_temp.expect_fail($$INSERT INTO admin_users (email,password_hash) VALUES ('other@example.com','scrypt$32768$8$1$c2FsdA==$aGFzaA==')$$, 'second admin');
SELECT pg_temp.expect_fail($$DELETE FROM admin_users$$, 'delete owner');
SELECT pg_temp.expect_fail($$UPDATE admin_users SET is_owner = FALSE$$, 'is_owner false');

-- sessions: only 64-hex hashes, raw tokens rejected; cascade not needed (owner undeletable)
INSERT INTO admin_sessions (user_id, token_hash, expires_at) SELECT id, repeat('a',64), now() + interval '12 hours' FROM admin_users;
SELECT pg_temp.expect_fail($$INSERT INTO admin_sessions (user_id, token_hash, expires_at) SELECT id, 'raw-session-token-abc', now() + interval '1 hour' FROM admin_users$$, 'raw token stored');
SELECT pg_temp.expect_fail($$INSERT INTO admin_sessions (user_id, token_hash, expires_at) SELECT id, repeat('a',64), now() + interval '1 hour' FROM admin_users$$, 'duplicate token hash');
SELECT pg_temp.expect_fail($$INSERT INTO admin_sessions (user_id, token_hash, expires_at) SELECT id, repeat('b',64), now() - interval '1 hour' FROM admin_users$$, 'expiry before creation');
SELECT pg_temp.expect_fail($$INSERT INTO admin_sessions (user_id, token_hash, expires_at, user_agent) SELECT id, repeat('c',64), now() + interval '1 hour', repeat('x',500) FROM admin_users$$, 'huge user agent');

-- recovery codes must be hashed
SELECT pg_temp.expect_fail($$INSERT INTO admin_recovery_codes (user_id, code_hash) SELECT id, 'ABCDE-FGHJK' FROM admin_users$$, 'plain recovery code');
INSERT INTO admin_recovery_codes (user_id, code_hash) SELECT id, 'scrypt$32768$8$1$c2FsdA==$aGFzaA==' FROM admin_users;

-- login attempts keep hashes only; purge removes old rows
SELECT pg_temp.expect_fail($$INSERT INTO login_attempts (key_hash, succeeded) VALUES ('203.0.113.7|owner@example.com', FALSE)$$, 'raw ip/email stored');
INSERT INTO login_attempts (key_hash, succeeded, occurred_at) VALUES (repeat('d',64), FALSE, now() - interval '3 days'), (repeat('d',64), FALSE, now());
DO $$ BEGIN
  PERFORM purge_old_auth_rows();
  ASSERT (SELECT count(*) FROM login_attempts) = 1, 'old attempts purged';
END $$;

-- public reader role (if present) cannot see any auth table
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='rbn_public_reader') THEN
    SET LOCAL ROLE rbn_public_reader;
    BEGIN PERFORM 1 FROM admin_users; RAISE EXCEPTION 'reader saw admin_users'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN PERFORM 1 FROM admin_sessions; RAISE EXCEPTION 'reader saw sessions'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN PERFORM 1 FROM admin_recovery_codes; RAISE EXCEPTION 'reader saw recovery codes'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    RESET ROLE;
  END IF;
END $$;
\o
\echo AUTH SCHEMA TESTS PASSED
