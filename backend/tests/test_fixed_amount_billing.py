"""Fixed-amount billing (docs/PRODUCT.md, "Billing rules"): every charge is fixed at check-in, so a caretaker's
payment is exactly what the tenant owes; this month's rent is billed from the date, with nobody pressing anything;
the owner's late fee per building is worked out from the date and billed when the tenant pays; only the owner can
cancel a late fee; and the owner can require their own approval for every new tenant.

Dates are relative to today (IST), so the tests hold on any day.
"""

from datetime import date, timedelta

import pytest
from conftest import BASE_RENT, World, api_client, as_user, raises_sqlstate, rand_utr

from app import billing
from app.security import create_access_token

client = api_client(bill_first=False)  # these tests are about the amount rule itself


def _h(user, org) -> dict:
    return {"Authorization": f"Bearer {create_access_token(user)[0]}", "X-Org-Id": str(org)}


@pytest.fixture
def w(world: World):
    world.owner_h = _h(world.owner, world.org)
    world.ct_a_h = _h(world.caretaker_a, world.org)
    with as_user(world.owner, world.org) as cur:
        cur.execute("SELECT app.today_ist() AS d")
        world.today = cur.fetchone()["d"]
    return world


def _bill(w, kind="rent", amount=8_000_00, due: date | None = None, resident=None) -> dict:
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            """INSERT INTO invoices (org_id, property_id, resident_id, kind, amount_paise, due_date, notes)
               VALUES (%s, %s, %s, %s, %s, %s, 'Test') RETURNING id, invoice_no""",
            (w.org, w.prop_a, resident or w.resident_a, kind, amount, due or w.today),
        )
        return cur.fetchone()


def _late_fee(w, mode: str, paise: int, cap: int | None = None) -> None:
    r = client.patch(
        f"/api/v1/properties/{w.prop_a}",
        json={"late_fee_mode": mode, "late_fee_paise": paise, "late_fee_cap_paise": cap},
        headers=w.owner_h,
    )
    assert r.status_code == 200, r.text
    assert (r.json()["late_fee_mode"], r.json()["late_fee_paise"], r.json()["late_fee_cap_paise"]) == (mode, paise, cap)


def _due(w) -> dict | None:
    rows = client.get("/api/v1/dues", headers=w.owner_h).json()
    return next((d for d in rows if d["resident_id"] == str(w.resident_a)), None)


def _pay(w, amount: int, headers=None):
    return client.post(
        "/api/v1/payments",
        json={"resident_id": str(w.resident_a), "amount_paise": amount, "method": "cash"},
        headers=headers or w.ct_a_h,
    )


# ---- A caretaker collects exactly what is owed --------------------------------------------------------------------


def test_caretaker_payment_must_be_exactly_what_is_owed(w):
    assert _pay(w, 8_000_00).json()["error"]["message"] == "Nothing is owed by this resident"
    _bill(w, "deposit", 10_000_00)
    _bill(w, "rent", 8_000_00)
    for wrong in (8_000_00, 10_000_00, 18_000_01, 20_000_00):  # part of it, or more
        r = _pay(w, wrong)
        assert r.status_code == 422
        assert r.json()["error"]["message"] == "The amount owed has changed. Refresh and try again"
    assert _pay(w, 18_000_00).status_code == 201
    assert _due(w) is None


def test_owner_may_record_a_different_amount(w):
    """The owner's screens never ask for an amount either, but can fix a tenant's UPI transfer that was a rupee off."""
    _bill(w, "rent", 8_000_00)
    assert _pay(w, 7_999_00, headers=w.owner_h).status_code == 201
    assert _due(w)["outstanding_paise"] == 1_00


def test_the_rule_holds_straight_in_the_database(w):
    _bill(w, "rent", 8_000_00)
    with raises_sqlstate("PC003"), as_user(w.caretaker_a, w.org) as cur:
        cur.execute(
            """INSERT INTO payments (org_id, property_id, resident_id, amount_paise, method)
               VALUES (%s, %s, %s, 5_000_00, 'cash')""",
            (w.org, w.prop_a, w.resident_a),
        )


# ---- This month's rent is billed from the date ----------------------------------------------------------------------


