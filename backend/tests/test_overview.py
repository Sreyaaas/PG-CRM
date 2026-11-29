"""Org-wide bed board, residents list and the home report (UX redesign)."""

from datetime import timedelta

import pytest
from conftest import World, api_client, as_user
from test_dashboard import _bed, _h, _notice, _resident, _stay, _today

client = api_client()


@pytest.fixture
def w(world: World):
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    world.ct_b_h = _h(world.caretaker_b, world.org)
    return world


def test_org_bed_board_returns_every_visible_building_in_one_request(w):
    r = client.get("/api/v1/bed-board", headers=w.owner_h)
    assert r.status_code == 200, r.text
    props = {p["name"]: p for p in r.json()["properties"]}
    assert set(props) == {"Sunrise HSR", "Lakeview BTM"}
    assert [b["label"] for b in props["Sunrise HSR"]["rooms"][0]["beds"]] == ["101-A", "101-B"]
    assert props["Lakeview BTM"]["rooms"] == []

    # Same shape as the per-property board.
    single = client.get(f"/api/v1/properties/{w.prop_a}/bed-board", headers=w.owner_h).json()
    assert single["rooms"] == props["Sunrise HSR"]["rooms"]


def test_org_bed_board_is_scoped_by_rls_for_caretakers(w):
    r = client.get("/api/v1/bed-board", headers=w.ct_b_h)
    assert [p["name"] for p in r.json()["properties"]] == ["Lakeview BTM"]
    r = client.get("/api/v1/bed-board", params={"property_id": str(w.prop_a)}, headers=w.ct_b_h)
    assert r.json()["properties"] == []


def test_residents_list_filters_searches_and_scopes(w):
    _stay(w, w.prop_a, w.bed_a1, w.resident_a)
    other_bed = _bed(w, w.prop_b, "G1-A")
    priya = _resident(w, w.prop_b, "Priya_Shah")
    stay = _stay(w, w.prop_b, other_bed, priya)
    _notice(w, stay, _today(w) + timedelta(days=10))
    gone = _resident(w, w.prop_a, "Old Tenant")

    r = client.get("/api/v1/residents", headers=w.owner_h)
    assert r.status_code == 200, r.text
    rows = {x["full_name"]: x for x in r.json()}
    assert set(rows) == {"Anika Rao", "Priya_Shah"}  # default: open stays only
    assert rows["Anika Rao"]["bed_label"] == "101-A"
    assert rows["Anika Rao"]["room_label"] == "101"
    assert rows["Priya_Shah"]["stay_status"] == "on_notice"
    assert "id_doc_number" not in rows["Anika Rao"]

    def names(**params):
        res = client.get("/api/v1/residents", params=params, headers=w.owner_h)
        assert res.status_code == 200, res.text
        return {x["full_name"] for x in res.json()}

    assert names(status="on_notice") == {"Priya_Shah"}
    assert names(status="moved_out") == {"Old Tenant"}
    assert names(status="all") == {"Anika Rao", "Priya_Shah", "Old Tenant"}
    assert names(q="anika") == {"Anika Rao"}
    assert names(q="101-a") == {"Anika Rao"}
    assert names(q="G1") == {"Priya_Shah"}
    assert names(q="_", status="all") == {"Priya_Shah"}  # LIKE wildcards are matched literally
    assert names(property_id=str(w.prop_b)) == {"Priya_Shah"}
    assert str(gone)

    ct = client.get("/api/v1/residents", params={"status": "all"}, headers=w.ct_b_h).json()
    assert {x["full_name"] for x in ct} == {"Priya_Shah"}


def test_residents_search_matches_every_word_phone_digits_and_ranks_names(w):
    sid = _resident(w, w.prop_a, "Siddharth Jain")
    _stay(w, w.prop_a, w.bed_a1, sid)
    _resident(w, w.prop_a, "Jaideep Sid")  # moved out (no stay)
    with as_user(w.owner, w.org) as cur:
        cur.execute("UPDATE residents SET phone = '9845012345' WHERE id = %s", (sid,))

    def names(q, status="all"):
        res = client.get("/api/v1/residents", params={"q": q, "status": status}, headers=w.owner_h)
        assert res.status_code == 200, res.text
        return [x["full_name"] for x in res.json()]

    assert names("sid") == ["Siddharth Jain", "Jaideep Sid"]  # name starting with it ranks above a later word
    assert names("sid jain") == ["Siddharth Jain"]  # every word must match
    assert names("jain 101") == ["Siddharth Jain"]  # a name word plus the room
    assert names("12345") == ["Siddharth Jain"]  # last digits of the phone
    assert names("98450 12345") == ["Siddharth Jain"]  # phone typed with a space
    assert "Siddharth Jain" not in names("123")  # under 4 digits never matches a phone
    assert names("jaideep", status="current") == []  # moved out
    assert names("sid xyz") == []


def test_home_report_counts_and_owner_setup(w):
    stay = _stay(w, w.prop_a, w.bed_a1, w.resident_a)
    _notice(w, stay, _today(w) + timedelta(days=5))

    r = client.get("/api/v1/home", headers=w.owner_h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["role"] == "owner"
    assert body["beds"] == {"total": 2, "vacant": 1, "reserved": 0, "occupied": 0, "on_notice": 1}
    assert body["moving_out_soon"] == 1
    steps = {s["key"]: s for s in body["setup"]}
    assert steps["property"]["done"] and steps["rooms"]["done"] and steps["resident"]["done"]
    assert steps["caretaker"]["done"] and steps["caretaker"]["optional"]
    assert steps["upi"]["done"] is False

    dues = client.get("/api/v1/dues", headers=w.owner_h).json()
    assert body["dues_count"] == len(dues)
    assert body["overdue_count"] == len([d for d in dues if d["days_overdue"] > 0])


def test_home_report_for_caretaker_is_scoped_and_has_no_setup(w):
    _stay(w, w.prop_a, w.bed_a1, w.resident_a)
    body = client.get("/api/v1/home", headers=w.ct_b_h).json()
    assert body["role"] == "caretaker"
    assert body["setup"] is None
    assert body["beds"]["total"] == 0  # building B has no beds; building A is not theirs
    body_a = client.get("/api/v1/home", headers=w.ct_a_h).json()
    assert body_a["beds"]["occupied"] == 1
