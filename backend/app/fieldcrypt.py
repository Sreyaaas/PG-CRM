"""Field encryption for resident identity data: address, emergency contact, ID / passport / visa numbers.

Envelope encryption, AES-256-GCM:
- each organization has its own random 256-bit data key, stored in `org_data_keys` only wrapped (encrypted) by the
  master key from `PGCRM_DATA_MASTER_KEY`, which never enters the database;
- a field is stored as ``enc1:`` + base64url(12-byte nonce + ciphertext + tag). The organization id and the column
  name are bound in as associated data, so a value can't be moved to another organization or column. Copying a
  value between tables with the same column (joining request -> resident) keeps it valid.

So a copy of the database or a backup alone doesn't reveal these fields. Values without the prefix (rows written
before encryption) are returned as they are.
"""

import base64
import hashlib
import os
import threading
from collections.abc import Mapping
from typing import Any
from uuid import UUID

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import get_settings
from app.db import transaction

PREFIX = "enc1:"
FIELDS = (
    "permanent_address",
    "emergency_contact_name",
    "emergency_contact_phone",
    "id_doc_number",
    "passport_number",
    "visa_number",
)
_NONCE = 12

_keys: dict[UUID, AESGCM] = {}
_lock = threading.Lock()


class DecryptError(RuntimeError):
    """A stored value or data key that the configured master key can't open (wrong key, or tampered data)."""


def _master_bytes() -> bytes:
    raw = base64.b64decode(get_settings().data_master_key, validate=True)
    if len(raw) != 32:
        raise RuntimeError("PGCRM_DATA_MASTER_KEY must be base64 of exactly 32 bytes")
    return raw


def kek_id() -> str:
    """Names the master key a data key was wrapped with (not secret: a short hash), for rotating it later."""
    return "local:" + hashlib.sha256(b"pgcrm-kek-id" + _master_bytes()).hexdigest()[:16]


def _wrap(org_id: UUID, data_key: bytes) -> bytes:
    nonce = os.urandom(_NONCE)
    return nonce + AESGCM(_master_bytes()).encrypt(nonce, data_key, b"data-key:" + org_id.bytes)


def _unwrap(org_id: UUID, wrapped: bytes) -> bytes:
    try:
        return AESGCM(_master_bytes()).decrypt(wrapped[:_NONCE], wrapped[_NONCE:], b"data-key:" + org_id.bytes)
    except InvalidTag as exc:
        raise DecryptError("This organization's data key can't be opened with the configured master key") from exc


def org_key(org_id: UUID) -> AESGCM:
    """The organization's data key, created on first use. Read and stored in its own transaction, so a key is
    never used for data unless it is saved."""
    with _lock:
        key = _keys.get(org_id)
    if key is not None:
        return key
    with transaction() as cur:
        cur.execute("SELECT wrapped_key, kek_id FROM api.data_key(%s)", (org_id,))
        row = cur.fetchone()
        if row is None:
            fresh = AESGCM.generate_key(bit_length=256)
            cur.execute(
                "SELECT wrapped_key, kek_id FROM api.data_key_store(%s, %s, %s)",
                (org_id, _wrap(org_id, fresh), kek_id()),
            )
            row = cur.fetchone()
    if row["kek_id"] != kek_id():
        raise DecryptError(f"This organization's data key was wrapped by master key {row['kek_id']}")
    key = AESGCM(_unwrap(org_id, bytes(row["wrapped_key"])))
    with _lock:
        _keys[org_id] = key
    return key


def _aad(org_id: UUID, field: str) -> bytes:
    return f"{org_id}:{field}".encode()


def encrypt(org_id: UUID, field: str, value: str | None) -> str | None:
    if value is None or value.startswith(PREFIX):
        return value
    nonce = os.urandom(_NONCE)
    sealed = org_key(org_id).encrypt(nonce, value.encode(), _aad(org_id, field))
    return PREFIX + base64.urlsafe_b64encode(nonce + sealed).decode("ascii")


def decrypt(org_id: UUID, field: str, value: str | None) -> str | None:
    if value is None or not value.startswith(PREFIX):
        return value
    blob = base64.urlsafe_b64decode(value[len(PREFIX) :])
    try:
        return org_key(org_id).decrypt(blob[:_NONCE], blob[_NONCE:], _aad(org_id, field)).decode()
    except InvalidTag as exc:
        raise DecryptError(f"Stored {field} can't be decrypted for this organization") from exc


def encrypt_fields(org_id: UUID, data: Mapping[str, Any]) -> dict[str, Any]:
    """A copy of `data` with the identity fields encrypted (others unchanged)."""
    return {k: encrypt(org_id, k, v) if k in FIELDS else v for k, v in data.items()}


def decrypt_fields(org_id: UUID, row: dict[str, Any]) -> dict[str, Any]:
    """Decrypts the identity fields of a row in place, and returns it."""
    for field in FIELDS:
        if field in row:
            row[field] = decrypt(org_id, field, row[field])
    return row


def forget_keys() -> None:
    """Drop cached data keys (tests; after changing the master key)."""
    with _lock:
        _keys.clear()