def _stay_since_last_month(w, rent=BASE_RENT) -> str:
    last_month = billing.month_start(billing.month_start(w.today) - timedelta(days=1))
    with as_user(w.owner, w.org) as cur:  # owners may backdate
        cur.execute(
            """INSERT INTO stays (org_id, property_id, resident_id, bed_id, stay_type, rent_paise, check_in_date)
               VALUES (%s, %s, %s, %s, 'monthly', %s, %s) RETURNING id""",
            (w.org, w.prop_a, w.resident_a, w.bed_a1, rent, last_month),
        )
        return cur.fetchone()["id"]


def _rent_bills(w, stay) -> list[dict]:
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            "SELECT period_start, amount_paise, due_date FROM invoices WHERE stay_id = %s AND kind = 'rent'", (stay,)
        )
        return cur.fetchall()


def _invoice_counter(w) -> int:
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT count(*) AS n FROM invoices")
        return cur.fetchone()["n"]


@pytest.mark.parametrize("screen", ["/api/v1/dues", "/api/v1/home", "/api/v1/residents"])
def test_opening_a_money_screen_bills_this_month_once(w, screen):
    stay = _stay_since_last_month(w)
    assert _rent_bills(w, stay) == []
    assert client.get(screen, headers=w.ct_a_h).status_code == 200
    month = billing.month_start(w.today)
    assert _rent_bills(w, stay) == [
        {"period_start": month, "amount_paise": BASE_RENT, "due_date": month.replace(day=5)}
    ]
    n = _invoice_counter(w)
    for _ in range(3):
        client.get(screen, headers=w.owner_h)
    assert _invoice_counter(w) == n  # no duplicates
    # and no invoice numbers are spent on rows that already exist
    bill = _bill(w, "deposit", 1_00)
    assert bill["invoice_no"] == f"INV-{n + 1:06d}"


def test_ledger_bills_this_month_too(w):
    stay = _stay_since_last_month(w)
    r = client.get(f"/api/v1/residents/{w.resident_a}/ledger", headers=w.ct_a_h)
    assert r.status_code == 200
    assert len(_rent_bills(w, stay)) == 1 and r.json()["outstanding_paise"] == BASE_RENT


# ---- Late fee, from the date --------------------------------------------------------------------------------------


def test_late_fee_per_day_with_a_maximum(w):
    _late_fee(w, "per_day", 100_00, cap=500_00)
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=3))
    due = _due(w)
    assert (due["late_fee_paise"], due["outstanding_paise"]) == (300_00, 8_300_00)
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=9), resident=None)  # 9 days: capped at 500
    assert _due(w)["late_fee_paise"] == 300_00 + 500_00


def test_late_fee_once_and_none_on_the_due_day(w):
    _late_fee(w, "once", 250_00)
    _bill(w, "rent", 8_000_00, due=w.today)  # due today: not late yet
    assert _due(w)["late_fee_paise"] == 0
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=20))
    assert _due(w)["late_fee_paise"] == 250_00


def test_late_fee_only_on_rent_and_off_by_default(w):
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=4))
    assert _due(w)["late_fee_paise"] == 0  # building setting is off
    _late_fee(w, "per_day", 50_00)
    _bill(w, "deposit", 10_000_00, due=w.today - timedelta(days=4))
    assert _due(w)["late_fee_paise"] == 4 * 50_00  # the rent bill only


def test_paying_bills_the_late_fee_and_it_stops(w):
    _late_fee(w, "per_day", 100_00)
    rent = _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=2))
    assert _pay(w, 8_000_00).status_code == 422  # rent alone is not what they owe
    r = _pay(w, 8_200_00)
    assert r.status_code == 201, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT kind::text, amount_paise, late_fee_for, notes FROM invoices WHERE late_fee_for IS NOT NULL")
        fees = cur.fetchall()
    assert fees == [
        {"kind": "late_fee", "amount_paise": 200_00, "late_fee_for": rent["id"],
         "notes": f"Late fee, 2 days late ({rent['invoice_no']})"}
    ]  # fmt: skip
    assert _due(w) is None
    ledger = client.get(f"/api/v1/residents/{w.resident_a}/ledger", headers=w.owner_h).json()
    assert ledger["late_fees"] == [] and ledger["outstanding_paise"] == 0
    assert any(e["description"].startswith("Late fee, 2 days late") for e in ledger["entries"])


