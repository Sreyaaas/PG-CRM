"""Staff sign-in and sessions.

Access token: short JWT (15 min). Refresh token: random, single use, 30 days, stored only as a SHA-256 hash in
`sessions`. Every refresh rotates it; presenting a used one again revokes the whole session (theft signal).
Failed logins are rate limited per phone and per IP (`app.ratelimit`).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from psycopg import Cursor
from psycopg.rows import DictRow
from pydantic import BaseModel, StringConstraints

from app import ratelimit, totp
from app.config import get_settings
from app.db import transaction
from app.deps import Claims, UserId
from app.errors import ApiError, error_body
from app.logs import logger, mask_phone
from app.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    Me,
    Membership,
    RefreshRequest,
    SignupRequest,
    TokenResponse,
    TotpCodeRequest,
    TotpEnabled,
    TotpSetup,
    TotpStatus,
)
from app.security import (
    create_access_token,
    hash_password,
    hash_refresh_token,
    new_refresh_token,
    verify_password,
)

router = APIRouter(tags=["auth"])

_SESSION_GONE = "Your session has ended. Please sign in again."
_RATE_LIMITED = {429: {"description": "Too many failed attempts"}}


def _load_me(cur: Cursor[DictRow], user_id: UUID) -> Me:
    cur.execute("SELECT id, phone, full_name FROM users WHERE id = %s", (user_id,))
    user = cur.fetchone()
    if user is None:
        raise HTTPException(401, "Account not found")
    cur.execute(
        """
        SELECT m.org_id, o.name AS organization_name, m.role::text AS role, m.assigned_property_ids
          FROM organization_members m
          JOIN organizations o ON o.id = m.org_id
         WHERE m.user_id = %s AND m.is_active
         ORDER BY o.name
        """,
        (user_id,),
    )
    return Me(**user, memberships=[Membership(**r) for r in cur.fetchall()])


def _start_session(user_id: UUID) -> TokenResponse:
    """New session family for a fresh sign-in."""
    s = get_settings()
    refresh, refresh_hash = new_refresh_token()
    refresh_ttl = s.refresh_ttl_days * 24 * 3600
    with transaction(user_id=user_id) as cur:
        cur.execute(
            """INSERT INTO sessions (user_id, token_hash, expires_at)
               VALUES (%s, %s, now() + make_interval(secs => %s)) RETURNING family_id""",
            (user_id, refresh_hash, refresh_ttl),
        )
        family_id = cur.fetchone()["family_id"]
        me = _load_me(cur, user_id)
    access, ttl = create_access_token(user_id, family_id)
    return TokenResponse(
        access_token=access, expires_in=ttl, refresh_token=refresh, refresh_expires_in=refresh_ttl, me=me
    )


def _record_failure(cur: Cursor[DictRow], phone: str, ip: str) -> None:
    ratelimit.record(cur, ratelimit.LOGIN_PHONE, phone)
    ratelimit.record(cur, ratelimit.LOGIN_IP, ip)


@router.post("/auth/login", response_model=TokenResponse, responses=_RATE_LIMITED)
def login(body: LoginRequest, request: Request) -> TokenResponse:
    """5 failed attempts per phone (or 20 per IP) in 15 minutes lock sign-in, even with the right password."""
    ip = ratelimit.client_ip(request)
    with transaction() as cur:
        if ratelimit.is_limited(cur, ratelimit.LOGIN_PHONE, body.phone) or ratelimit.is_limited(
            cur, ratelimit.LOGIN_IP, ip
        ):
            logger.warning("login rate limited", extra={"phone": mask_phone(body.phone)})
            raise ratelimit.RateLimited(ratelimit.LOGIN_PHONE.window_seconds)
        cur.execute("SELECT * FROM api.auth_get_credentials(%s)", (body.phone,))
        row = cur.fetchone()

    ok = verify_password(row["password_hash"] if row else None, body.password)
    if not row or not ok or not row["is_active"]:
        with transaction() as cur:
            _record_failure(cur, body.phone, ip)
        logger.info("login failed", extra={"phone": mask_phone(body.phone)})
        raise HTTPException(401, "Wrong phone number or password")
    _check_totp(row["user_id"], body, ip)
    return _start_session(row["user_id"])


def _check_totp(user_id: UUID, body: LoginRequest, ip: str) -> None:
    """Accounts with the authenticator lock on also need a fresh code (or a recovery code, which resets the lock).
    Wrong codes count towards the same sign-in lock as wrong passwords, so codes can't be guessed."""
    with transaction() as cur:
        cur.execute("SELECT * FROM api.auth_get_totp(%s)", (user_id,))
        lock = cur.fetchone()
    if lock is None:
        return
    if body.recovery_code:
        with transaction() as cur:
            code_hash = totp.hash_recovery_code(body.recovery_code)
            cur.execute("SELECT api.auth_totp_recover(%s, %s) AS ok", (user_id, code_hash))
            if cur.fetchone()["ok"]:
                logger.warning("authenticator lock reset with a recovery code")
                return
            _record_failure(cur, body.phone, ip)
        raise ApiError(401, "totp_invalid", "That recovery code is wrong or already used.")
    if not body.totp_code:
        raise ApiError(401, "totp_required", "Enter the 6-digit code from your authenticator app.")
    step = totp.matching_step(lock["secret"], body.totp_code)
    with transaction() as cur:
        if step is not None:
            cur.execute("SELECT api.auth_totp_mark_step(%s, %s) AS ok", (user_id, step))
            if cur.fetchone()["ok"]:
                return
        _record_failure(cur, body.phone, ip)
    logger.info("login failed: authenticator code", extra={"phone": mask_phone(body.phone)})
    raise ApiError(401, "totp_invalid", "Wrong or expired code. Wait for a new code in the app and try again.")


