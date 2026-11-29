"""Bed allocation edge cases: approving a check-in onto the wrong bed must fail cleanly and change nothing."""

from datetime import timedelta

import pytest
from conftest import World, as_user
from test_onboarding_queue import DEPOSIT, MAINTENANCE, _h, approve, client, submit, today


@pytest.fixture
def w(world: World):
    """Same set-up as test_onboarding_queue: joining charges on building A and one pending request."""
    with as_user(world.owner, world.org) as cur:
        cur.execute(
            "UPDATE properties SET security_deposit_paise = %s, maintenance_charge_paise = %s WHERE id = %s",
            (DEPOSIT, MAINTENANCE, world.prop_a),
        )
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    world.req = submit(world)
    return world


def _req_status(w, req) -> str:
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT status::text AS s FROM onboarding_requests WHERE id = %s", (req,))
        return cur.fetchone()["s"]


def _other_building_bed(w) -> str:
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            "INSERT INTO rooms (org_id, property_id, label, sharing) VALUES (%s, %s, 'B1', 1) RETURNING id",
            (w.org, w.prop_b),
        )
        room = cur.fetchone()["id"]
        cur.execute(
            """INSERT INTO beds (org_id, property_id, room_id, label, base_rent_paise)
               VALUES (%s, %s, %s, 'B1-A', 500000) RETURNING id""",
            (w.org, w.prop_b, room),
        )
        return str(cur.fetchone()["id"])


def test_bed_from_another_building_is_rejected(w):
    r = approve(w, w.owner_h, bed_id=_other_building_bed(w))
    assert r.status_code in (404, 409, 422), r.text
    assert "error" in r.json()
    assert _req_status(w, w.req) == "pending"


def test_deactivated_bed_is_rejected(w):
    with as_user(w.owner, w.org) as cur:
        cur.execute("UPDATE beds SET is_active = false WHERE id = %s", (w.bed_a1,))
    r = approve(w, w.owner_h)
    assert r.status_code == 422, r.text
    assert "switched off" in r.json()["error"]["message"]
    assert _req_status(w, w.req) == "pending"


def test_taken_bed_gives_a_clear_conflict_and_keeps_the_request(w):
    assert approve(w, w.owner_h).status_code == 201
    second = submit(w)
    r = approve(w, w.owner_h, request_id=second)
    assert r.status_code == 409, r.text
    assert "bed" in r.json()["error"]["message"].lower()
    assert _req_status(w, second) == "pending"


def test_same_day_short_stay_is_charged_one_night(w):
    """billing.short_term_nights: at least one night (day use), never a zero invoice."""
    d = today(w)
    r = approve(
        w, w.owner_h, stay_type="short_term", rent_paise=80000, deposit_paise=0, expected_vacate_date=d.isoformat()
    )
    assert r.status_code == 201, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            "SELECT amount_paise FROM invoices WHERE stay_id = %s AND kind = 'short_term'", (r.json()["stay_id"],)
        )
        assert cur.fetchone()["amount_paise"] == 80000


def test_discount_for_another_bed_is_rejected(w):
    with as_user(w.caretaker_a, w.org) as cur:
        cur.execute(
            """INSERT INTO discount_requests (org_id, property_id, bed_id, requested_rent_paise, reason, requested_by)
               VALUES (%s, %s, %s, 100000, 'long stay', %s) RETURNING id""",
            (w.org, w.prop_a, w.bed_a2, w.caretaker_a),
        )
        disc = cur.fetchone()["id"]
    with as_user(w.owner, w.org) as cur:
        cur.execute("UPDATE discount_requests SET status = 'approved' WHERE id = %s", (disc,))
    r = approve(w, w.ct_a_h, rent_paise=100000, discount_request_id=str(disc))
    assert r.status_code == 403, r.text
    assert _req_status(w, w.req) == "pending"


def test_room_with_residents_cannot_be_deactivated(w):
    assert approve(w, w.owner_h).status_code == 201
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT room_id FROM beds WHERE id = %s", (w.bed_a1,))
        room = cur.fetchone()["room_id"]
    r = client.patch(f"/api/v1/rooms/{room}", json={"is_active": False}, headers=w.owner_h)
    assert r.status_code in (409, 422), r.text


def test_future_check_in_reserves_the_bed(w):
    d = today(w) + timedelta(days=3)
    r = approve(w, w.ct_a_h, check_in_date=d.isoformat())
    assert r.status_code == 201, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT status::text AS s FROM beds WHERE id = %s", (w.bed_a1,))
        assert cur.fetchone()["s"] == "reserved"
