"""Test fixtures.

Tests need a migrated Postgres. Point PGCRM_DATABASE_URL at it (default: the
docker-compose database). Each test builds its own organization with random
phone numbers, so tests never interfere and no DB reset is needed.
"""

import os
import random
from collections.abc import Iterator
from contextlib import contextmanager, suppress
from dataclasses import dataclass
from uuid import UUID

os.environ.setdefault("PGCRM_DATABASE_URL", "postgresql://pgcrm:pgcrm@localhost:5432/pgcrm")
os.environ.setdefault("PGCRM_ENVIRONMENT", "test")

import psycopg  # noqa: E402
import pytest  # noqa: E402
from psycopg.rows import dict_row  # noqa: E402

from app.db import transaction  # noqa: E402

# @pytest.mark.ac("BE-31", "AC1") + --ac-report (see ticket_plugin.py, tools/verify_ticket.py)
pytest_plugins = ["ticket_plugin"]

BASE_RENT = 10_000_00  # ₹10,000 in paise


def rand_phone() -> str:
    return "9" + "".join(random.choices("0123456789", k=9))


def rand_ip() -> str:
    return "10." + ".".join(str(random.randint(0, 255)) for _ in range(3))


def owe(resident_id, amount_paise: int) -> None:
    """Make the resident owe at least `amount_paise`, by adding an owner one-off charge for what is missing.

    A caretaker's payment must be exactly what the resident owes (fixed-amount billing). Tests written before that
    rule log payments of any size for residents who owe nothing; this sets up the bill such a payment settles."""
    with psycopg.connect(os.environ["PGCRM_DATABASE_URL"], autocommit=True, row_factory=dict_row) as c:
        row = c.execute(
            """SELECT r.org_id, r.property_id, m.user_id AS owner,
                      (SELECT coalesce(sum(amount_paise), 0) FROM invoices
                        WHERE resident_id = r.id AND voided_at IS NULL)
                    - (SELECT coalesce(sum(amount_paise), 0) FROM payments
                        WHERE resident_id = r.id AND voided_at IS NULL)
                    + app.late_fee_total(r.id) AS owed
                 FROM residents r
                 JOIN organization_members m ON m.org_id = r.org_id AND m.role = 'owner'
                WHERE r.id = %s LIMIT 1""",
            (str(resident_id),),
        ).fetchone()
    if row is None or amount_paise <= row["owed"]:
        return
    with as_user(row["owner"], row["org_id"]) as cur:
        cur.execute(
            """INSERT INTO invoices (org_id, property_id, resident_id, kind, amount_paise, due_date, notes)
               VALUES (%s, %s, %s, 'other', %s, app.today_ist(), 'Test charge')""",
            (row["org_id"], row["property_id"], str(resident_id), amount_paise - row["owed"]),
        )


def owe_in(cur, resident_id, amount_paise: int) -> None:
    """`owe` inside the caller's own transaction (it sees that transaction's earlier payments), for tests that insert
    payments with SQL. Adds a short-term charge, which caretakers may create too."""
    cur.execute(
        """SELECT r.org_id, r.property_id,
                  (SELECT coalesce(sum(amount_paise), 0) FROM invoices WHERE resident_id = r.id AND voided_at IS NULL)
                - (SELECT coalesce(sum(amount_paise), 0) FROM payments WHERE resident_id = r.id AND voided_at IS NULL)
                + app.late_fee_total(r.id) AS owed
             FROM residents r WHERE r.id = %s""",
        (str(resident_id),),
    )
    row = cur.fetchone()
    if row is None or amount_paise <= row["owed"]:
        return
    cur.execute(
        """INSERT INTO invoices (org_id, property_id, resident_id, kind, amount_paise, due_date, notes)
           VALUES (%s, %s, %s, 'short_term', %s, app.today_ist(), 'Test charge')""",
        (row["org_id"], row["property_id"], str(resident_id), amount_paise - row["owed"]),
    )


