"""Discount requests linked to their check-in, and Web Push notifications for discount events."""

import pytest
from conftest import World, as_user
from test_discounts import DISCOUNTED, _decide, _h, _request, client
from test_onboarding_queue import submit

from app import push

EP_OWNER = "https://push.example.com/owner-device"
EP_CT = "https://push.example.com/caretaker-device"


@pytest.fixture
def w(world: World):
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    world.ct_b_h = _h(world.caretaker_b, world.org)
    return world


@pytest.fixture
def sent(monkeypatch):
    """Push 'configured', and every send captured instead of going to a real push service."""
    calls: list[tuple[list[str], dict]] = []
    monkeypatch.setattr(push, "enabled", lambda: True)
    monkeypatch.setattr(
        push,
        "send",
        lambda targets, payload, forget=None: calls.append(([t["endpoint"] for t in targets], payload)) or len(targets),
    )
    return calls


def _subscribe(headers, endpoint):
    r = client.post(
        "/api/v1/push/subscriptions", json={"endpoint": endpoint, "keys": {"p256dh": "k", "auth": "a"}}, headers=headers
    )
    assert r.status_code == 204, r.text


def test_discount_is_linked_to_its_check_in_and_returned(w):
    req = submit(w)
    r = _request(w, onboarding_request_id=req, resident_id=None)
    assert r.status_code == 201, r.text
    assert r.json()["onboarding_request_id"] == req
    listed = client.get("/api/v1/discount-requests", headers=w.ct_a_h).json()
    assert listed[0]["onboarding_request_id"] == req


def test_link_must_be_a_check_in_of_the_same_building(w):
    other = submit(w, prop=w.prop_b)
    r = _request(w, onboarding_request_id=other, resident_id=None)
    assert r.status_code == 422, r.text


def test_owners_are_notified_of_a_request_and_the_caretaker_of_the_decision(w, sent):
    _subscribe(w.owner_h, EP_OWNER)
    _subscribe(w.ct_a_h, EP_CT)
    req = submit(w)

    d = _request(w, onboarding_request_id=req, resident_id=None).json()
    endpoints, payload = sent[-1]
    assert endpoints == [EP_OWNER]
    assert payload["url"] == "/owner/approvals"
    assert "₹9,000" in payload["body"] and "101-A" in payload["body"]

    assert _decide(w, d["id"]).status_code == 200
    endpoints, payload = sent[-1]
    assert endpoints == [EP_CT]
    assert payload["title"] == "Discount approved"
    assert payload["url"] == f"/caretaker/check-ins/{req}"
    assert DISCOUNTED  # amount in the body is the requested one
    assert "₹9,000" in payload["body"]


def test_rejection_carries_the_owner_note(w, sent):
    _subscribe(w.ct_a_h, EP_CT)
    d = _request(w).json()
    assert _decide(w, d["id"], decision="rejected", note="Too low for this room").status_code == 200
    _, payload = sent[-1]
    assert payload["title"] == "Discount rejected"
    assert "Too low for this room" in payload["body"]


def test_devices_are_private_and_targets_come_only_from_the_database(w):
    _subscribe(w.owner_h, EP_OWNER)
    _subscribe(w.ct_a_h, EP_CT)
    with as_user(w.caretaker_a, w.org) as cur:
        cur.execute("SELECT endpoint FROM push_subscriptions")
        assert [r["endpoint"] for r in cur.fetchall()] == [EP_CT]  # never the owner's device
    d = _request(w).json()
    with as_user(w.caretaker_a, w.org) as cur:  # a caretaker can't ask for the "decided" audience
        cur.execute("SELECT * FROM api.push_targets_for_discount(%s, 'decided')", (d["id"],))
        assert cur.fetchall() == []
    with as_user(w.caretaker_b, w.org) as cur:  # nor for a request someone else made
        cur.execute("SELECT * FROM api.push_targets_for_discount(%s, 'requested')", (d["id"],))
        assert cur.fetchall() == []


def test_a_device_moves_to_whoever_signs_in_on_it_and_can_be_removed(w):
    _subscribe(w.ct_a_h, EP_CT)
    _subscribe(w.ct_b_h, EP_CT)  # shared desk phone, next caretaker turned notifications on
    with as_user(w.caretaker_a, w.org) as cur:
        cur.execute("SELECT count(*) AS n FROM push_subscriptions")
        assert cur.fetchone()["n"] == 0
    r = client.post("/api/v1/push/subscriptions/remove", json={"endpoint": EP_CT}, headers=w.ct_b_h)
    assert r.status_code == 204
    with as_user(w.caretaker_b, w.org) as cur:
        cur.execute("SELECT count(*) AS n FROM push_subscriptions")
        assert cur.fetchone()["n"] == 0


def test_config_gives_the_public_key_only_when_push_is_set_up(w, monkeypatch):
    from app.config import get_settings

    s = get_settings()
    monkeypatch.setattr(s, "vapid_public_key", "PUBLIC")
    monkeypatch.setattr(s, "vapid_private_key", None)
    assert client.get("/api/v1/push/config", headers=w.ct_a_h).json() == {"public_key": None}
    monkeypatch.setattr(s, "vapid_private_key", "PRIVATE")
    assert client.get("/api/v1/push/config", headers=w.ct_a_h).json() == {"public_key": "PUBLIC"}


def test_test_notification_goes_only_to_your_own_devices(w, sent):
    _subscribe(w.owner_h, EP_OWNER)
    _subscribe(w.ct_a_h, EP_CT)
    r = client.post("/api/v1/push/test", headers=w.ct_a_h)
    assert r.status_code == 200, r.text
    assert r.json() == {"devices": 1, "sent": 1}
    assert sent == [([EP_CT], sent[0][1])]  # the caretaker's phone only, never the owner's
    assert sent[0][1]["tag"] == "test"


def test_test_notification_says_when_push_is_not_set_up(w, monkeypatch):
    monkeypatch.setattr(push, "enabled", lambda: False)
    r = client.post("/api/v1/push/test", headers=w.owner_h)
    assert r.status_code == 409
    assert "set up" in r.text