@router.post("/auth/signup", response_model=TokenResponse, status_code=201)
def signup_owner(body: SignupRequest) -> TokenResponse:
    """Owner self-signup: creates the account, organization and owner membership."""
    with transaction() as cur:
        cur.execute(
            "SELECT user_id FROM api.signup_owner(%s, %s, %s, %s)",
            (body.phone, body.full_name, hash_password(body.password), body.organization_name),
        )
        user_id = cur.fetchone()["user_id"]
    return _start_session(user_id)


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh(body: RefreshRequest) -> TokenResponse:
    """Exchange the refresh token for a new access token **and a new refresh token** (the old one stops working).
    Using an old refresh token again signs out that whole session. Deactivated accounts can't refresh."""
    new_refresh, new_hash = new_refresh_token()
    with transaction() as cur:
        cur.execute(
            "SELECT * FROM api.rotate_session(%s, %s, make_interval(days => %s))",
            (hash_refresh_token(body.refresh_token), new_hash, get_settings().refresh_ttl_days),
        )
        row = cur.fetchone()
    # Commit first: a reuse revokes the session family even though this request fails.
    if row is None:
        raise HTTPException(401, _SESSION_GONE)
    with transaction(user_id=row["user_id"]) as cur:
        me = _load_me(cur, row["user_id"])
    access, ttl = create_access_token(row["user_id"], row["family_id"])
    return TokenResponse(
        access_token=access,
        expires_in=ttl,
        refresh_token=new_refresh,
        refresh_expires_in=get_settings().refresh_ttl_days * 24 * 3600,
        me=me,
    )


@router.post("/auth/logout", status_code=204)
def logout(body: RefreshRequest) -> None:
    """Ends this session (works even if the access token has expired). Unknown tokens are ignored."""
    with transaction() as cur:
        cur.execute("SELECT api.revoke_session(%s)", (hash_refresh_token(body.refresh_token),))


@router.post("/auth/logout-all", status_code=204)
def logout_all(user_id: UserId) -> None:
    """Ends every session of the signed-in user, on every device."""
    with transaction(user_id=user_id) as cur:
        cur.execute("UPDATE sessions SET revoked_at = now() WHERE user_id = %s AND revoked_at IS NULL", (user_id,))


@router.post(
    "/auth/change-password",
    status_code=204,
    response_model=None,
    responses=_RATE_LIMITED | {422: {"description": "Current password is incorrect"}},
)
def change_password(body: ChangePasswordRequest, claims: Claims, request: Request) -> JSONResponse | None:
    """Needs the current password. Signs out every other session; this one stays signed in.
    Wrong current passwords count towards the same lock as failed logins."""
    ip = ratelimit.client_ip(request)
    with transaction(user_id=claims.user_id) as cur:
        cur.execute("SELECT phone FROM users WHERE id = %s", (claims.user_id,))
        phone = cur.fetchone()["phone"]
        if ratelimit.is_limited(cur, ratelimit.LOGIN_PHONE, phone) or ratelimit.is_limited(cur, ratelimit.LOGIN_IP, ip):
            raise ratelimit.RateLimited(ratelimit.LOGIN_PHONE.window_seconds)
        cur.execute("SELECT * FROM api.auth_get_credentials(%s)", (phone,))
        creds = cur.fetchone()

    if not verify_password(creds["password_hash"], body.current_password):
        with transaction() as cur:
            _record_failure(cur, phone, ip)
        # 422, not 401: a 401 would make the app sign the user out.
        return JSONResponse(status_code=422, content=error_body("invalid", "Current password is incorrect."))

    with transaction(user_id=claims.user_id) as cur:
        cur.execute(
            "UPDATE users SET password_hash = %s WHERE id = %s", (hash_password(body.new_password), claims.user_id)
        )
        cur.execute(
            """UPDATE sessions SET revoked_at = now()
                WHERE user_id = %s AND revoked_at IS NULL AND family_id IS DISTINCT FROM %s""",
            (claims.user_id, claims.session_id),
        )
    logger.info("password changed")
    return None


@router.get("/me", response_model=Me)
def me(user_id: UserId) -> Me:
    with transaction(user_id=user_id) as cur:
        return _load_me(cur, user_id)


class MeUpdate(BaseModel):
    model_config = {"extra": "forbid"}

    full_name: Annotated[str, StringConstraints(min_length=1, max_length=120, strip_whitespace=True)]


