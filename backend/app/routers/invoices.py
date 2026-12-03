"""Invoices, dues and the resident ledger (BE-30).

Billing rules are decided (docs/PRODUCT.md, "Billing rules"): calendar months, due on the property's
rent_due_day, overdue the day after; the first month is pro-rata (created at check-in by BE-22). Invoices are
immutable (void-only), and invoice_no / created_by are set by the database. Dues are per resident:
non-void invoices minus non-void payments, plus the late fee worked out for today (app.late_fees_due).

Nobody has to press anything for the month's rent: every screen that shows money first calls ensure_month_bills,
which makes this month's rent bills from the date (a no-op once they exist).
"""

import calendar
from uuid import UUID

from fastapi import APIRouter, HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow

from app import billing, upi, whatsapp
from app.deps import Org, require_owner
from app.schemas import (
    DueRow,
    GenerateDueRequest,
    GenerateDueResult,
    Invoice,
    InvoiceUpi,
    LateFeeCancel,
    LateFeeDue,
    LedgerEntry,
    OneOffInvoiceCreate,
    PayTo,
    ResidentLedger,
    VoidRequest,
)

router = APIRouter(tags=["invoices"])

_NOT_FOUND = {404: {"description": "Not found"}}
INVOICE_SELECT = """
  SELECT i.id, i.invoice_no, i.kind::text AS kind, i.property_id, i.resident_id, i.stay_id, i.period_start,
         i.period_end, i.amount_paise, i.due_date, i.notes, i.created_by, i.created_at, i.voided_at, i.void_reason,
         i.public_token, r.full_name AS resident_name, r.phone AS resident_phone
    FROM invoices i
    JOIN residents r ON r.id = i.resident_id
"""


def invoice_out(row: dict) -> Invoice:
    """The invoice plus its public page and a ready wa.me message (BE-35 `invoice` template)."""
    phone, name, token = row.pop("resident_phone"), row.pop("resident_name"), row.pop("public_token")
    return Invoice(
        **row,
        invoice_url=whatsapp.document_url(token),
        whatsapp_url=whatsapp.invoice_link(
            phone=phone,
            full_name=name,
            invoice_no=row["invoice_no"],
            amount_paise=row["amount_paise"],
            due_date=row["due_date"],
            token=token,
        ),
    )


# Monthly rent for one calendar month. Eligible: monthly stays that are active or on notice, that checked in
# before the month (the check-in month is the pro-rata invoice from BE-22), and either
#   * the month starts on or before the last day (expected_vacate_date), or there is none, or
#   * the month has already started and the stay is still open: an overstay is billed as normal.
# So a December invoice generated in advance skips someone leaving on 30 Nov, but on 1 Dec, if they haven't been
# moved out, December is billed. The unique index uq_invoices_rent_period makes re-running a no-op.
_GENERATE = """
  INSERT INTO invoices (org_id, property_id, resident_id, stay_id, kind, period_start, period_end, amount_paise,
                        due_date)
  SELECT s.org_id, s.property_id, s.resident_id, s.id, 'rent', %(start)s, %(end)s, s.rent_paise,
         make_date(%(year)s, %(month)s, p.rent_due_day::int)
    FROM stays s
    JOIN properties p ON p.id = s.property_id
   WHERE s.stay_type = 'monthly'
     AND s.status IN ('active', 'on_notice')
     AND s.check_in_date < %(start)s
     AND (s.expected_vacate_date IS NULL OR %(start)s <= s.expected_vacate_date OR %(start)s <= app.today_ist())
     AND (%(property_id)s::uuid IS NULL OR s.property_id = %(property_id)s::uuid)
     -- Skip stays already billed, so a screen load doesn't spend invoice numbers on rows ON CONFLICT drops.
     AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.stay_id = s.id AND i.kind = 'rent' AND i.voided_at IS NULL
                        AND i.period_start = %(start)s)
  ON CONFLICT (stay_id, period_start) WHERE kind = 'rent' AND voided_at IS NULL DO NOTHING
  RETURNING id
"""


def _generate(cur: Cursor[DictRow], start, property_id: UUID | None = None) -> int:
    cur.execute(
        _GENERATE,
        {
            "start": start,
            "end": billing.month_end(start),
            "year": start.year,
            "month": start.month,
            "property_id": property_id,
        },
    )
    return len(cur.fetchall())


