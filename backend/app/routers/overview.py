"""Residents list and the home report: the screens people open most, each in one request.

RLS decides what each caller sees (caretakers: their assigned buildings only); these queries never filter by role.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.deps import Org
from app.routers.invoices import _DUES, ensure_month_bills
from app.schemas import HomeBeds, HomeReport, ResidentListRow, ResidentListStatus, SetupStep

router = APIRouter(tags=["overview"])

MOVING_OUT_DAYS = 14

_RESIDENTS = """
  WITH inv AS (SELECT resident_id, sum(amount_paise) AS t FROM invoices WHERE voided_at IS NULL GROUP BY resident_id),
       paid AS (SELECT resident_id, sum(amount_paise) AS t FROM payments WHERE voided_at IS NULL GROUP BY resident_id)
  SELECT r.id, r.full_name, r.phone, r.property_id, p.name AS property_name,
         s.id AS stay_id, s.status::text AS stay_status, s.stay_type::text AS stay_type,
         rm.label AS room_label, b.label AS bed_label, s.rent_paise, s.check_in_date, s.expected_vacate_date,
         (greatest(coalesce(inv.t, 0) - coalesce(paid.t, 0), 0) + app.late_fee_total(r.id))::bigint AS outstanding_paise
    FROM residents r
    JOIN properties p ON p.id = r.property_id
    LEFT JOIN LATERAL (SELECT * FROM stays st WHERE st.resident_id = r.id AND st.status <> 'vacated'
                        ORDER BY st.check_in_date DESC, st.created_at DESC LIMIT 1) s ON true
    LEFT JOIN beds b ON b.id = s.bed_id
    LEFT JOIN rooms rm ON rm.id = b.room_id
    LEFT JOIN inv ON inv.resident_id = r.id
    LEFT JOIN paid ON paid.resident_id = r.id
   WHERE (%(property_id)s::uuid IS NULL OR r.property_id = %(property_id)s::uuid)
     AND CASE %(status)s
           WHEN 'current' THEN s.id IS NOT NULL
           WHEN 'on_notice' THEN s.status = 'on_notice'
           WHEN 'moved_out' THEN s.id IS NULL
           ELSE true
         END
     AND NOT EXISTS (
           -- Every word typed must match something: "sid jain", "102 sid", or 4+ digits of the phone.
           SELECT 1 FROM unnest(%(words)s::text[]) AS w(pat)
            WHERE NOT (r.full_name ILIKE w.pat ESCAPE '\\'
                       OR coalesce(rm.label ILIKE w.pat ESCAPE '\\', false)  -- moved out: no room or bed
                       OR coalesce(b.label ILIKE w.pat ESCAPE '\\', false)
                       OR (length(regexp_replace(w.pat, '\\D', '', 'g')) >= 4
                           AND regexp_replace(r.phone, '\\D', '', 'g')
                               LIKE '%%' || regexp_replace(w.pat, '\\D', '', 'g') || '%%')))
   ORDER BY
     -- When searching, closest names first: the name starts with the first word typed, then a word in it does.
     CASE WHEN %(prefix)s::text IS NULL THEN 0
          WHEN r.full_name ILIKE %(prefix)s ESCAPE '\\' THEN 0
          WHEN r.full_name ILIKE '%% ' || %(prefix)s ESCAPE '\\' THEN 1
          ELSE 2 END,
     p.name, rm.label NULLS LAST, b.label NULLS LAST, r.full_name, r.id
   LIMIT %(limit)s
