-- migrate:up

-- Field encryption of resident identity data (address, emergency contact, ID / passport / visa numbers).
--
-- The API encrypts these fields (AES-256-GCM) before they reach the database and decrypts them when staff open a
-- resident or a joining request, so a copy of the database or a backup alone doesn't reveal them. Each organization
-- has its own data key. The key is stored here only wrapped (encrypted) by a master key that never enters the
-- database: it lives in the API's environment (later a cloud key service), named by kek_id.
--
-- The API role can't read this table directly (RLS on, no policy, no grant): only the functions below, which the
-- API calls from its own transaction, so a key is never lost to a rolled-back request.
CREATE TABLE org_data_keys (
  org_id       uuid PRIMARY KEY REFERENCES organizations(id),
  wrapped_key  bytea NOT NULL CHECK (octet_length(wrapped_key) BETWEEN 40 AND 128),
  kek_id       text NOT NULL CHECK (kek_id ~ '^[a-z0-9:_-]{3,64}$'),
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE org_data_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_data_keys FORCE ROW LEVEL SECURITY;
REVOKE ALL ON org_data_keys FROM PUBLIC;

-- Never deleted: losing a data key loses that organization's encrypted fields.
CREATE TRIGGER trg_org_data_keys_no_delete BEFORE DELETE ON org_data_keys
  FOR EACH ROW EXECUTE FUNCTION app.forbid_delete();
CREATE TRIGGER trg_org_data_keys_no_truncate BEFORE TRUNCATE ON org_data_keys
  FOR EACH STATEMENT EXECUTE FUNCTION app.forbid_delete();

CREATE FUNCTION api.data_key(p_org uuid)
RETURNS TABLE (wrapped_key bytea, kek_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT wrapped_key, kek_id FROM org_data_keys WHERE org_id = p_org
$$;

-- Store a new organization's data key once. Two first requests racing: the first one wins and both get it back.
CREATE FUNCTION api.data_key_store(p_org uuid, p_wrapped bytea, p_kek text)
RETURNS TABLE (wrapped_key bytea, kek_id text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO org_data_keys (org_id, wrapped_key, kek_id) VALUES (p_org, p_wrapped, p_kek)
  ON CONFLICT (org_id) DO NOTHING;
  RETURN QUERY SELECT k.wrapped_key, k.kek_id FROM org_data_keys k WHERE k.org_id = p_org;
END $$;

-- The public joining form knows only the building (from its QR code): its organization, to pick the data key.
CREATE FUNCTION api.property_org(p_property uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT org_id FROM properties WHERE id = p_property
$$;

REVOKE ALL ON FUNCTION api.data_key(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.data_key_store(uuid, bytea, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.property_org(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION api.data_key(uuid) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.data_key_store(uuid, bytea, text) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.property_org(uuid) TO pgcrm_app;

-- The emergency contact phone is stored encrypted now, so its format is checked by the API (schemas.ContactPhone)
-- instead of this CHECK.
ALTER TABLE onboarding_requests DROP CONSTRAINT onboarding_requests_emergency_contact_phone_check;

-- migrate:down

ALTER TABLE onboarding_requests ADD CONSTRAINT onboarding_requests_emergency_contact_phone_check
  CHECK (emergency_contact_phone ~ '^[0-9+ ]{10,15}$') NOT VALID;
DROP FUNCTION api.property_org(uuid);
DROP FUNCTION api.data_key_store(uuid, bytea, text);
DROP FUNCTION api.data_key(uuid);
DROP TABLE org_data_keys;