def test_nobody_can_enter_a_late_fee_of_their_own(w):
    rent = _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=2))
    for user in (w.caretaker_a, w.owner):
        with raises_sqlstate("PC002"), as_user(user, w.org) as cur:
            cur.execute(
                """INSERT INTO invoices (org_id, property_id, resident_id, kind, amount_paise, due_date, late_fee_for)
                   VALUES (%s, %s, %s, 'late_fee', 5_000_00, %s, %s)""",
                (w.org, w.prop_a, w.resident_a, w.today, rent["id"]),
            )


def test_only_the_owner_cancels_a_late_fee(w):
    _late_fee(w, "per_day", 100_00)
    rent = _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=5))
    ledger = client.get(f"/api/v1/residents/{w.resident_a}/ledger", headers=w.owner_h).json()
    assert ledger["late_fees"] == [
        {"invoice_id": str(rent["id"]), "invoice_no": rent["invoice_no"], "days_late": 5, "fee_paise": 500_00}
    ]
    path = f"/api/v1/invoices/{rent['id']}/cancel-late-fee"
    assert client.post(path, json={"reason": "Paid late, known reason"}, headers=w.ct_a_h).status_code == 403
    assert client.post(path, json={"reason": "x"}, headers=w.owner_h).status_code == 422
    assert client.post(path, json={"reason": "Hospital week"}, headers=w.owner_h).status_code == 200
    assert _due(w)["late_fee_paise"] == 0
    assert client.post(path, json={"reason": "Again"}, headers=w.owner_h).status_code == 422  # once
    deposit = _bill(w, "deposit", 1_000_00)
    r = client.post(f"/api/v1/invoices/{deposit['id']}/cancel-late-fee", json={"reason": "No"}, headers=w.owner_h)
    assert r.status_code == 422  # rent bills only


# ---- The owner can approve every new tenant themself --------------------------------------------------------------


def test_owner_only_check_in_setting(w):
    from test_onboarding_queue import submit  # noqa: PLC0415

    req = submit(w)
    body = {"bed_id": str(w.bed_a1), "stay_type": "monthly", "rent_paise": BASE_RENT, "deposit_paise": 0,
            "maintenance_charge_paise": 0, "check_in_date": w.today.isoformat()}  # fmt: skip
    r = client.patch(f"/api/v1/properties/{w.prop_a}", json={"checkin_needs_owner": True}, headers=w.owner_h)
    assert r.status_code == 200 and r.json()["checkin_needs_owner"] is True
    listed = client.get("/api/v1/onboarding-requests?status=pending", headers=w.ct_a_h).json()
    assert [x["owner_must_approve"] for x in listed] == [True]
    assert client.get(f"/api/v1/onboarding-requests/{req}", headers=w.ct_a_h).json()["owner_must_approve"] is True
    r = client.post(f"/api/v1/onboarding-requests/{req}/approve", json=body, headers=w.ct_a_h)
    assert r.status_code == 403 and "only the owner approves or rejects" in r.json()["error"]["message"]
    r = client.post(f"/api/v1/onboarding-requests/{req}/approve", json=body, headers=w.owner_h)
    assert r.status_code == 201, r.text


def test_only_me_building_the_owner_also_rejects(w):
    """In an "Only me" building the owner makes the final decision: a caretaker can't reject either."""
    from test_onboarding_queue import submit  # noqa: PLC0415

    req = submit(w)
    r = client.patch(f"/api/v1/properties/{w.prop_a}", json={"checkin_needs_owner": True}, headers=w.owner_h)
    assert r.status_code == 200
    r = client.post(f"/api/v1/onboarding-requests/{req}/reject", json={"note": "ID unclear"}, headers=w.ct_a_h)
    assert r.status_code == 403 and "only the owner approves or rejects" in r.json()["error"]["message"]
    with raises_sqlstate("PC002"), as_user(w.caretaker_a, w.org) as cur:  # straight into the database too
        cur.execute("UPDATE onboarding_requests SET status = 'rejected', review_note = 'x' WHERE id = %s", (req,))
    r = client.post(f"/api/v1/onboarding-requests/{req}/reject", json={"note": "ID unclear"}, headers=w.owner_h)
    assert r.status_code == 200, r.text


