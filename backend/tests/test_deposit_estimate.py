"""Deposit return estimate at notice time: the settlement preview of a stay on notice adds the rent still to come
until the last day, optional damage, and a wa.me message telling the resident what they should get back."""

import calendar
from datetime import date
from urllib.parse import unquote

import pytest
from conftest import BASE_RENT, World, as_user
from test_settlements import _h, _invoice, _pay, _stay, client


@pytest.fixture
def w(world: World):
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    with as_user(world.owner, world.org) as cur:
        cur.execute("SELECT app.today_ist() AS d")
        world.today = cur.fetchone()["d"]
    return world


def _month_end(d: date, months_ahead: int = 0) -> date:
    y, m = d.year + (d.month - 1 + months_ahead) // 12, (d.month - 1 + months_ahead) % 12 + 1
    return date(y, m, calendar.monthrange(y, m)[1])


def _notice(w, stay, last_day: date):
    r = client.post(
        f"/api/v1/stays/{stay}/notice",
        json={"notice_given_on": w.today.isoformat(), "expected_vacate_date": last_day.isoformat()},
        headers=w.owner_h,
    )
    assert r.status_code == 200, r.text


def _rent_invoice(w, stay, period_start: date):
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            """INSERT INTO invoices (org_id, property_id, resident_id, stay_id, kind, period_start, period_end,
                                     amount_paise, due_date)
               VALUES (%s, %s, %s, %s, 'rent', %s, %s, %s, %s) RETURNING id""",
            (w.org, w.prop_a, w.resident_a, stay, period_start, _month_end(period_start), BASE_RENT, period_start),
        )
        return str(cur.fetchone()["id"])


def test_estimate_counts_rent_to_come_and_damage(w):
    stay = _stay(w, vacated=False)
    dep = _invoice(w, stay, "deposit", 20_000_00)
    _pay(w, 20_000_00, invoice=dep)
    this_month = w.today.replace(day=1)
    _rent_invoice(w, stay, this_month)  # this month billed (and unpaid: a pending due)
    _notice(w, stay, _month_end(w.today, 1))  # leaves at the end of next month: next month still to come

    r = client.get(
        f"/api/v1/stays/{stay}/settlement-preview",
        params={"damage_paise": 500_00, "damage_note": "Broken chair"},
        headers=w.ct_a_h,  # the caretaker at the desk can send it too
    )
    assert r.status_code == 200, r.text
    p = r.json()
    exit_deduction = p["exit_deduction_paise"]
    assert p["pending_dues_paise"] == BASE_RENT
    assert p["rent_to_come_paise"] == BASE_RENT
    assert p["damage_paise"] == 500_00
    assert p["estimated_refund_paise"] == 20_000_00 - exit_deduction - 2 * BASE_RENT - 500_00
    assert p["refund_if_rent_paid_paise"] == 20_000_00 - exit_deduction - 500_00

    text = unquote(p["estimate_whatsapp_url"])
    assert "Deposit return estimate" in text
    assert "Damage (Broken chair): ₹500" in text
    assert "Rent still to pay: ₹20,000" in text
    assert "You will still owe" in text or "You get back" in text


def test_no_rent_to_come_once_billed_and_no_message_before_notice(w):
    stay = _stay(w, vacated=False)
    p = client.get(f"/api/v1/stays/{stay}/settlement-preview", headers=w.owner_h).json()
    assert p["rent_to_come_paise"] == 0  # no last day yet
    assert p["estimate_whatsapp_url"] is None

    _rent_invoice(w, stay, w.today.replace(day=1))
    _notice(w, stay, _month_end(w.today))
    p = client.get(f"/api/v1/stays/{stay}/settlement-preview", headers=w.owner_h).json()
    assert p["rent_to_come_paise"] == 0  # the last month is already invoiced
    assert p["damage_paise"] == 0
    assert p["estimate_whatsapp_url"].startswith("https://wa.me/91")
    assert "Damage" not in unquote(p["estimate_whatsapp_url"])


def test_moved_out_stay_has_no_rent_to_come(w):
    stay = _stay(w)  # vacated yesterday
    p = client.get(f"/api/v1/stays/{stay}/settlement-preview", headers=w.owner_h).json()
    assert p["rent_to_come_paise"] == 0
    assert p["estimate_whatsapp_url"] is None
    assert p["estimated_refund_paise"] == p["suggested_net_refund_paise"]


def test_damage_must_be_valid(w):
    stay = _stay(w, vacated=False)
    r = client.get(f"/api/v1/stays/{stay}/settlement-preview", params={"damage_paise": -1}, headers=w.owner_h)
    assert r.status_code == 422
