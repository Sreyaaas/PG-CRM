"""Turning notifications on and off for this device."""

from fastapi import APIRouter

from app.config import get_settings
from app.deps import Org
from app.schemas import PushConfig, PushSubscriptionIn, PushUnsubscribe

router = APIRouter(prefix="/push", tags=["push"])


@router.get("/config", response_model=PushConfig)
def push_config(ctx: Org) -> PushConfig:
    """The VAPID public key browsers subscribe with; null when push isn't set up on this server."""
    s = get_settings()
    return PushConfig(public_key=s.vapid_public_key if s.vapid_private_key else None)


@router.post("/subscriptions", status_code=204)
def subscribe(body: PushSubscriptionIn, ctx: Org) -> None:
    """Register this device for the signed-in member. Re-registering the same device is fine."""
    with ctx.tx() as cur:
        cur.execute("SELECT api.push_subscribe(%s, %s, %s)", (body.endpoint, body.keys.p256dh, body.keys.auth))


@router.post("/subscriptions/remove", status_code=204)
def unsubscribe(body: PushUnsubscribe, ctx: Org) -> None:
    """Stop notifications on this device (your own devices only)."""
    with ctx.tx() as cur:
        cur.execute("DELETE FROM push_subscriptions WHERE endpoint = %s", (body.endpoint,))