def test_only_the_owner_can_change_who_approves(w):
    r = client.patch(f"/api/v1/properties/{w.prop_a}", json={"checkin_needs_owner": True}, headers=w.ct_a_h)
    assert r.status_code == 403
    with as_user(w.caretaker_a, w.org) as cur:  # the database ignores it: caretakers can't update a building
        cur.execute("UPDATE properties SET checkin_needs_owner = true WHERE id = %s", (w.prop_a,))
        assert cur.rowcount == 0
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT checkin_needs_owner FROM properties WHERE id = %s", (w.prop_a,))
        assert cur.fetchone()["checkin_needs_owner"] is False


def test_caretaker_still_approves_when_the_setting_is_off(w):
    from test_onboarding_queue import submit  # noqa: PLC0415

    req = submit(w)
    body = {"bed_id": str(w.bed_a1), "stay_type": "monthly", "rent_paise": BASE_RENT, "deposit_paise": 0,
            "maintenance_charge_paise": 0, "check_in_date": w.today.isoformat()}  # fmt: skip
    r = client.post(f"/api/v1/onboarding-requests/{req}/approve", json=body, headers=w.ct_a_h)
    assert r.status_code == 201, r.text


# ---- Check-out: the deposit counts as held when a whole-amount payment covered it --------------------------------


