-- migrate:up

-- An open stay (reserved / active / on notice) can only be on an active bed. Before this, a check-in could be
-- approved onto a bed the owner had switched off; switched-off beds are left out of the bed board and occupancy
-- counts, so that resident went missing from them. (Switching a bed off while someone is on it is already refused
-- by the API.) A separate trigger so app.stays_guard stays as it is.
CREATE FUNCTION app.stays_active_bed_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.status <> 'vacated'
     AND (TG_OP = 'INSERT' OR NEW.bed_id IS DISTINCT FROM OLD.bed_id)
     AND NOT EXISTS (SELECT 1 FROM beds WHERE id = NEW.bed_id AND is_active) THEN
    RAISE EXCEPTION 'This bed is switched off. Pick another bed, or turn it back on in Rooms & beds.'
      USING ERRCODE = 'PC003';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.stays_active_bed_guard() FROM PUBLIC;

CREATE TRIGGER trg_stays_active_bed BEFORE INSERT OR UPDATE OF bed_id ON stays
  FOR EACH ROW EXECUTE FUNCTION app.stays_active_bed_guard();

-- migrate:down
DROP TRIGGER IF EXISTS trg_stays_active_bed ON stays;
DROP FUNCTION IF EXISTS app.stays_active_bed_guard();
