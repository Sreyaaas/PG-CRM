"""Print a new VAPID key pair for Web Push, as the two environment variables the API reads.

    uv run python scripts/generate_vapid.py

Put both in the API's environment (e.g. Vercel project settings), plus PGCRM_VAPID_SUBJECT=mailto:<your email>.
Keep the private key secret. Changing the keys later means every device has to turn notifications on again.
"""

import base64

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def b64url(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


key = ec.generate_private_key(ec.SECP256R1())
private = key.private_numbers().private_value.to_bytes(32, "big")
public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
print(f"PGCRM_VAPID_PUBLIC_KEY={b64url(public)}")
print(f"PGCRM_VAPID_PRIVATE_KEY={b64url(private)}")
