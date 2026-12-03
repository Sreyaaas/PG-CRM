-- migrate:up

-- Billing rules decided by the owner (docs/PRODUCT.md, "Billing rules"):
--   * Every amount is fixed when a tenant is checked in (rent, deposit, maintenance charge), so a payment is always
--     exactly what the tenant owes: nobody types an amount and a tenant never carries part of a bill forward.
--   * Late fee, set by the owner per building: off, a fixed amount per day late (with an optional maximum), or a
--     fixed amount once. It is worked out from the date, and saved as its own bill at the moment the tenant pays.
--     Only the owner can cancel a late fee.
--   * The owner can require their own approval for every new tenant in a building.

-- Not used by any statement below (a new enum value can't be used in the transaction that adds it); the plpgsql
-- bodies only plan it when they first run.
ALTER TYPE invoice_kind ADD VALUE 'late_fee';

ALTER TABLE properties
  ADD COLUMN late_fee_mode text NOT NULL DEFAULT 'off' CHECK (late_fee_mode IN ('off', 'per_day', 'once')),
  ADD COLUMN late_fee_paise bigint NOT NULL DEFAULT 0 CHECK (late_fee_paise >= 0),
  ADD COLUMN late_fee_cap_paise bigint CHECK (late_fee_cap_paise > 0),          -- NULL = no maximum
  ADD COLUMN checkin_needs_owner boolean NOT NULL DEFAULT false;

ALTER TABLE invoices
  ADD COLUMN late_fee_for uuid REFERENCES invoices (id),                        -- the rent bill this fee is for
  ADD COLUMN late_fee_waived_at timestamptz,
  ADD COLUMN late_fee_waived_by uuid REFERENCES users (id),
  ADD COLUMN late_fee_waive_reason text;
-- One live late fee per rent bill.
CREATE UNIQUE INDEX uq_invoices_late_fee_for ON invoices (late_fee_for)
  WHERE late_fee_for IS NOT NULL AND voided_at IS NULL;

-- The late fee still to bill, per unpaid rent bill of a resident, as of today (IST). Payments cover the oldest
-- bills first (as /dues). A rent bill gets a fee when it is past its due date, not fully paid, not already charged
-- a late fee, and the owner hasn't cancelled its fee. per_day: days late x amount, up to the maximum; once: amount.
CREATE FUNCTION app.late_fees_due(p_resident uuid)
RETURNS TABLE (invoice_id uuid, days_late integer, fee_paise bigint)
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE
  v_paid bigint;
  v_running bigint := 0;
  v_today date := app.today_ist();
  r record;
BEGIN
  SELECT coalesce(sum(amount_paise), 0) INTO v_paid FROM payments WHERE resident_id = p_resident AND voided_at IS NULL;
  FOR r IN
    SELECT i.id, i.kind::text AS kind, i.amount_paise, i.due_date, i.late_fee_waived_at,
           p.late_fee_mode, p.late_fee_paise, p.late_fee_cap_paise
      FROM invoices i JOIN properties p ON p.id = i.property_id
     WHERE i.resident_id = p_resident AND i.voided_at IS NULL
     ORDER BY i.due_date, i.created_at, i.id
  LOOP
    v_running := v_running + r.amount_paise;
    CONTINUE WHEN r.kind <> 'rent' OR v_running <= v_paid OR v_today <= r.due_date
               OR r.late_fee_waived_at IS NOT NULL OR r.late_fee_mode = 'off' OR r.late_fee_paise = 0;
    CONTINUE WHEN EXISTS (SELECT 1 FROM invoices f WHERE f.late_fee_for = r.id AND f.voided_at IS NULL);
    invoice_id := r.id;
    days_late := v_today - r.due_date;
    fee_paise := CASE r.late_fee_mode
                   WHEN 'once' THEN r.late_fee_paise
                   ELSE least(days_late::bigint * r.late_fee_paise, coalesce(r.late_fee_cap_paise, days_late::bigint * r.late_fee_paise))
                 END;
    RETURN NEXT;
  END LOOP;
END
$$;

CREATE FUNCTION app.late_fee_total(p_resident uuid) RETURNS bigint
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(sum(fee_paise), 0)::bigint FROM app.late_fees_due(p_resident)
$$;

-- Turns the late fees worked out above into bills (kind late_fee, due today). Only this function may create
-- late-fee bills (app.invoices_guard checks the flag it sets), so nobody can add a fee of their own size.
CREATE FUNCTION app.bill_late_fees(p_resident uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('app.late_fee_billing', 'on', true);
  FOR r IN
    SELECT d.invoice_id, d.days_late, d.fee_paise, i.org_id, i.property_id, i.stay_id, i.invoice_no
      FROM app.late_fees_due(p_resident) d JOIN invoices i ON i.id = d.invoice_id
  LOOP
    INSERT INTO invoices (org_id, property_id, resident_id, stay_id, kind, amount_paise, due_date, notes, late_fee_for)
    VALUES (r.org_id, r.property_id, p_resident, r.stay_id, 'late_fee', r.fee_paise, app.today_ist(),
            format('Late fee, %s day%s late (%s)', r.days_late, CASE WHEN r.days_late = 1 THEN '' ELSE 's' END,
                   r.invoice_no),
            r.invoice_id);
  END LOOP;
  PERFORM set_config('app.late_fee_billing', 'off', true);
END
$$;

-- Same function as 20261127000004_invoice_rules.sql, plus: late-fee bills come only from app.bill_late_fees, and the
-- owner can cancel the late fee of a rent bill (once, with a reason) without touching anything else on it.
CREATE OR REPLACE FUNCTION app.invoices_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_stay_resident uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := app.require_user();
    NEW.invoice_no := 'INV-' || lpad(app.next_number(NEW.org_id, 'invoice')::text, 6, '0');
    NEW.created_at := now();
    NEW.voided_at := NULL; NEW.voided_by := NULL; NEW.void_reason := NULL;
    NEW.late_fee_waived_at := NULL; NEW.late_fee_waived_by := NULL; NEW.late_fee_waive_reason := NULL;
    IF NEW.stay_id IS NOT NULL THEN
      SELECT resident_id INTO v_stay_resident FROM stays WHERE id = NEW.stay_id;
      IF v_stay_resident <> NEW.resident_id THEN
        RAISE EXCEPTION 'Invoice stay belongs to a different resident' USING ERRCODE = 'PC003';
      END IF;
    END IF;
    IF (NEW.kind::text = 'late_fee') <> (NEW.late_fee_for IS NOT NULL)
       OR (NEW.kind::text = 'late_fee' AND coalesce(current_setting('app.late_fee_billing', true), 'off') <> 'on') THEN
      RAISE EXCEPTION 'Late fees are worked out from the building''s setting, not entered' USING ERRCODE = 'PC002';
    END IF;
    -- BE-30: one-off charges are the owner's call (walk-in overcharging, threat #2). Caretakers create only the
    -- invoices that follow from a stay: rent, short-term, deposit and maintenance charge at check-in, and
    -- monthly rent (POST /invoices/generate-due).
    IF NEW.kind = 'other' AND NOT app.is_owner() THEN
      RAISE EXCEPTION 'Only the owner can add a one-off charge' USING ERRCODE = 'PC002';
    END IF;
    -- BE-22: caretakers can't charge a smaller maintenance charge than the owner set for the property.
    IF NEW.kind = 'maintenance_charge' AND NOT app.is_owner()
       AND NEW.amount_paise < (SELECT maintenance_charge_paise FROM properties WHERE id = NEW.property_id) THEN
      RAISE EXCEPTION 'Maintenance charge cannot be lower than the property''s amount; ask the owner'
        USING ERRCODE = 'PC002';
    END IF;
    RETURN NEW;
  END IF;

  -- Cancelling a late fee: only the waiver columns change, only on a rent bill, only once, with a reason.
  IF NEW.late_fee_waived_at IS DISTINCT FROM OLD.late_fee_waived_at THEN
    PERFORM app.require_owner('cancel a late fee');
    IF OLD.late_fee_waived_at IS NOT NULL OR OLD.kind::text <> 'rent' OR OLD.voided_at IS NOT NULL
       OR app.changed_outside(to_jsonb(OLD), to_jsonb(NEW),
                              ARRAY['late_fee_waived_at', 'late_fee_waived_by', 'late_fee_waive_reason'])
       OR coalesce(length(trim(NEW.late_fee_waive_reason)), 0) < 3 THEN
      RAISE EXCEPTION 'A late fee can be cancelled once, on a rent bill, with a reason' USING ERRCODE = 'PC003';
    END IF;
    NEW.late_fee_waived_by := app.current_user_id();
    NEW.late_fee_waived_at := now();
    RETURN NEW;
  END IF;

  PERFORM app.require_owner('void an invoice');
  IF OLD.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invoice is already void' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW), ARRAY['voided_at', 'voided_by', 'void_reason'])
     OR NEW.voided_at IS NULL OR coalesce(length(trim(NEW.void_reason)), 0) < 3 THEN
    RAISE EXCEPTION 'Invoices are immutable; they can only be voided with a reason' USING ERRCODE = 'PC001';
  END IF;
  NEW.voided_by := app.current_user_id();
  NEW.voided_at := now();
  RETURN NEW;
END
$$;

-- Same function as 20261128020000_payment_flag_reason.sql, plus: late fees due today become bills first, and a
-- caretaker's payment is exactly what the resident owes, late fee included (threat #1: pocketing part of the rent).
-- The resident row is locked first so two payments at once can't both pass. The owner's screens never ask for an
-- amount either, but the owner may record a different one, e.g. a tenant's UPI transfer that was a rupee off.
CREATE OR REPLACE FUNCTION app.payments_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_inv invoices%ROWTYPE;
  v_owed bigint;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.received_by := app.require_user();
    NEW.status := CASE WHEN NEW.method = 'cash' THEN 'recorded' ELSE 'provisional' END::payment_status;
    NEW.verified_at := NULL; NEW.verified_by := NULL; NEW.csv_import_row_id := NULL;
    NEW.voided_at := NULL; NEW.voided_by := NULL; NEW.void_reason := NULL; NEW.flag_reason := NULL;
    NEW.created_at := now();
    IF NOT app.is_owner() THEN
      NEW.received_at := now();     -- caretakers cannot backdate collections
    END IF;
    IF NEW.invoice_id IS NOT NULL THEN
      SELECT * INTO v_inv FROM invoices WHERE id = NEW.invoice_id;
      IF v_inv.resident_id <> NEW.resident_id THEN
        RAISE EXCEPTION 'Invoice belongs to a different resident' USING ERRCODE = 'PC003';
      END IF;
      IF v_inv.voided_at IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot pay a void invoice' USING ERRCODE = 'PC003';
      END IF;
    END IF;
    PERFORM 1 FROM residents WHERE id = NEW.resident_id FOR NO KEY UPDATE;  -- doesn't block new bills (FK)
    PERFORM app.bill_late_fees(NEW.resident_id);
    SELECT (SELECT coalesce(sum(amount_paise), 0) FROM invoices WHERE resident_id = NEW.resident_id AND voided_at IS NULL)
         - (SELECT coalesce(sum(amount_paise), 0) FROM payments WHERE resident_id = NEW.resident_id AND voided_at IS NULL)
      INTO v_owed;
    IF NOT app.is_owner() AND v_owed <= 0 THEN
      RAISE EXCEPTION 'Nothing is owed by this resident' USING ERRCODE = 'PC003';
    END IF;
    IF NOT app.is_owner() AND NEW.amount_paise <> v_owed THEN
      RAISE EXCEPTION 'The amount owed has changed. Refresh and try again' USING ERRCODE = 'PC003';
    END IF;
    RETURN NEW;
  END IF;

  PERFORM app.require_owner('change a payment');
  IF OLD.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'Payment is void and cannot be changed' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW),
       ARRAY['status', 'verified_at', 'verified_by', 'csv_import_row_id', 'voided_at', 'voided_by', 'void_reason', 'flag_reason']) THEN
    RAISE EXCEPTION 'Amount, method, UTR, resident and receiver of a payment are immutable' USING ERRCODE = 'PC001';
  END IF;
  IF OLD.method = 'cash' AND NEW.status <> 'recorded' THEN
    RAISE EXCEPTION 'Cash payments are reconciled through cash handovers, not verification' USING ERRCODE = 'PC003';
  END IF;
  IF OLD.method <> 'cash' AND NEW.status = 'recorded' THEN
    RAISE EXCEPTION 'Invalid status for a UPI/bank payment' USING ERRCODE = 'PC003';
  END IF;
  -- BE-44: the owner's reason travels with the flag; it can only be set (>= 3 chars) while flagging.
  IF NEW.flag_reason IS DISTINCT FROM OLD.flag_reason
     AND (NEW.status <> 'flagged' OR coalesce(length(trim(NEW.flag_reason)), 0) < 3) THEN
    RAISE EXCEPTION 'A reason is required to flag a payment' USING ERRCODE = 'PC003';
  END IF;
  IF NEW.status = 'verified' AND OLD.status <> 'verified' THEN
    NEW.verified_by := app.current_user_id();
    NEW.verified_at := now();
  END IF;
  IF NEW.voided_at IS NOT NULL THEN
    IF coalesce(length(trim(NEW.void_reason)), 0) < 3 THEN
      RAISE EXCEPTION 'A reason is required to void a payment' USING ERRCODE = 'PC003';
    END IF;
    NEW.voided_by := app.current_user_id();
    NEW.voided_at := now();
  END IF;
  RETURN NEW;