@router.patch("/me", response_model=Me)
def update_me(body: MeUpdate, user_id: UserId) -> Me:
    with transaction(user_id=user_id) as cur:
        cur.execute("UPDATE users SET full_name = %s WHERE id = %s", (body.full_name, user_id))
        return _load_me(cur, user_id)


# ---- Authenticator lock (TOTP) ----


@router.get("/auth/totp", response_model=TotpStatus)
def totp_status(user_id: UserId) -> TotpStatus:
    """Whether the signed-in user's account has the authenticator lock on."""
    with transaction(user_id=user_id) as cur:
        cur.execute("SELECT enabled, enabled_at, recovery_codes_left FROM api.totp_status()")
        return TotpStatus(**cur.fetchone())


@router.post("/auth/totp/setup", response_model=TotpSetup, responses={422: {"description": "Already on"}})
def totp_setup(user_id: UserId) -> TotpSetup:
    """Step 1: a new secret for the authenticator app to scan. Nothing changes until step 2 confirms a code."""
    secret = totp.new_secret()
    with transaction(user_id=user_id) as cur:
        cur.execute("SELECT api.totp_begin(%s)", (secret,))
        cur.execute("SELECT phone FROM users WHERE id = %s", (user_id,))
        phone = cur.fetchone()["phone"]
    return TotpSetup(secret=secret, otpauth_url=totp.otpauth_url(secret, phone))


@router.post(
    "/auth/totp/enable",
    response_model=TotpEnabled,
    responses=_RATE_LIMITED | {422: {"description": "Wrong code, or setup not started"}},
)
def totp_enable(body: TotpCodeRequest, claims: Claims, request: Request) -> TotpEnabled | JSONResponse:
    """Step 2: the code the app now shows turns the lock on. Returns the recovery codes (shown once) and signs out
    every other session, so the lock applies to them too."""
    ip = ratelimit.client_ip(request)
    with transaction(user_id=claims.user_id) as cur:
        cur.execute("SELECT phone FROM users WHERE id = %s", (claims.user_id,))
        phone = cur.fetchone()["phone"]
        if ratelimit.is_limited(cur, ratelimit.LOGIN_PHONE, phone) or ratelimit.is_limited(cur, ratelimit.LOGIN_IP, ip):
            raise ratelimit.RateLimited(ratelimit.LOGIN_PHONE.window_seconds)
        cur.execute("SELECT pending_secret FROM api.totp_status()")
        pending = cur.fetchone()["pending_secret"]
    if pending is None:
        return JSONResponse(status_code=422, content=error_body("invalid", "Start the authenticator setup again."))
    step = totp.matching_step(pending, body.code)
    if step is None:
        with transaction() as cur:
            _record_failure(cur, phone, ip)
        return JSONResponse(
            status_code=422, content=error_body("totp_invalid", "That code doesn't match. Check the app and try again.")
        )
    codes = totp.new_recovery_codes()
    with transaction(user_id=claims.user_id) as cur:
        cur.execute("SELECT api.totp_enable(%s, %s)", (step, [totp.hash_recovery_code(c) for c in codes]))
        cur.execute(
            """UPDATE sessions SET revoked_at = now()
                WHERE user_id = %s AND revoked_at IS NULL AND family_id IS DISTINCT FROM %s""",
            (claims.user_id, claims.session_id),
        )
    logger.info("authenticator lock turned on")
    return TotpEnabled(recovery_codes=codes)


@router.post(
    "/auth/totp/disable",
    status_code=204,
    response_model=None,
    responses=_RATE_LIMITED | {422: {"description": "Wrong code"}},
)
def totp_disable(body: TotpCodeRequest, claims: Claims, request: Request) -> JSONResponse | None:
    """Turn the lock off. Needs a current code from the app (someone holding an unlocked phone can't do it alone)."""
    ip = ratelimit.client_ip(request)
    with transaction(user_id=claims.user_id) as cur:
        cur.execute("SELECT phone FROM users WHERE id = %s", (claims.user_id,))
        phone = cur.fetchone()["phone"]
        if ratelimit.is_limited(cur, ratelimit.LOGIN_PHONE, phone) or ratelimit.is_limited(cur, ratelimit.LOGIN_IP, ip):
            raise ratelimit.RateLimited(ratelimit.LOGIN_PHONE.window_seconds)
    with transaction() as cur:
        cur.execute("SELECT * FROM api.auth_get_totp(%s)", (claims.user_id,))
        lock = cur.fetchone()
    if lock is None:
        return None
    step = totp.matching_step(lock["secret"], body.code)
    ok = False
    with transaction() as cur:
        if step is not None:
            cur.execute("SELECT api.auth_totp_mark_step(%s, %s) AS ok", (claims.user_id, step))
            ok = cur.fetchone()["ok"]
        if not ok:
            _record_failure(cur, phone, ip)
    if not ok:
        message = "Wrong or expired code. Wait for a new code and try again."
        return JSONResponse(status_code=422, content=error_body("totp_invalid", message))
    with transaction(user_id=claims.user_id) as cur:
        cur.execute("SELECT api.totp_disable()")
    logger.info("authenticator lock turned off")
    return None
