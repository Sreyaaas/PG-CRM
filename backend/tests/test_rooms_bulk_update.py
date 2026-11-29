"""Bulk edit of rooms: same change for several rooms of one building, all or nothing, owner only."""

import pytest
from conftest import BASE_RENT, World, api_client, as_user
from test_dashboard import _h

client = api_client()


@pytest.fixture
def w(world: World):
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    with as_user(world.owner, world.org) as cur:
        rooms = []
        for label in ("201", "202"):
            cur.execute(
                """INSERT INTO rooms (org_id, property_id, label, floor, sharing, is_ac)
                   VALUES (%s, %s, %s, 2, 1, false) RETURNING id""",
                (world.org, world.prop_a, label),
            )
            room = cur.fetchone()["id"]
            cur.execute(
                """INSERT INTO beds (org_id, property_id, room_id, label, base_rent_paise)
                   VALUES (%s, %s, %s, %s, %s)""",
                (world.org, world.prop_a, room, f"{label}-A", BASE_RENT),
            )
            rooms.append(str(room))
        cur.execute("SELECT room_id FROM beds WHERE id = %s", (world.bed_a1,))
        world.room_101 = str(cur.fetchone()["room_id"])
    world.rooms = rooms
    return world


def _url(w, prop=None):
    return f"/api/v1/properties/{prop or w.prop_a}/rooms/bulk-update"


def test_owner_changes_several_rooms_at_once(w):
    r = client.post(
        _url(w), json={"room_ids": w.rooms, "is_ac": True, "floor": 3, "bed_rent_paise": 9_000_00}, headers=w.owner_h
    )
    assert r.status_code == 200, r.text
    rooms = r.json()
    assert [x["label"] for x in rooms] == ["201", "202"]
    assert all(x["is_ac"] and x["floor"] == 3 for x in rooms)
    assert all(b["base_rent_paise"] == 9_000_00 for x in rooms for b in x["beds"])
    # Room 101 was not in the list: unchanged.
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT is_ac, floor FROM rooms WHERE id = %s", (w.room_101,))
        assert cur.fetchone() == {"is_ac": False, "floor": None}


def test_existing_residents_keep_their_rent(w):
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            """INSERT INTO stays (org_id, property_id, resident_id, bed_id, stay_type, status, rent_paise,
                                  check_in_date)
               VALUES (%s, %s, %s, %s, 'monthly', 'active', %s, app.today_ist()) RETURNING id""",
            (w.org, w.prop_a, w.resident_a, w.bed_a1, BASE_RENT),
        )
        stay = cur.fetchone()["id"]
    r = client.post(_url(w), json={"room_ids": [w.room_101], "bed_rent_paise": 12_000_00}, headers=w.owner_h)
    assert r.status_code == 200, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT rent_paise FROM stays WHERE id = %s", (stay,))
        assert cur.fetchone()["rent_paise"] == BASE_RENT


def test_all_or_nothing_when_a_room_is_from_another_building(w):
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            "INSERT INTO rooms (org_id, property_id, label, sharing) VALUES (%s, %s, 'B1', 1) RETURNING id",
            (w.org, w.prop_b),
        )
        other = str(cur.fetchone()["id"])
    r = client.post(_url(w), json={"room_ids": [*w.rooms, other], "is_ac": True}, headers=w.owner_h)
    assert r.status_code == 404, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT count(*) AS n FROM rooms WHERE id = ANY(%s) AND is_ac", (w.rooms,))
        assert cur.fetchone()["n"] == 0


def test_caretakers_cannot_bulk_edit(w):
    r = client.post(_url(w), json={"room_ids": w.rooms, "is_ac": True}, headers=w.ct_a_h)
    assert r.status_code == 403, r.text


def test_needs_something_to_change(w):
    r = client.post(_url(w), json={"room_ids": w.rooms}, headers=w.owner_h)
    assert r.status_code == 422, r.text
    r = client.post(_url(w), json={"room_ids": w.rooms, "is_ac": None}, headers=w.owner_h)
    assert r.status_code == 422, r.text
