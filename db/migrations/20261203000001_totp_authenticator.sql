-- migrate:up

-- Authenticator lock (TOTP, RFC 6238), opt-in per staff account. Once on, signing in needs the phone + password AND
-- the 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, ...) on the user's
-- own phone. The only way in without that phone is one of the one-time recovery codes shown at setup; using one
-- turns the lock off (a reset), so it has to be set up again on the new phone.
--
-- The API role can't read or write these columns directly (no column grant, like password_hash): only the
-- SECURITY DEFINER functions below touch them. Recovery codes are stored as SHA-256 hashes only.
ALTER TABLE users
  ADD COLUMN totp_secret          text CHECK (totp_secret ~ '^[A-Z2-7]{32}$'),
  ADD COLUMN totp_pending_secret  text CHECK (totp_pending_secret ~ '^[A-Z2-7]{32}$'),
  ADD COLUMN totp_enabled_at      timestamptz,
  -- Last 30-second time step accepted: a code can't be used twice (replay).
  ADD COLUMN totp_last_step       bigint,
  ADD COLUMN totp_recovery_hashes text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT users_totp_enabled_check CHECK ((totp_secret IS NULL) = (totp_enabled_at IS NULL));

-- Sign-in path (no request context yet, like api.auth_get_credentials): the lock of one account.
CREATE FUNCTION api.auth_get_totp(p_user uuid)
RETURNS TABLE (secret text, last_step bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT totp_secret, totp_last_step FROM users WHERE id = p_user AND totp_secret IS NOT NULL
$$;

-- Accept a code's time step once: false if this step (or a later one) was already used.
CREATE FUNCTION api.auth_totp_mark_step(p_user uuid, p_step bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE users SET totp_last_step = p_step
   WHERE id = p_user AND totp_secret IS NOT NULL AND (totp_last_step IS NULL OR totp_last_step < p_step);
  RETURN FOUND;
END $$;

-- Sign in with a recovery code: if the hash matches, the lock is reset (off) and true is returned.
CREATE FUNCTION api.auth_totp_recover(p_user uuid, p_code_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE users
     SET totp_secret = NULL, totp_pending_secret = NULL, totp_enabled_at = NULL, totp_last_step = NULL,
         totp_recovery_hashes = '{}'
   WHERE id = p_user AND totp_secret IS NOT NULL AND p_code_hash = ANY (totp_recovery_hashes);
  RETURN FOUND;
END $$;

-- The signed-in user's own lock. Every function below acts only on app.current_user_id().
CREATE FUNCTION app.require_current_user() RETURNS uuid
LANGUAGE plpgsql STABLE AS $$
BEGIN
  IF app.current_user_id() IS NULL THEN
    RAISE EXCEPTION 'No authenticated user in request context' USING ERRCODE = 'PC002';
  END IF;
  RETURN app.current_user_id();
END $$;

CREATE FUNCTION api.totp_status()
RETURNS TABLE (enabled boolean, enabled_at timestamptz, recovery_codes_left int, secret text, pending_secret text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT totp_secret IS NOT NULL, totp_enabled_at, cardinality(totp_recovery_hashes), totp_secret,
         totp_pending_secret
    FROM users WHERE id = app.require_current_user()
$$;

-- Start setup: remember a new secret until the user proves their app shows the right code.
CREATE FUNCTION api.totp_begin(p_secret text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM users WHERE id = app.require_current_user() AND totp_secret IS NOT NULL) THEN
    RAISE EXCEPTION 'The authenticator lock is already on. Turn it off first.' USING ERRCODE = 'PC003';
  END IF;
  UPDATE users SET totp_pending_secret = p_secret WHERE id = app.current_user_id();
END $$;

-- Finish setup (the API checked the code against the pending secret first).
CREATE FUNCTION api.totp_enable(p_step bigint, p_recovery_hashes text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF cardinality(p_recovery_hashes) < 1 THEN
    RAISE EXCEPTION 'Recovery codes are required' USING ERRCODE = 'PC003';
  END IF;
  UPDATE users
     SET totp_secret = totp_pending_secret, totp_pending_secret = NULL, totp_enabled_at = now(),
         totp_last_step = p_step, totp_recovery_hashes = p_recovery_hashes
   WHERE id = app.require_current_user() AND totp_pending_secret IS NOT NULL AND totp_secret IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Start the authenticator setup again.' USING ERRCODE = 'PC003';
  END IF;
END $$;

-- Turn it off (the API checked a current code first).
CREATE FUNCTION api.totp_disable() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE users
     SET totp_secret = NULL, totp_pending_secret = NULL, totp_enabled_at = NULL, totp_last_step = NULL,
         totp_recovery_hashes = '{}'
   WHERE id = app.require_current_user()
$$;

REVOKE ALL ON FUNCTION api.auth_get_totp(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.auth_totp_mark_step(uuid, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.auth_totp_recover(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.require_current_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION api.totp_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION api.totp_begin(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.totp_enable(bigint, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.totp_disable() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION api.auth_get_totp(uuid) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.auth_totp_mark_step(uuid, bigint) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.auth_totp_recover(uuid, text) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION app.require_current_user() TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.totp_status() TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.totp_begin(text) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.totp_enable(bigint, text[]) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.totp_disable() TO pgcrm_app;

-- migrate:down
DROP FUNCTION IF EXISTS api.totp_disable();
DROP FUNCTION IF EXISTS api.totp_enable(bigint, text[]);
DROP FUNCTION IF EXISTS api.totp_begin(text);
DROP FUNCTION IF EXISTS api.totp_status();
DROP FUNCTION IF EXISTS app.require_current_user();
DROP FUNCTION IF EXISTS api.auth_totp_recover(uuid, text);
DROP FUNCTION IF EXISTS api.auth_totp_mark_step(uuid, bigint);
DROP FUNCTION IF EXISTS api.auth_get_totp(uuid);
ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_totp_enabled_check,
  DROP COLUMN IF EXISTS totp_recovery_hashes,
  DROP COLUMN IF EXISTS totp_last_step,
  DROP COLUMN IF EXISTS totp_enabled_at,
  DROP COLUMN IF EXISTS totp_pending_secret,
  DROP COLUMN IF EXISTS totp_secret;