def ensure_month_bills(cur: Cursor[DictRow]) -> None:
    """This month's rent bills, from today's date (IST), for the buildings the caller can access. Called before
    anything that shows what people owe, so nobody has to press "Generate"."""
    cur.execute("SELECT app.today_ist() AS today")
    _generate(cur, billing.month_start(cur.fetchone()["today"]))


@router.post("/invoices/generate-due", response_model=GenerateDueResult)
def generate_due(body: GenerateDueRequest, ctx: Org) -> GenerateDueResult:
    """Create this month's (or `month`'s) rent invoices for every open monthly stay in the buildings the caller can
    access. Safe to run any number of times: a month already invoiced creates 0. The current month is also made
    automatically whenever dues, the home screen, residents or a ledger are read."""
    with ctx.tx() as cur:
        if body.month is None:
            cur.execute("SELECT app.today_ist() AS today")
            start = billing.month_start(cur.fetchone()["today"])
        else:
            start = billing.parse_month(body.month)
        created = _generate(cur, start, body.property_id)
    return GenerateDueResult(month=f"{start:%Y-%m}", created=created)


@router.post("/invoices", response_model=Invoice, status_code=201, responses=_NOT_FOUND)
def create_one_off(body: OneOffInvoiceCreate, ctx: Org) -> Invoice:
    """Owner only (the database also refuses caretakers' `other` invoices)."""
    with ctx.tx() as cur:
        require_owner(cur, "Only the owner can add a one-off charge.")
        cur.execute(
            """INSERT INTO invoices (org_id, property_id, resident_id, kind, amount_paise, due_date, notes)
               SELECT org_id, property_id, id, 'other', %s, %s, %s FROM residents WHERE id = %s
               RETURNING id""",
            (body.amount_paise, body.due_date, body.notes, body.resident_id),
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(404, "Resident not found")
        cur.execute(INVOICE_SELECT + " WHERE i.id = %s", (row["id"],))
        return invoice_out(cur.fetchone())


# Still due on one invoice: its amount minus the non-void payments logged against it (0 once voided).
INVOICE_UPI = """
  SELECT i.invoice_no, p.upi_vpa, p.upi_payee_name, p.upi_mcc,
         CASE WHEN i.voided_at IS NOT NULL THEN 0
              ELSE greatest(0, i.amount_paise - coalesce((SELECT sum(x.amount_paise) FROM payments x
                                                           WHERE x.invoice_id = i.id AND x.voided_at IS NULL), 0))
         END::bigint AS outstanding_paise
    FROM invoices i
    JOIN properties p ON p.id = i.property_id
   WHERE i.id = %s
"""


@router.get("/invoices/{invoice_id}/upi", response_model=InvoiceUpi, responses=_NOT_FOUND)
def invoice_upi(invoice_id: UUID, ctx: Org) -> InvoiceUpi:
    """The dynamic UPI payload for what is still due on this invoice, paid straight to the property's own UPI ID.
    Owner or a caretaker of the building (RLS)."""
    with ctx.tx() as cur:
        cur.execute(INVOICE_UPI, (invoice_id,))
        row = cur.fetchone()
    if row is None:
        raise HTTPException(404, "Invoice not found")
    return InvoiceUpi(
        upi_uri=upi.build_upi_uri(row, row["outstanding_paise"], row["invoice_no"]),
        amount_paise=row["outstanding_paise"],
    )


_DUES = """
  WITH billed AS (
    SELECT resident_id, amount_paise, due_date, created_at, id, public_token, kind,
           sum(amount_paise) OVER (PARTITION BY resident_id ORDER BY due_date, created_at, id) AS running
      FROM invoices WHERE voided_at IS NULL
  ),
  invoiced AS (SELECT resident_id, sum(amount_paise) AS total FROM billed GROUP BY resident_id),
  paid AS (SELECT resident_id, sum(amount_paise) AS total FROM payments WHERE voided_at IS NULL GROUP BY resident_id),
  owing AS (
    SELECT i.resident_id, i.total - coalesce(p.total, 0) AS outstanding, oldest.due_date AS oldest_due_date,
           oldest.public_token AS oldest_token,
           -- months of rent not fully paid: payments cover the oldest bills first
           (SELECT count(*) FROM billed b
             WHERE b.resident_id = i.resident_id AND b.kind = 'rent' AND b.running > coalesce(p.total, 0)
           )::int AS unpaid_months
      FROM invoiced i
      LEFT JOIN paid p ON p.resident_id = i.resident_id
      -- payments cover the oldest invoices first: the oldest one not fully covered
      LEFT JOIN LATERAL (SELECT b.due_date, b.public_token FROM billed b
                          WHERE b.resident_id = i.resident_id AND b.running > coalesce(p.total, 0)
                          ORDER BY b.due_date, b.created_at, b.id LIMIT 1) oldest ON true
  )
  SELECT r.id AS resident_id, r.full_name, r.phone, b.label AS bed_label,
         (o.outstanding + app.late_fee_total(r.id))::bigint AS outstanding_paise,
         app.late_fee_total(r.id) AS late_fee_paise, o.oldest_due_date, o.unpaid_months,
         greatest(0, app.today_ist() - o.oldest_due_date) AS days_overdue,
         pr.name AS property_name, o.oldest_token,
         pr.upi_vpa, pr.upi_payee_name, pr.upi_mcc, pr.fallback_upi_id
    FROM owing o
    JOIN residents r ON r.id = o.resident_id
    JOIN properties pr ON pr.id = r.property_id
    LEFT JOIN stays s ON s.resident_id = r.id AND s.status <> 'vacated'
    LEFT JOIN beds b ON b.id = s.bed_id
   WHERE o.outstanding > 0
     AND (%(property_id)s::uuid IS NULL OR r.property_id = %(property_id)s::uuid)
     AND (%(resident_id)s::uuid IS NULL OR r.id = %(resident_id)s::uuid)
   ORDER BY days_overdue DESC, o.outstanding DESC, r.full_name
"""


def _reminder_link(row: dict) -> str:
    """BE-35 `reminder`: what they owe in total, the oldest unpaid due date, and that invoice's page."""
    return whatsapp.reminder_link(
        phone=row["phone"],
        full_name=row["full_name"],
        outstanding_paise=row["outstanding_paise"],
        property_name=row["property_name"],
        due_date=row["oldest_due_date"],
        token=row["oldest_token"],
        upi_id=_upi_id(row),
    )


def _upi_id(row: dict) -> str | None:
    return row["fallback_upi_id"] or row["upi_vpa"]


def _pay_to(row: dict) -> PayTo:
    """The building's own UPI QR for everything this resident owes (late fee included): what the caretaker shows on
    their phone. The note names the bed and the resident so the owner can tell payments apart in the bank app."""
    note = " ".join(p for p in ("Rent", row["bed_label"], whatsapp.first_name(row["full_name"])) if p)
    return PayTo(
        upi_uri=upi.build_upi_uri(row, row["outstanding_paise"], note),
        upi_id=_upi_id(row),
        payee_name=row["upi_payee_name"],
    )


def _due_row(row: dict) -> DueRow:
    return DueRow(**row, whatsapp_url=_reminder_link(row), pay_to=_pay_to(row))


@router.get("/dues", response_model=list[DueRow])
def dues(ctx: Org, property_id: UUID | None = None) -> list[DueRow]:
    """Residents who owe money, most overdue first (RLS: caretakers see their buildings only)."""
    with ctx.tx() as cur:
        ensure_month_bills(cur)
        cur.execute(_DUES, {"property_id": property_id, "resident_id": None})
        return [_due_row(r) for r in cur.fetchall()]


_LEDGER = """
  SELECT due_date AS date, 0 AS ord, created_at, id, invoice_no AS reference, kind::text AS what,
         period_start, period_end, notes, amount_paise AS amount, voided_at IS NOT NULL AS voided
    FROM invoices WHERE resident_id = %(r)s
  UNION ALL
  SELECT (received_at AT TIME ZONE 'Asia/Kolkata')::date, 1, created_at, id,
         method::text || coalesce(' ' || utr_number, ''), method::text, NULL, NULL, notes, -amount_paise,
         voided_at IS NOT NULL
    FROM payments WHERE resident_id = %(r)s
  ORDER BY date, ord, created_at, id
"""
_METHOD = {"cash": "Cash", "upi": "UPI", "bank_transfer": "Bank transfer"}


def _describe(row: dict) -> str:
    if row["ord"] == 1:
        return f"Payment ({_METHOD.get(row['what'], row['what'])})"
    if row["what"] == "rent" and row["period_start"]:
        start, end = row["period_start"], row["period_end"]
        whole = start.day == 1 and end and end.day == calendar.monthrange(end.year, end.month)[1]
        return f"Rent, {start:%B %Y}" if whole else f"Rent, {start:%d %b} to {end:%d %b %Y}"
    label = {
        "short_term": "Short stay",
        "deposit": "Security deposit",
        "maintenance_charge": "Maintenance charge",
        "exit_deduction": "Exit deduction",
        "late_fee": row["notes"] or "Late fee",
        "other": row["notes"] or "Other charge",
    }.get(row["what"], row["what"])
    return label


def _ledger(cur: Cursor[DictRow], resident_id: UUID) -> ResidentLedger | None:
    cur.execute("SELECT id, full_name FROM residents WHERE id = %s", (resident_id,))
    resident = cur.fetchone()
    if resident is None:
        return None
    cur.execute(_LEDGER, {"r": resident_id})
    balance, entries = 0, []
    for row in cur.fetchall():
        if not row["voided"]:
            balance += row["amount"]
        entries.append(
            LedgerEntry(
                entry_date=row["date"],
                type="invoice" if row["ord"] == 0 else "payment",
                id=row["id"],
                reference=row["reference"],
                description=_describe(row),
                amount_paise=row["amount"],
                voided=row["voided"],
                balance_paise=balance,
            )
        )
    cur.execute(
        """SELECT d.invoice_id, i.invoice_no, d.days_late, d.fee_paise
             FROM app.late_fees_due(%s) d JOIN invoices i ON i.id = d.invoice_id ORDER BY i.due_date""",
        (resident_id,),
    )
    late_fees = [LateFeeDue(**r) for r in cur.fetchall()]
    cur.execute(_DUES, {"property_id": None, "resident_id": resident_id})
    due = cur.fetchone()
    return ResidentLedger(
        resident_id=resident["id"],
        full_name=resident["full_name"],
        outstanding_paise=balance + sum(f.fee_paise for f in late_fees),
        late_fees=late_fees,
        entries=entries,
        whatsapp_url=_reminder_link(due) if due else None,
        pay_to=_pay_to(due) if due else None,
    )


@router.get("/residents/{resident_id}/ledger", response_model=ResidentLedger, responses=_NOT_FOUND)
def resident_ledger(resident_id: UUID, ctx: Org) -> ResidentLedger:
    """Invoices and payments, oldest first, with the running balance (void entries listed but not counted)."""
    with ctx.tx() as cur:
        ensure_month_bills(cur)
        ledger = _ledger(cur, resident_id)
    if ledger is None:
        raise HTTPException(404, "Resident not found")
    return ledger


# ---- Void (BE-44) -------------------------------------------------------------------------------------------------


@router.post("/invoices/{invoice_id}/void", response_model=Invoice, responses=_NOT_FOUND)
def void_invoice(invoice_id: UUID, body: VoidRequest, ctx: Org) -> Invoice:
    """Owner only. Final: a void invoice can't be changed or un-voided (409). `app.invoices_guard` records who and
    when; the invoice drops out of dues and the ledger balance."""
    with ctx.tx() as cur:
        require_owner(cur, "Only the owner can void an invoice.")
        cur.execute(
            "UPDATE invoices SET voided_at = now(), void_reason = %s WHERE id = %s RETURNING id",
            (body.reason, invoice_id),
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(404, "Invoice not found")
        cur.execute(INVOICE_SELECT + " WHERE i.id = %s", (row["id"],))
        return invoice_out(cur.fetchone())


@router.post("/invoices/{invoice_id}/cancel-late-fee", response_model=Invoice, responses=_NOT_FOUND)
def cancel_late_fee(invoice_id: UUID, body: LateFeeCancel, ctx: Org) -> Invoice:
    """Owner only. No late fee is charged for this rent bill, now or later. Once per bill, with a reason; the
    database refuses anything but a rent bill (422) and anyone but the owner (403)."""
    with ctx.tx() as cur:
        require_owner(cur, "Only the owner can cancel a late fee.")
        cur.execute(
            "UPDATE invoices SET late_fee_waived_at = now(), late_fee_waive_reason = %s WHERE id = %s RETURNING id",
            (body.reason, invoice_id),
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(404, "Invoice not found")
        cur.execute(INVOICE_SELECT + " WHERE i.id = %s", (row["id"],))
        return invoice_out(cur.fetchone())