END
$$;

-- Same function as 20261124000005_guards_and_audit.sql, plus: in a building where the owner approves every new
-- tenant, a caretaker can't approve a request (rejecting stays allowed).
CREATE OR REPLACE FUNCTION app.onboarding_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Onboarding request already reviewed' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW), ARRAY['status', 'reviewed_by', 'reviewed_at', 'review_note']) THEN
    RAISE EXCEPTION 'Submitted onboarding data cannot be edited' USING ERRCODE = 'PC001';
  END IF;
  IF NEW.status = 'approved' AND NOT app.is_owner()
     AND (SELECT checkin_needs_owner FROM properties WHERE id = NEW.property_id) THEN
    RAISE EXCEPTION 'In this building the owner approves every new tenant' USING ERRCODE = 'PC002';
  END IF;
  NEW.reviewed_by := app.require_user();
  NEW.reviewed_at := now();
  RETURN NEW;
END
$$;

-- migrate:down
CREATE OR REPLACE FUNCTION app.onboarding_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Onboarding request already reviewed' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW), ARRAY['status', 'reviewed_by', 'reviewed_at', 'review_note']) THEN
    RAISE EXCEPTION 'Submitted onboarding data cannot be edited' USING ERRCODE = 'PC001';
  END IF;
  NEW.reviewed_by := app.require_user();
  NEW.reviewed_at := now();
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION app.payments_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_inv invoices%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.received_by := app.require_user();
    NEW.status := CASE WHEN NEW.method = 'cash' THEN 'recorded' ELSE 'provisional' END::payment_status;
    NEW.verified_at := NULL; NEW.verified_by := NULL; NEW.csv_import_row_id := NULL;
    NEW.voided_at := NULL; NEW.voided_by := NULL; NEW.void_reason := NULL; NEW.flag_reason := NULL;
    NEW.created_at := now();
    IF NOT app.is_owner() THEN
      NEW.received_at := now();     -- caretakers cannot backdate collections
    END IF;
    IF NEW.invoice_id IS NOT NULL THEN
      SELECT * INTO v_inv FROM invoices WHERE id = NEW.invoice_id;
      IF v_inv.resident_id <> NEW.resident_id THEN
        RAISE EXCEPTION 'Invoice belongs to a different resident' USING ERRCODE = 'PC003';
      END IF;
      IF v_inv.voided_at IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot pay a void invoice' USING ERRCODE = 'PC003';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  PERFORM app.require_owner('change a payment');
  IF OLD.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'Payment is void and cannot be changed' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW),
       ARRAY['status', 'verified_at', 'verified_by', 'csv_import_row_id', 'voided_at', 'voided_by', 'void_reason', 'flag_reason']) THEN
    RAISE EXCEPTION 'Amount, method, UTR, resident and receiver of a payment are immutable' USING ERRCODE = 'PC001';
  END IF;
  IF OLD.method = 'cash' AND NEW.status <> 'recorded' THEN
    RAISE EXCEPTION 'Cash payments are reconciled through cash handovers, not verification' USING ERRCODE = 'PC003';
  END IF;
  IF OLD.method <> 'cash' AND NEW.status = 'recorded' THEN
    RAISE EXCEPTION 'Invalid status for a UPI/bank payment' USING ERRCODE = 'PC003';
  END IF;
  IF NEW.flag_reason IS DISTINCT FROM OLD.flag_reason
     AND (NEW.status <> 'flagged' OR coalesce(length(trim(NEW.flag_reason)), 0) < 3) THEN
    RAISE EXCEPTION 'A reason is required to flag a payment' USING ERRCODE = 'PC003';
  END IF;
  IF NEW.status = 'verified' AND OLD.status <> 'verified' THEN
    NEW.verified_by := app.current_user_id();
    NEW.verified_at := now();
  END IF;
  IF NEW.voided_at IS NOT NULL THEN
    IF coalesce(length(trim(NEW.void_reason)), 0) < 3 THEN
      RAISE EXCEPTION 'A reason is required to void a payment' USING ERRCODE = 'PC003';
    END IF;
    NEW.voided_by := app.current_user_id();
    NEW.voided_at := now();
  END IF;
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION app.invoices_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_stay_resident uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := app.require_user();
    NEW.invoice_no := 'INV-' || lpad(app.next_number(NEW.org_id, 'invoice')::text, 6, '0');
    NEW.created_at := now();
    NEW.voided_at := NULL; NEW.voided_by := NULL; NEW.void_reason := NULL;
    IF NEW.stay_id IS NOT NULL THEN
      SELECT resident_id INTO v_stay_resident FROM stays WHERE id = NEW.stay_id;
      IF v_stay_resident <> NEW.resident_id THEN
        RAISE EXCEPTION 'Invoice stay belongs to a different resident' USING ERRCODE = 'PC003';
      END IF;
    END IF;
    IF NEW.kind = 'other' AND NOT app.is_owner() THEN
      RAISE EXCEPTION 'Only the owner can add a one-off charge' USING ERRCODE = 'PC002';
    END IF;
    IF NEW.kind = 'maintenance_charge' AND NOT app.is_owner()
       AND NEW.amount_paise < (SELECT maintenance_charge_paise FROM properties WHERE id = NEW.property_id) THEN
      RAISE EXCEPTION 'Maintenance charge cannot be lower than the property''s amount; ask the owner'
        USING ERRCODE = 'PC002';
    END IF;
    RETURN NEW;
  END IF;

  PERFORM app.require_owner('void an invoice');
  IF OLD.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invoice is already void' USING ERRCODE = 'PC001';
  END IF;
  IF app.changed_outside(to_jsonb(OLD), to_jsonb(NEW), ARRAY['voided_at', 'voided_by', 'void_reason'])
     OR NEW.voided_at IS NULL OR coalesce(length(trim(NEW.void_reason)), 0) < 3 THEN
    RAISE EXCEPTION 'Invoices are immutable; they can only be voided with a reason' USING ERRCODE = 'PC001';
  END IF;
  NEW.voided_by := app.current_user_id();
  NEW.voided_at := now();
  RETURN NEW;
END
$$;

DROP FUNCTION IF EXISTS app.bill_late_fees(uuid);
DROP FUNCTION IF EXISTS app.late_fee_total(uuid);
DROP FUNCTION IF EXISTS app.late_fees_due(uuid);
DROP INDEX IF EXISTS uq_invoices_late_fee_for;
ALTER TABLE invoices
  DROP COLUMN IF EXISTS late_fee_for,
  DROP COLUMN IF EXISTS late_fee_waived_at,
  DROP COLUMN IF EXISTS late_fee_waived_by,
  DROP COLUMN IF EXISTS late_fee_waive_reason;
ALTER TABLE properties
  DROP COLUMN IF EXISTS late_fee_mode,
  DROP COLUMN IF EXISTS late_fee_paise,
  DROP COLUMN IF EXISTS late_fee_cap_paise,
  DROP COLUMN IF EXISTS checkin_needs_owner;
-- The enum value 'late_fee' stays: Postgres can't drop an enum value.
