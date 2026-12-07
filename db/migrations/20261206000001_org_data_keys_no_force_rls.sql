-- migrate:up

-- The nightly backup (tools/backup/backup.sh) has failed since 20261203000002 created org_data_keys with
-- FORCE ROW LEVEL SECURITY. FORCE makes RLS apply to the table's owner too. In production the owner is
-- pgcrm_migrator (NOBYPASSRLS), and the table has no policies, so for the owner it is always empty:
--   * pg_dump, which runs as pgcrm_migrator with row_security = off, stops with "query would be affected by
--     row-level security policy for table org_data_keys", so no backup is written at all;
--   * the SECURITY DEFINER functions api.data_key / api.data_key_store run as that same owner, so they would see
--     no key and could not store one.
-- (CI and local tests own the tables as a superuser, which skips RLS even when forced, so they never saw this.)
--
-- Plain RLS (enabled, not forced), as on every other table, keeps what the table needs: the API role pgcrm_app has
-- no grant and no policy, so it can't read the keys; only the owner (the migrator, the backup and the two
-- functions above) can. The API never connects as the owner (backend/app/startup.py refuses to start if it does).
ALTER TABLE org_data_keys NO FORCE ROW LEVEL SECURITY;

-- migrate:down

ALTER TABLE org_data_keys FORCE ROW LEVEL SECURITY;
