-- migrate:up

-- Web Push: one row per device (browser push endpoint) that a staff member turned notifications on for.
-- Not business data: no audit; a device can be removed by its owner, and the server forgets endpoints the push
-- service reports as gone. Each user sees only their own devices; who gets notified about an event is decided
-- by the SECURITY DEFINER functions below, so no one can read another user's endpoints.
CREATE TABLE push_subscriptions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id),
  user_id     uuid NOT NULL REFERENCES users(id),
  endpoint    text NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(endpoint) <= 1000),
  p256dh      text NOT NULL CHECK (length(p256dh) BETWEEN 1 AND 200),
  auth        text NOT NULL CHECK (length(auth) BETWEEN 1 AND 100),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_subscriptions_user ON push_subscriptions (user_id, org_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, DELETE ON push_subscriptions TO pgcrm_app;
CREATE POLICY push_subscriptions_own ON push_subscriptions FOR ALL TO pgcrm_app
  USING (user_id = (SELECT app.current_user_id()) AND org_id = (SELECT app.current_org_id()));

-- Register this device for the signed-in member. A browser endpoint belongs to one device; if it was registered
-- by someone else before (shared desk phone, new login), it moves to the current user.
CREATE FUNCTION api.push_subscribe(p_endpoint text, p_p256dh text, p_auth text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF app.current_user_id() IS NULL OR NOT app.is_member() THEN
    RAISE EXCEPTION 'No authenticated member in request context' USING ERRCODE = 'PC002';
  END IF;
  DELETE FROM push_subscriptions WHERE endpoint = p_endpoint;
  INSERT INTO push_subscriptions (org_id, user_id, endpoint, p256dh, auth)
  VALUES (app.current_org_id(), app.current_user_id(), p_endpoint, p_p256dh, p_auth);
END $$;

-- Who to tell about a discount request event, for the caller's org only:
--   'requested': the owners (called by the member who just asked)
--   'decided':   the member who asked (called by the owner who just decided)
CREATE FUNCTION api.push_targets_for_discount(p_discount_id uuid, p_event text)
RETURNS TABLE (endpoint text, p256dh text, auth text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT s.endpoint, s.p256dh, s.auth
    FROM discount_requests d
    JOIN push_subscriptions s ON s.org_id = d.org_id
   WHERE d.id = p_discount_id
     AND d.org_id = app.current_org_id()
     AND app.is_member()
     AND (
       (p_event = 'requested' AND d.requested_by = app.current_user_id()
          AND s.user_id IN (SELECT m.user_id FROM organization_members m
                             WHERE m.org_id = d.org_id AND m.role = 'owner'))
       OR (p_event = 'decided' AND app.is_owner() AND d.status <> 'pending' AND s.user_id = d.requested_by)
     )
$$;

-- The push service said this endpoint is gone (unsubscribed / expired): forget it, in the caller's org only.
CREATE FUNCTION api.push_forget(p_endpoint text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM push_subscriptions WHERE endpoint = p_endpoint AND org_id = app.current_org_id() AND app.is_member()
$$;

REVOKE ALL ON FUNCTION api.push_subscribe(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.push_targets_for_discount(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION api.push_forget(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION api.push_subscribe(text, text, text) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.push_targets_for_discount(uuid, text) TO pgcrm_app;
GRANT EXECUTE ON FUNCTION api.push_forget(text) TO pgcrm_app;

-- migrate:down
DROP FUNCTION IF EXISTS api.push_forget(text);
DROP FUNCTION IF EXISTS api.push_targets_for_discount(uuid, text);
DROP FUNCTION IF EXISTS api.push_subscribe(text, text, text);
DROP TABLE IF EXISTS push_subscriptions;
