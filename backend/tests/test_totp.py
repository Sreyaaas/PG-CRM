"""Authenticator lock (TOTP): opt-in per account; once on, sign-in needs the code; recovery codes reset it."""

import psycopg
import pytest
from conftest import api_client, as_user, rand_phone

from app import totp
from app.security import hash_password

client = api_client()
PASSWORD = "correct-horse-1"


@pytest.fixture
def account():
    phone = rand_phone()
    with as_user(None) as cur:
        cur.execute(
            "SELECT * FROM api.signup_owner(%s, 'Lock Owner', %s, 'Lock PGs')", (phone, hash_password(PASSWORD))
        )
        user = cur.fetchone()["user_id"]
    r = api_client().post("/api/v1/auth/login", json={"phone": phone, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"phone": phone, "user": user, "h": {"Authorization": f"Bearer {r.json()['access_token']}"}}


def _turn_on(account) -> tuple[str, list[str]]:
    r = client.post("/api/v1/auth/totp/setup", headers=account["h"])
    assert r.status_code == 200, r.text
    secret = r.json()["secret"]
    assert r.json()["otpauth_url"].startswith("otpauth://totp/PG%20CRM:")
    # A step from the past so the login right after (current step) is not a replay.
    code = totp.code_at(secret, totp.current_step() - 1)
    r = client.post("/api/v1/auth/totp/enable", json={"code": code}, headers=account["h"])
    assert r.status_code == 200, r.text
    return secret, r.json()["recovery_codes"]


def _login(account, **extra):
    return api_client().post("/api/v1/auth/login", json={"phone": account["phone"], "password": PASSWORD} | extra)


def test_rfc6238_reference_vector():
    # RFC 6238 appendix B, SHA-1, T = 59 s -> 94287082 (last 6 digits: 287082)
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # base32("12345678901234567890")
    assert totp.code_at(secret, 59 // 30) == "287082"
    assert totp.matching_step(secret, "287 082", now=59) == 1
    assert totp.matching_step(secret, "000000", now=59) is None


def test_off_by_default_and_login_unchanged(account):
    assert client.get("/api/v1/auth/totp", headers=account["h"]).json()["enabled"] is False
    assert _login(account).status_code == 200


def test_lock_needs_code_then_rejects_replay(account):
    secret, codes = _turn_on(account)
    assert len(codes) == 8
    status = client.get("/api/v1/auth/totp", headers=account["h"]).json()
    assert status["enabled"] is True and status["recovery_codes_left"] == 8

    r = _login(account)
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "totp_required"

    r = _login(account, totp_code="000000" if totp.code_at(secret, totp.current_step()) != "000000" else "111111")
    assert r.json()["error"]["code"] == "totp_invalid"

    good = totp.code_at(secret, totp.current_step())
    assert _login(account, totp_code=good).status_code == 200
    r = _login(account, totp_code=good)  # same code again: replay
    assert r.status_code == 401 and r.json()["error"]["code"] == "totp_invalid"


def test_recovery_code_resets_the_lock_once(account):
    _secret, codes = _turn_on(account)
    r = _login(account, recovery_code="AAAAA-AAAAA")
    assert r.json()["error"]["code"] == "totp_invalid"
    r = _login(account, recovery_code=codes[0].lower().replace("-", " "))
    assert r.status_code == 200, r.text
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/v1/auth/totp", headers=h).json()["enabled"] is False
    assert _login(account).status_code == 200  # reset: password alone until set up again


def test_disable_needs_a_current_code(account):
    secret, _ = _turn_on(account)
    r = client.post("/api/v1/auth/totp/disable", json={"code": "123456"}, headers=account["h"])
    if totp.matching_step(secret, "123456") is None:
        assert r.status_code == 422
    # The current step's code is fresh: enabling used the previous step.
    r = client.post(
        "/api/v1/auth/totp/disable", json={"code": totp.code_at(secret, totp.current_step())}, headers=account["h"]
    )
    assert r.status_code == 204
    assert _login(account).status_code == 200


def test_enable_rejects_wrong_code_and_setup_twice(account):
    client.post("/api/v1/auth/totp/setup", headers=account["h"])
    r = client.post("/api/v1/auth/totp/enable", json={"code": "12345x"}, headers=account["h"])
    assert r.status_code == 422
    _turn_on(account)
    r = client.post("/api/v1/auth/totp/setup", headers=account["h"])
    assert r.status_code == 422  # already on: turn it off first


def test_api_role_cannot_read_the_secret(account):
    _turn_on(account)
    with as_user(account["user"]) as cur, pytest.raises(psycopg.errors.InsufficientPrivilege):
        cur.execute("SELECT totp_secret FROM users WHERE id = %s", (account["user"],))
