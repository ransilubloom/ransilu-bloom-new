-- R1 admin authentication structures (single owner). Blueprint V3 §12-13. Never edit after applying; add 0004...
-- Secrets: password = scrypt hash; TOTP secret = AES-GCM ciphertext (key lives in env, not DB); session tokens + recovery codes = hashes only.
BEGIN;

CREATE TABLE admin_bootstrap (
  id            SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  completed_at  TIMESTAMPTZ
);
INSERT INTO admin_bootstrap (id) VALUES (1);

CREATE TABLE admin_users (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  is_owner         BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_owner),
  email            TEXT NOT NULL CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  password_hash    TEXT NOT NULL CHECK (password_hash ~ '^scrypt\$[0-9]+\$[0-9]+\$[0-9]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$'),
  totp_secret_enc  TEXT CHECK (totp_secret_enc IS NULL OR totp_secret_enc LIKE 'v1.%'),  -- ciphertext only
  totp_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  totp_last_step   BIGINT,                                                               -- replay protection
  password_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT totp_needs_secret CHECK (NOT totp_enabled OR totp_secret_enc IS NOT NULL)
);
-- Exactly one admin account can ever exist in R1.
CREATE UNIQUE INDEX admin_users_single_owner ON admin_users (is_owner);

CREATE FUNCTION admin_users_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF (SELECT completed_at FROM admin_bootstrap WHERE id = 1) IS NOT NULL THEN
      RAISE EXCEPTION 'bootstrap already completed' USING ERRCODE = '23000';   -- cannot re-bootstrap even if the row were removed
    END IF;
    UPDATE admin_bootstrap SET completed_at = now() WHERE id = 1;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'owner account cannot be deleted (use a reviewed recovery migration)' USING ERRCODE = '23000';
  ELSE
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
END $$;
CREATE TRIGGER admin_users_g_ins BEFORE INSERT ON admin_users FOR EACH ROW EXECUTE FUNCTION admin_users_guard();
CREATE TRIGGER admin_users_g_upd BEFORE UPDATE ON admin_users FOR EACH ROW EXECUTE FUNCTION admin_users_guard();
CREATE TRIGGER admin_users_g_del BEFORE DELETE ON admin_users FOR EACH ROW EXECUTE FUNCTION admin_users_guard();

CREATE TABLE admin_sessions (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),   -- SHA-256 of the cookie token; raw token is never stored
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,                                          -- absolute lifetime
  revoked_at   TIMESTAMPTZ,
  user_agent   TEXT CHECK (user_agent IS NULL OR length(user_agent) <= 200),
  CHECK (expires_at > created_at)
);
CREATE INDEX admin_sessions_user_idx ON admin_sessions (user_id) WHERE revoked_at IS NULL;

CREATE TABLE admin_recovery_codes (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id   BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL CHECK (code_hash LIKE 'scrypt$%'),                  -- shown once at issuance, stored hashed
  used_at   TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX admin_recovery_codes_user_idx ON admin_recovery_codes (user_id) WHERE used_at IS NULL;

-- Rate limiting: only a hash of (ip|email) is kept, no raw IP/email.
CREATE TABLE login_attempts (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  key_hash    TEXT NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  succeeded   BOOLEAN NOT NULL
);
CREATE INDEX login_attempts_key_idx ON login_attempts (key_hash, occurred_at DESC);

CREATE FUNCTION purge_old_auth_rows(p_keep INTERVAL DEFAULT INTERVAL '1 day') RETURNS INT LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
  DELETE FROM login_attempts WHERE occurred_at < now() - p_keep;
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM admin_sessions WHERE expires_at < now() - p_keep OR revoked_at < now() - p_keep;
  RETURN n;
END $$;

COMMIT;
