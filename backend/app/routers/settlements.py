"""Exit settlement (BE-50): what happens to the deposit at move-out.

The resident accepted an exact exit deduction on Day 1 (`onboarding_requests.accepted_exit_deduction_paise`), which
settles most arguments. The rules are in the database (`app.exit_settlements_guard`, RLS, the unique stay_id):
the stay must be vacated first (422), one settlement per stay (409), immutable, owner only (403);
`net_refund_paise` is a generated column. A negative net means the resident still owes: shown, not blocked.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from psycopg import Cursor
from psycopg.rows import DictRow

from app import whatsapp
from app.deps import Org, require_owner
from app.schemas import SettlementCreate, SettlementCreated, SettlementPreview

router = APIRouter(tags=["settlements"])

_NOT_FOUND = {404: {"description": "Not found"}}

# Pending dues: dues are per resident (BE-30) and payments needn't name an invoice, so this takes the non-void,
# non-deposit invoices of this stay plus the resident's one-off charges (created without a stay), minus the
# resident's non-void payments (except those logged against another stay's invoice) that aren't the deposit, plus
# the late fee worked out for today.
# Deposit held: a payment is always the whole amount owed and rarely names an invoice, so payments cover the
# resident's bills oldest first (as /dues) and the deposit bills of this stay they cover are held. Payments logged
# against a deposit invoice (before amounts were fixed) count too, whichever is larger.
_PREVIEW = """
  WITH st AS (SELECT id, resident_id, property_id, status::text AS status, stay_type::text AS stay_type,
                     rent_paise, check_in_date, expected_vacate_date FROM stays WHERE id = %(stay)s),
  owed AS (
    SELECT i.id, i.amount_paise FROM invoices i JOIN st ON i.resident_id = st.resident_id
     WHERE i.voided_at IS NULL AND i.kind <> 'deposit' AND (i.stay_id = st.id OR i.stay_id IS NULL)
  ),
  deposit_bills AS (
    SELECT i.id FROM invoices i JOIN st ON i.stay_id = st.id WHERE i.voided_at IS NULL AND i.kind = 'deposit'
  ),
  paid AS (
    SELECT pm.amount_paise FROM payments pm JOIN st ON pm.resident_id = st.resident_id
     WHERE pm.voided_at IS NULL
       AND (pm.invoice_id IS NULL OR pm.invoice_id IN (SELECT id FROM owed UNION ALL SELECT id FROM deposit_bills))
  ),
  covered AS (
    SELECT b.id, least(b.amount_paise, greatest(0, t.paid - (b.running - b.amount_paise))) AS covered
      FROM (SELECT i.id, i.amount_paise,
                   sum(i.amount_paise) OVER (ORDER BY i.due_date, i.created_at, i.id) AS running
              FROM invoices i JOIN st ON i.resident_id = st.resident_id WHERE i.voided_at IS NULL) b
     CROSS JOIN (SELECT coalesce(sum(pm.amount_paise), 0) AS paid FROM payments pm JOIN st
                   ON pm.resident_id = st.resident_id WHERE pm.voided_at IS NULL) t
  ),
  held AS (
    SELECT greatest(
             (SELECT coalesce(sum(pm.amount_paise), 0) FROM payments pm
               WHERE pm.invoice_id IN (SELECT id FROM deposit_bills) AND pm.voided_at IS NULL),
             (SELECT coalesce(sum(c.covered), 0) FROM covered c WHERE c.id IN (SELECT id FROM deposit_bills))
           )::bigint AS paise
  )
  SELECT st.id AS stay_id, st.resident_id, st.property_id,
         (SELECT paise FROM held) AS deposit_held_paise,
         coalesce(o.accepted_exit_deduction_paise, p.exit_deduction_paise) AS exit_deduction_paise,
         (greatest(0, (SELECT coalesce(sum(amount_paise), 0) FROM owed)
                   - ((SELECT coalesce(sum(amount_paise), 0) FROM paid) - (SELECT paise FROM held)))
          + app.late_fee_total(st.resident_id))::bigint AS pending_dues_paise,
         -- Rent months not invoiced yet up to the last day, with the same eligibility as invoice generation:
         -- monthly, open, checked in before the month. The notice rule's last month is billed in full.
         (SELECT st.rent_paise * count(*)
            FROM generate_series(date_trunc('month', app.today_ist()),
                                 date_trunc('month', st.expected_vacate_date), interval '1 month') AS m(start)
           WHERE st.stay_type = 'monthly' AND st.status IN ('active', 'on_notice')
             AND st.check_in_date < m.start::date
             AND NOT EXISTS (SELECT 1 FROM invoices i
                              WHERE i.stay_id = st.id AND i.kind = 'rent' AND i.voided_at IS NULL
                                AND i.period_start = m.start::date))::bigint AS rent_to_come_paise,
         st.status, st.expected_vacate_date, r.full_name, r.phone, p.name AS property_name
    FROM st
    JOIN residents r ON r.id = st.resident_id
    JOIN properties p ON p.id = st.property_id
    LEFT JOIN onboarding_requests o ON o.id = r.onboarding_request_id
