"""Web Push: notifications that reach an installed app even when it's closed (iPhone home-screen apps from
iOS 16.4, Android, desktop browsers).

Who gets notified is decided in the database (`api.push_targets_for_discount`), never by the caller. Sending
happens after the business transaction committed and can never fail the request: errors are logged and endpoints
the push service reports as gone (404/410) are forgotten. With no VAPID keys configured, nothing is sent.
"""

import json
import logging
from typing import Any

from psycopg import Cursor
from psycopg.rows import DictRow

from app.config import get_settings

log = logging.getLogger("pgcrm.push")


def enabled() -> bool:
    s = get_settings()
    return bool(s.vapid_public_key and s.vapid_private_key)


def targets_for_discount(cur: Cursor[DictRow], discount_id: Any, event: str) -> list[dict]:
    if not enabled():
        return []
    cur.execute("SELECT * FROM api.push_targets_for_discount(%s, %s)", (discount_id, event))
    return list(cur.fetchall())


def send(targets: list[dict], payload: dict, forget: Any = None) -> int:
    """Send `payload` (title, body, url, tag) to each target. Returns how many were accepted. `forget(endpoint)`
    is called for endpoints that no longer exist."""
    if not targets or not enabled():
        return 0
    from pywebpush import WebPushException, webpush

    s = get_settings()
    sent = 0
    data = json.dumps(payload)
    for t in targets:
        try:
            webpush(
                subscription_info={"endpoint": t["endpoint"], "keys": {"p256dh": t["p256dh"], "auth": t["auth"]}},
                data=data,
                vapid_private_key=s.vapid_private_key,
                vapid_claims={"sub": s.vapid_subject},
                ttl=24 * 3600,
                timeout=5,
            )
            sent += 1
        except WebPushException as e:
            status = getattr(e.response, "status_code", None)
            if status in (404, 410) and forget is not None:
                forget(t["endpoint"])
            else:
                log.warning("push failed (%s): %s", status, e)
        except Exception as e:  # network trouble must never break the request
            log.warning("push failed: %s", e)
    return sent