"""


def _escape(q: str) -> str:
    return q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _search_params(q: str | None) -> dict:
    """The words of the search as LIKE patterns (wildcards the user types match literally), plus a prefix pattern
    that ranks names starting with the first word typed first."""
    q = " ".join((q or "").split())
    if not q:
        return {"words": [], "prefix": None}
    words = q.split(" ")
    return {"words": [f"%{_escape(w)}%" for w in words], "prefix": f"{_escape(words[0])}%"}


@router.get("/residents", response_model=list[ResidentListRow])
def list_residents(
    ctx: Org,
    q: Annotated[
        str | None,
        Query(max_length=80, description="Words of a name, room or bed, or 4+ phone digits; every word must match"),
    ] = None,
    property_id: UUID | None = None,
    status: Annotated[ResidentListStatus, Query(description="Default: everyone with an open stay")] = "current",
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
) -> list[ResidentListRow]:
    """Residents with their current bed and what they owe, sorted by building, room and bed."""
    with ctx.tx() as cur:
        ensure_month_bills(cur)
        cur.execute(_RESIDENTS, {"property_id": property_id, "status": status, "limit": limit, **_search_params(q)})
        return [ResidentListRow(**r) for r in cur.fetchall()]


_HOME = f"""
  WITH d AS ({_DUES})
  SELECT
    (SELECT count(*) FROM beds WHERE is_active) AS beds_total,
    (SELECT count(*) FROM beds WHERE is_active AND status = 'vacant') AS beds_vacant,
    (SELECT count(*) FROM beds WHERE is_active AND status = 'reserved') AS beds_reserved,
    (SELECT count(*) FROM beds WHERE is_active AND status = 'occupied') AS beds_occupied,
    (SELECT count(*) FROM beds WHERE is_active AND status = 'on_notice') AS beds_on_notice,
    (SELECT count(*) FROM onboarding_requests WHERE status = 'pending') AS pending_checkins,
    (SELECT count(*) FROM d) AS dues_count,
    (SELECT coalesce(sum(outstanding_paise), 0) FROM d) AS dues_paise,
    (SELECT count(*) FROM d WHERE days_overdue > 0) AS overdue_count,
    (SELECT coalesce(sum(outstanding_paise), 0) FROM d WHERE days_overdue > 0) AS overdue_paise,
    (SELECT count(*) FROM complaints WHERE status <> 'resolved') AS open_complaints,
    (SELECT count(*) FROM stays WHERE status = 'on_notice' AND actual_vacate_date IS NULL
        AND expected_vacate_date <= app.today_ist() + {MOVING_OUT_DAYS}) AS moving_out_soon,
    (SELECT count(*) FROM discount_requests WHERE status = 'pending') AS pending_discounts,
    (SELECT coalesce(sum(in_hand_paise), 0) FROM api.cash_balances()) AS cash_in_hand_paise,
    app.is_owner() AS is_owner,
    EXISTS (SELECT 1 FROM properties) AS has_property,
    EXISTS (SELECT 1 FROM beds WHERE is_active) AS has_beds,
    EXISTS (SELECT 1 FROM properties WHERE upi_vpa IS NOT NULL) AS has_upi,
    EXISTS (SELECT 1 FROM residents) AS has_resident,
    EXISTS (SELECT 1 FROM organization_members WHERE org_id = app.current_org_id() AND role = 'caretaker')
      AS has_caretaker
"""


@router.get("/home", response_model=HomeReport)
def home(ctx: Org) -> HomeReport:
    """Owner or caretaker. The figures on the home screen, scoped to the caller's buildings, plus the owner's
    first-run checklist."""
    with ctx.tx() as cur:
        ensure_month_bills(cur)
        cur.execute(_HOME, {"property_id": None, "resident_id": None})
        r = cur.fetchone()
    setup = None
    if r["is_owner"]:
        setup = [
            SetupStep(key="property", label="Add your first building", done=r["has_property"], optional=False),
            SetupStep(key="rooms", label="Add rooms and beds", done=r["has_beds"], optional=False),
            SetupStep(key="upi", label="Connect your UPI QR", done=r["has_upi"], optional=False),
            SetupStep(key="resident", label="Check in your first resident", done=r["has_resident"], optional=False),
            SetupStep(key="caretaker", label="Add a caretaker", done=r["has_caretaker"], optional=True),
        ]
    return HomeReport(
        role="owner" if r["is_owner"] else "caretaker",
        beds=HomeBeds(
            total=r["beds_total"],
            vacant=r["beds_vacant"],
            reserved=r["beds_reserved"],
            occupied=r["beds_occupied"],
            on_notice=r["beds_on_notice"],
        ),
        pending_checkins=r["pending_checkins"],
        dues_count=r["dues_count"],
        dues_paise=r["dues_paise"],
        overdue_count=r["overdue_count"],
        overdue_paise=r["overdue_paise"],
        open_complaints=r["open_complaints"],
        moving_out_soon=r["moving_out_soon"],
        pending_discounts=r["pending_discounts"],
        cash_in_hand_paise=r["cash_in_hand_paise"],
        setup=setup,
    )