"""


def _preview(cur: Cursor[DictRow], stay_id: UUID) -> dict:
    cur.execute(_PREVIEW, {"stay": stay_id})
    row = cur.fetchone()
    if row is None:
        raise HTTPException(404, "Stay not found")
    return row


DamageNote = Annotated[str | None, Query(max_length=80, description="What the damage is, e.g. Broken chair")]


@router.get("/stays/{stay_id}/settlement-preview", response_model=SettlementPreview, responses=_NOT_FOUND)
def settlement_preview(
    stay_id: UUID,
    ctx: Org,
    damage_paise: Annotated[int, Query(ge=0, le=10_000_000, description="Optional estimated damage, in paise")] = 0,
    damage_note: DamageNote = None,
) -> SettlementPreview:
    """Owner or a caretaker of the building: the numbers to explain to the resident before settling.

    For a stay on notice it is also the **deposit return estimate**: the rent still to come until the last day,
    any damage the desk estimates, and a ready WhatsApp message telling the resident what they should get back.
    Nothing is saved: the real settlement happens after move-out."""
    with ctx.tx() as cur:
        row = _preview(cur, stay_id)
    deposit, exit_deduction = row["deposit_held_paise"], row["exit_deduction_paise"]
    pending, to_come = row["pending_dues_paise"], row["rent_to_come_paise"] or 0
    net = deposit - exit_deduction - pending
    estimate = net - to_come - damage_paise
    if_paid = deposit - exit_deduction - damage_paise
    estimate_url = None
    if row["status"] == "on_notice" and row["expected_vacate_date"] is not None:
        note = " ".join(damage_note.split()) if damage_note else None
        estimate_url = whatsapp.deposit_estimate_link(
            phone=row["phone"],
            full_name=row["full_name"],
            property_name=row["property_name"],
            last_day=row["expected_vacate_date"],
            deposit_paise=deposit,
            exit_deduction_paise=exit_deduction,
            damage_paise=damage_paise,
            damage_note=note,
            rent_due_paise=pending + to_come,
            estimated_refund_paise=estimate,
            refund_if_rent_paid_paise=if_paid,
        )
    return SettlementPreview(
        deposit_held_paise=deposit,
        exit_deduction_paise=exit_deduction,
        pending_dues_paise=pending,
        suggested_net_refund_paise=net,
        rent_to_come_paise=to_come,
        damage_paise=damage_paise,
        estimated_refund_paise=estimate,
        refund_if_rent_paid_paise=if_paid,
        estimate_whatsapp_url=estimate_url,
    )


@router.post(
    "/stays/{stay_id}/settlement",
    response_model=SettlementCreated,
    status_code=201,
    responses={**_NOT_FOUND, 409: {"description": "Already settled"}, 422: {"description": "Not moved out yet"}},
)
def settle(stay_id: UUID, body: SettlementCreate, ctx: Org) -> SettlementCreated:
    """Owner only. Records the settlement with the preview's numbers plus any other deductions, and returns the
    public settlement link and a ready WhatsApp message. Final: it can't be changed afterwards."""
    with ctx.tx() as cur:
        require_owner(cur, "Only the owner can settle a deposit.")
        row = _preview(cur, stay_id)
        cur.execute(
            """INSERT INTO exit_settlements (org_id, property_id, stay_id, resident_id, deposit_paise,
                                             exit_deduction_paise, other_deductions_paise, other_deductions_note,
                                             pending_dues_paise, refund_method, refund_utr)
               VALUES (app.current_org_id(), %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               RETURNING id, net_refund_paise, public_token""",
            (
                row["property_id"],
                row["stay_id"],
                row["resident_id"],
                row["deposit_held_paise"],
                row["exit_deduction_paise"],
                body.other_deductions_paise,
                body.other_deductions_note if body.other_deductions_paise > 0 else None,
                row["pending_dues_paise"],
                body.refund_method,
                body.refund_utr,
            ),
        )
        settled = cur.fetchone()
        cur.execute(
            """SELECT r.full_name, r.phone, p.name AS property_name
                 FROM residents r JOIN properties p ON p.id = r.property_id WHERE r.id = %s""",
            (row["resident_id"],),
        )
        who = cur.fetchone()
    token = settled["public_token"]
    return SettlementCreated(
        id=settled["id"],
        net_refund_paise=settled["net_refund_paise"],
        public_token=token,
        settlement_url=whatsapp.document_url(token),
        whatsapp_url=whatsapp.settlement_link(
            phone=who["phone"], full_name=who["full_name"], property_name=who["property_name"], token=token
        ),
    )
