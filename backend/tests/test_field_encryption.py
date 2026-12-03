"""Resident identity data (address, emergency contact, ID / passport / visa numbers) is encrypted before it reaches
the database, with a data key per organization wrapped by a master key the database never sees. Staff still see
the plain values in the app."""

from uuid import UUID, uuid4

import psycopg
import pytest
from conftest import api_client, as_user, rand_phone
from pydantic import ValidationError
from test_onboarding_queue import approve, client, w  # noqa: F401 (w is the joining-queue fixture)

from app import fieldcrypt, storage
from app.config import DEV_DATA_MASTER_KEY, Settings

PLAIN = {
    "permanent_address": "12 MG Road, Mysuru",
    "emergency_contact_name": "Lakshmi M",
    "emergency_contact_phone": "9876543210",
    "id_doc_number": "1234 5678 9012",
    "passport_number": "Z1234567",
    "visa_number": "V998877",
}


@pytest.fixture
def uploads(monkeypatch):
    keys: set[str] = set()
    monkeypatch.setattr(storage, "object_exists", lambda key: (key in keys, None))
    return keys


def _join(ws, uploads) -> str:
    with as_user(ws.owner, ws.org) as cur:
        cur.execute("SELECT qr_slug, exit_deduction_paise FROM properties WHERE id = %s", (ws.prop_a,))
        p = cur.fetchone()
    photos = [f"onboarding/{ws.prop_a}/{uuid4()}.jpg" for _ in range(2)]
    uploads.update(photos)
    body = {
        "full_name": "Maria Silva",
        "phone": rand_phone(),
        "occupation": "working",
        "id_doc_type": "passport",
        "id_doc_path": photos[0],
        "selfie_path": photos[1],
        "is_foreign_national": True,
        "visa_expiry": "2027-06-30",
        "accepted_rules": True,
        "accepted_exit_deduction_paise": p["exit_deduction_paise"],
    } | PLAIN
    r = api_client().post(f"/api/v1/public/join/{p['qr_slug']}", json=body)
    assert r.status_code == 201, r.text
    return r.json()["request_id"]


def _raw(admin, table: str, row_id: str) -> dict:
    return admin.execute(f"SELECT {', '.join(PLAIN)} FROM {table} WHERE id = %s", (row_id,)).fetchone()


def _assert_sealed(row: dict) -> None:
    for field, plain in PLAIN.items():
        assert row[field].startswith(fieldcrypt.PREFIX), field
        assert plain not in row[field]


def test_join_form_stores_identity_fields_encrypted_and_staff_see_them(w, uploads, admin):  # noqa: F811
    request_id = _join(w, uploads)
    _assert_sealed(_raw(admin, "onboarding_requests", request_id))

    detail = _get(f"/api/v1/onboarding-requests/{request_id}", w.ct_a_h)
    for field, plain in PLAIN.items():
        assert detail[field] == plain

    r = approve(w, w.owner_h, request_id=request_id)
    assert r.status_code == 201, r.text
    resident_id = r.json()["resident_id"]
    _assert_sealed(_raw(admin, "residents", resident_id))  # copied as stored: still encrypted

    resident = _get(f"/api/v1/residents/{resident_id}", w.owner_h)
    for field, plain in PLAIN.items():
        assert resident[field] == plain


def _get(path: str, headers: dict) -> dict:
    r = client.get(path, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def _second_org() -> UUID:
    with as_user(None) as cur:
        cur.execute("SELECT * FROM api.signup_owner(%s, 'Other Owner', 'x', 'Other PGs')", (rand_phone(),))
        return cur.fetchone()["org_id"]


def test_each_org_has_its_own_key_and_values_cannot_be_moved(world):
    other = _second_org()
    sealed = fieldcrypt.encrypt(world.org, "id_doc_number", "1234 5678 9012")
    assert fieldcrypt.decrypt(world.org, "id_doc_number", sealed) == "1234 5678 9012"
    assert fieldcrypt.encrypt(world.org, "id_doc_number", "1234 5678 9012") != sealed  # fresh nonce each time
    with pytest.raises(fieldcrypt.DecryptError):
        fieldcrypt.decrypt(other, "id_doc_number", sealed)  # another organization
    with pytest.raises(fieldcrypt.DecryptError):
        fieldcrypt.decrypt(world.org, "passport_number", sealed)  # another column
    tampered = sealed[:-4] + ("AAAA" if not sealed.endswith("AAAA") else "BBBB")
    with pytest.raises(fieldcrypt.DecryptError):
        fieldcrypt.decrypt(world.org, "id_doc_number", tampered)


def test_rows_written_before_encryption_read_as_they_are(world):
    assert fieldcrypt.decrypt(world.org, "permanent_address", "Old plain address") == "Old plain address"
    assert fieldcrypt.decrypt(world.org, "permanent_address", None) is None
    row = {"permanent_address": "Plain", "full_name": "Untouched"}
    sealed = fieldcrypt.encrypt_fields(world.org, row)
    assert sealed["full_name"] == "Untouched" and sealed["permanent_address"].startswith(fieldcrypt.PREFIX)
    assert fieldcrypt.decrypt_fields(world.org, sealed) == row


def test_data_key_is_stored_wrapped_and_the_api_role_cannot_read_it(world, admin):
    fieldcrypt.encrypt(world.org, "id_doc_number", "x")
    key = admin.execute("SELECT wrapped_key, kek_id FROM org_data_keys WHERE org_id = %s", (world.org,)).fetchone()
    assert len(bytes(key["wrapped_key"])) == 12 + 32 + 16  # nonce + key + tag: never the bare key
    assert key["kek_id"] == fieldcrypt.kek_id()
    with as_user(world.owner, world.org) as cur, pytest.raises(psycopg.errors.InsufficientPrivilege):
        cur.execute("SELECT wrapped_key FROM org_data_keys")
    with pytest.raises(psycopg.Error, match="append-only"):
        admin.execute("DELETE FROM org_data_keys WHERE org_id = %s", (world.org,))


def test_another_master_key_cannot_open_the_data(world, monkeypatch):
    sealed = fieldcrypt.encrypt(world.org, "visa_number", "V1")
    fieldcrypt.forget_keys()
    monkeypatch.setattr(fieldcrypt, "_master_bytes", lambda: b"\x01" * 32)
    try:
        with pytest.raises(fieldcrypt.DecryptError):
            fieldcrypt.decrypt(world.org, "visa_number", sealed)
    finally:
        fieldcrypt.forget_keys()


def test_prod_refuses_the_dev_master_key():
    prod = {
        "environment": "prod",
        "jwt_secret": "a-real-production-secret-of-some-length",
        "s3_secret_key": "real-s3-secret",
        "cors_origins": ["https://app.example.com"],
    }
    with pytest.raises(ValidationError, match="PGCRM_DATA_MASTER_KEY"):
        Settings(**prod, data_master_key=DEV_DATA_MASTER_KEY)
    Settings(**prod, data_master_key="c2VjcmV0LXNlY3JldC1zZWNyZXQtc2VjcmV0LTMyYg==")