def test_settlement_counts_a_deposit_paid_inside_a_whole_payment(w):
    stay_resident = w.resident_a
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            """INSERT INTO stays (org_id, property_id, resident_id, bed_id, stay_type, rent_paise, deposit_paise,
                                  check_in_date)
               VALUES (%s, %s, %s, %s, 'monthly', %s, 10_000_00, %s) RETURNING id""",
            (w.org, w.prop_a, stay_resident, w.bed_a1, BASE_RENT, w.today),
        )
        stay = cur.fetchone()["id"]
        for kind, amount in (("deposit", 10_000_00), ("maintenance_charge", 1_000_00), ("rent", 5_000_00)):
            cur.execute(
                """INSERT INTO invoices (org_id, property_id, resident_id, stay_id, kind, amount_paise, due_date)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (w.org, w.prop_a, stay_resident, stay, kind, amount, w.today),
            )
    assert _pay(w, 16_000_00).status_code == 201  # one payment for everything, naming no invoice
    p = client.get(f"/api/v1/stays/{stay}/settlement-preview", headers=w.owner_h).json()
    assert (p["deposit_held_paise"], p["pending_dues_paise"]) == (10_000_00, 0)


# ---- UPI: the caretaker shows the building's QR, nobody types the 12-digit number ---------------------------------


def _building_upi(w, vpa="srisai@okaxis", backup="srisai@ybl") -> None:
    with as_user(w.owner, w.org) as cur:
        cur.execute(
            "UPDATE properties SET upi_vpa = %s, upi_payee_name = 'Sri Sai PG', fallback_upi_id = %s WHERE id = %s",
            (vpa, backup, w.prop_a),
        )


def _upi(w, amount: int, utr: str | None = None, method="upi"):
    body = {"resident_id": str(w.resident_a), "amount_paise": amount, "method": method, "utr_number": utr}
    return client.post("/api/v1/payments", json=body, headers=w.ct_a_h)


def test_dues_carry_the_buildings_qr_for_everything_owed(w):
    _late_fee(w, "once", 250_00)
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=3))
    assert _due(w)["pay_to"] == {"upi_uri": None, "upi_id": None, "payee_name": None}  # no UPI set up yet
    _building_upi(w)
    due = _due(w)
    pay_to = due["pay_to"]
    assert pay_to["upi_uri"].startswith("upi://pay?pa=srisai@okaxis&pn=Sri%20Sai%20PG&am=8250.00&tn=Rent")
    assert (pay_to["upi_id"], pay_to["payee_name"]) == ("srisai@ybl", "Sri Sai PG")
    ledger = client.get(f"/api/v1/residents/{w.resident_a}/ledger", headers=w.owner_h).json()
    assert ledger["pay_to"] == pay_to


def test_caretaker_logs_upi_without_the_number(w):
    _bill(w, "rent", 8_000_00)
    assert _upi(w, 8_000_00, method="bank_transfer").status_code == 422  # a bank transfer still needs it
    r = _upi(w, 8_000_00)
    assert r.status_code == 201, r.text
    assert (r.json()["status"], r.json()["utr_number"]) == ("provisional", None)  # waits for the bank statement
    assert _due(w) is None


def test_only_a_missing_upi_number_can_be_filled_in_once(w):
    _bill(w, "rent", 8_000_00)
    pid = _upi(w, 8_000_00).json()["id"]
    with as_user(w.owner, w.org) as cur:
        cur.execute("UPDATE payments SET utr_number = %s WHERE id = %s", (rand_utr(), pid))
    with raises_sqlstate("PC001"), as_user(w.owner, w.org) as cur:
        cur.execute("UPDATE payments SET utr_number = %s WHERE id = %s", (rand_utr(), pid))


def test_late_fee_shown_before_midnight_is_still_accepted(w):
    """The caretaker's screen (or the tenant's QR) was made yesterday; the per-day fee stops at yesterday."""
    _late_fee(w, "per_day", 100_00)
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=2))
    assert _pay(w, 8_000_00 + 50_00).status_code == 422  # yesterday's or today's amount only
    r = _pay(w, 8_000_00 + 100_00)  # yesterday: 1 day late
    assert r.status_code == 201, r.text
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT amount_paise, notes FROM invoices WHERE late_fee_for IS NOT NULL")
        assert [f["amount_paise"] for f in cur.fetchall()] == [100_00]
    assert _due(w) is None


def _token(w, invoice_id) -> str:
    with as_user(w.owner, w.org) as cur:
        cur.execute("SELECT public_token FROM invoices WHERE id = %s", (invoice_id,))
        return cur.fetchone()["public_token"]


def test_bill_page_counts_payments_oldest_first_and_asks_for_everything(w):
    """Payments name no bill, so the bill page counts them against the oldest bills first, and its QR asks for
    everything the tenant owes, late fee included."""
    _building_upi(w)
    _late_fee(w, "once", 250_00)
    old = _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=30))
    new = _bill(w, "rent", 8_000_00, due=w.today)
    page = client.get(f"/api/v1/public/documents/{_token(w, new['id'])}").json()
    assert (page["paid_paise"], page["outstanding_paise"], page["resident_owes_paise"]) == (0, 8_000_00, 16_250_00)
    assert "&am=16250.00&" in page["upi_uri"]

    assert _pay(w, 8_000_00, headers=w.owner_h).status_code == 201  # the owner may take part of it
    old_page = client.get(f"/api/v1/public/documents/{_token(w, old['id'])}").json()
    assert (old_page["paid_paise"], old_page["outstanding_paise"]) == (8_000_00, 0)
    page = client.get(f"/api/v1/public/documents/{_token(w, new['id'])}").json()
    assert (page["paid_paise"], page["resident_owes_paise"]) == (0, 8_250_00)


def test_reminder_gives_the_upi_id(w):
    from urllib.parse import unquote

    _bill(w, "rent", 8_000_00)
    assert "UPI" not in unquote(_due(w)["whatsapp_url"])
    _building_upi(w)
    assert "Pay by UPI to srisai@ybl, or scan the QR here:" in unquote(_due(w)["whatsapp_url"])


def test_dues_count_the_months_still_unpaid(w):
    _bill(w, "deposit", 10_000_00, due=w.today - timedelta(days=70))
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=60))
    _bill(w, "rent", 8_000_00, due=w.today - timedelta(days=30))
    _bill(w, "rent", 8_000_00, due=w.today)
    assert _due(w)["unpaid_months"] == 3
    assert _pay(w, 14_000_00, headers=w.owner_h).status_code == 201  # deposit and half of the oldest month
    assert _due(w)["unpaid_months"] == 3
    assert _pay(w, 4_000_00, headers=w.owner_h).status_code == 201  # the oldest month is now paid
    assert _due(w)["unpaid_months"] == 2