def api_client(bill_first: bool = True):
    """A TestClient with its own random client IP, so per-IP rate limits (BE-51) never build up across test
    modules or repeated runs (every plain TestClient is "testclient").

    With `bill_first`, POST /api/v1/payments first makes the resident owe the amount (see `owe`), so tests about
    something else can log any payment. Tests of the fixed-amount rule itself use `api_client(bill_first=False)`."""
    from fastapi.testclient import TestClient

    from app.main import app

    class _Client(TestClient):
        def post(self, url, *args, **kwargs):
            body = kwargs.get("json")
            if (
                bill_first
                and str(url).rstrip("/") == "/api/v1/payments"
                and isinstance(body, dict)
                and isinstance(body.get("amount_paise"), int)
                and body.get("resident_id")
            ):
                with suppress(ValueError):  # not a UUID: the request itself is what the test checks
                    owe(UUID(str(body["resident_id"])), body["amount_paise"])
            return super().post(url, *args, **kwargs)

    return _Client(app, client=(rand_ip(), 50000))


def rand_utr() -> str:
    return "".join(random.choices("0123456789", k=12))


@contextmanager
def as_user(user_id: UUID | None, org_id: UUID | None = None):
    with transaction(user_id, org_id) as cur:
        yield cur


@contextmanager
def raises_sqlstate(*states: str) -> Iterator[None]:
    with pytest.raises(psycopg.Error) as exc:
        yield
    assert exc.value.sqlstate in states, f"expected {states}, got {exc.value.sqlstate}: {exc.value}"


@dataclass
class World:
    org: UUID
    owner: UUID
    caretaker_a: UUID  # assigned to property A only
    caretaker_b: UUID  # assigned to property B only
    prop_a: UUID
    prop_b: UUID
    bed_a1: UUID
    bed_a2: UUID
    resident_a: UUID


@pytest.fixture(scope="session")
def admin() -> Iterator[psycopg.Connection]:
    """Superuser connection, bypasses RLS. Only for proving triggers hold even then."""
    with psycopg.connect(os.environ["PGCRM_DATABASE_URL"], autocommit=True, row_factory=dict_row) as c:
        yield c


@pytest.fixture
def world() -> World:
    with as_user(None) as cur:
        cur.execute("SELECT * FROM api.signup_owner(%s, 'Owner', 'x', 'Test PGs')", (rand_phone(),))
        row = cur.fetchone()
    owner, org = row["user_id"], row["org_id"]

    with as_user(owner, org) as cur:
        cur.execute(
            """INSERT INTO properties (org_id, name, locality, short_term_daily_rate_paise, exit_deduction_paise)
               VALUES (%s, 'Sunrise HSR', 'HSR', 800_00, 2_000_00) RETURNING id""",
            (org,),
        )
        prop_a = cur.fetchone()["id"]
        cur.execute(
            "INSERT INTO properties (org_id, name, locality) VALUES (%s, 'Lakeview BTM', 'BTM') RETURNING id",
            (org,),
        )
        prop_b = cur.fetchone()["id"]
        cur.execute(
            "INSERT INTO rooms (org_id, property_id, label, sharing) VALUES (%s, %s, '101', 2) RETURNING id",
            (org, prop_a),
        )
        room = cur.fetchone()["id"]
        beds = []
        for label in ("101-A", "101-B"):
            cur.execute(
                """INSERT INTO beds (org_id, property_id, room_id, label, base_rent_paise)
                   VALUES (%s, %s, %s, %s, %s) RETURNING id""",
                (org, prop_a, room, label, BASE_RENT),
            )
            beds.append(cur.fetchone()["id"])
        cur.execute("SELECT api.add_staff_member(%s, 'Ravi', 'x', 'caretaker', %s) AS id", (rand_phone(), [prop_a]))
        ct_a = cur.fetchone()["id"]
        cur.execute("SELECT api.add_staff_member(%s, 'Suresh', 'x', 'caretaker', %s) AS id", (rand_phone(), [prop_b]))
        ct_b = cur.fetchone()["id"]
        cur.execute(
            """INSERT INTO residents (org_id, property_id, full_name, phone)
               VALUES (%s, %s, 'Anika Rao', %s) RETURNING id""",
            (org, prop_a, rand_phone()),
        )
        resident = cur.fetchone()["id"]

    return World(org, owner, ct_a, ct_b, prop_a, prop_b, beds[0], beds[1], resident)
