import uuid
import secrets
import time
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from fastapi.responses import RedirectResponse
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.base import get_db
from app.models.domain import ClientWorkspace, Organization, TeamMember, User, UserRole
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse

from app.models.domain import AuditLog
from app.models.identity import AccountSecurity, LoginSession, ensure_membership
from app.services.auth_support import limit, env, issue, consume
from app.schemas.auth import MailRequest, TokenRequest, ResetRequest, ChangeRequest
from fastapi import Request, BackgroundTasks

router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(limit)])


def audit(db, request, actor, action, target="", changes=None):
    db.add(AuditLog(actor_user_id=actor.id if actor else None, action=action, metadata_json={
        "object": target, "ip": request.client.host if request.client else "",
        "user_agent": request.headers.get("user-agent", "")[:255], "changes": changes or {}}))


async def start_session(db, request, response, user, event="login"):
    await ensure_membership(db, user)
    sid = secrets.token_hex(32)
    db.add(LoginSession(id=sid, user_id=user.id, expires=int(time.time()) + settings.refresh_token_days * 86400))
    audit(db, request, user, event)
    await db.commit()
    _set_auth_cookies(response, sid)


async def resolve_session(db, token, kind):
    try:
        sid = decode_token(token or "", kind)
    except ValueError as exc:
        raise HTTPException(401, "invalid_session") from exc
    session = await db.get(LoginSession, sid)
    now = int(time.time())
    if not session or session.expires <= now or session.last_seen + 3600 <= now:
        raise HTTPException(401, "expired_session")
    user = await db.get(User, session.user_id)
    if not user or not user.is_active:
        raise HTTPException(401, "inactive_account")
    if now - session.last_seen >= 60:
        session.last_seen = now
        await db.commit()
    return session, user



def _is_configured_admin(email: str) -> bool:
    configured = {item.strip().lower() for item in settings.admin_emails.split(",") if item.strip()}
    return email.lower() in configured


async def _sync_configured_admin(db: AsyncSession, user: User) -> User:
    if _is_configured_admin(user.email) and user.role != UserRole.SUPER_ADMIN.value:
        user.role = UserRole.SUPER_ADMIN.value
        await db.commit()
        await db.refresh(user)
    return user


def _set_auth_cookies(response: Response, user_id: str) -> None:
    common = {"httponly": True, "secure": settings.cookie_secure, "samesite": "lax", "path": "/"}
    response.set_cookie("auezov_kazsmm_access", create_access_token(str(user_id)), max_age=settings.access_token_minutes * 60, **common)
    response.set_cookie("auezov_kazsmm_refresh", create_refresh_token(str(user_id)), max_age=settings.refresh_token_days * 86400, **common)


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie("auezov_kazsmm_access", path="/")
    response.delete_cookie("auezov_kazsmm_refresh", path="/")


async def _current_user(auezov_kazsmm_access: str | None = Cookie(default=None), db: AsyncSession = Depends(get_db)) -> User:
    _, user = await resolve_session(db, auezov_kazsmm_access, "access")
    return user


async def require_admin(user: User = Depends(_current_user)) -> User:
    if user.role not in {UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required")
    return user


async def _user_payload(db: AsyncSession, user: User) -> UserResponse:
    membership = await db.scalar(select(TeamMember).where(TeamMember.user_id == user.id))
    if not membership:
        raise HTTPException(status_code=500, detail="Workspace membership is missing")
    workspace = await db.scalar(select(ClientWorkspace).where(ClientWorkspace.organization_id == membership.organization_id))
    if not workspace:
        raise HTTPException(status_code=500, detail="Workspace setup is incomplete")
    security = await db.get(AccountSecurity, user.id)
    return UserResponse(
        email_verified=bool(user.google_sub or (security and security.verified)),
        id=str(user.id), full_name=user.full_name, email=user.email, locale=user.locale, role=user.role,
        organization_id=str(membership.organization_id), workspace_id=str(workspace.id),
    )


async def _provision_workspace(db: AsyncSession, user: User) -> None:
    organization = Organization(name=f"{user.full_name} workspace")
    db.add_all([user, organization])
    await db.flush()
    db.add_all([
        TeamMember(user_id=user.id, organization_id=organization.id, role="OWNER"),
        ClientWorkspace(organization_id=organization.id, name="Основное рабочее пространство"),
    ])
    await ensure_membership(db, user)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, request: Request, response: Response, background: BackgroundTasks, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    email = payload.email.lower().strip()
    if env.get("ALLOW_REGISTRATION") != "1" or _is_configured_admin(email):
        raise HTTPException(403, "registration_disabled")
    if await db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(email=email, full_name=payload.full_name.strip(), hashed_password=hash_password(payload.password), locale=payload.locale, role=UserRole.USER.value)
    await _provision_workspace(db, user)
    if env.get("SMTP_HOST"):
        await issue(db, user, "verify", background)
    await start_session(db, request, response, user, "register")
    return AuthResponse(user=await _user_payload(db, user))


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest, request: Request, response: Response, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    user = await db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if not user or not user.hashed_password or not verify_password(payload.password, user.hashed_password):
        audit(db, request, user, "login.failed")
        await db.commit()
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")
    user = await _sync_configured_admin(db, user)
    if user.hashed_password.startswith("scrypt$"):
        user.hashed_password = hash_password(payload.password)
    await start_session(db, request, response, user)
    return AuthResponse(user=await _user_payload(db, user))


@router.post("/refresh", response_model=AuthResponse)
async def refresh(response: Response, auezov_kazsmm_refresh: str | None = Cookie(default=None), db: AsyncSession = Depends(get_db)) -> AuthResponse:
    session, user = await resolve_session(db, auezov_kazsmm_refresh, "refresh")
    _set_auth_cookies(response, session.id)
    return AuthResponse(user=await _user_payload(db, user))


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response, db: AsyncSession = Depends(get_db)) -> None:
    for kind in ("refresh", "access"):
        token = request.cookies.get("auezov_kazsmm_" + kind)
        try:
            session, user = await resolve_session(db, token, kind)
        except HTTPException:
            continue
        audit(db, request, user, "logout")
        await db.delete(session)
        await db.commit()
        break
    _clear_auth_cookies(response)


@router.post("/forgot")
async def forgot(data: MailRequest, background: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    if not env.get("SMTP_HOST"):
        raise HTTPException(503, "smtp_not_configured")
    user = await db.scalar(select(User).where(User.email == data.email.lower(), User.is_active))
    if user:
        await issue(db, user, "reset", background)
        await db.commit()
    return {"ok": True}


@router.post("/send-verification")
async def verification(background: BackgroundTasks, user: User = Depends(_current_user), db: AsyncSession = Depends(get_db)):
    await issue(db, user, "verify", background)
    await db.commit()
    return {"ok": True}


@router.post("/verify")
async def verify(data: TokenRequest, db: AsyncSession = Depends(get_db)):
    uid = await consume(db, "verify", data.token)
    security = await db.get(AccountSecurity, uid)
    if not security:
        security = AccountSecurity(user_id=uid)
        db.add(security)
    security.verified = True
    await db.commit()
    return {"ok": True}


async def replace_password(db, request, user, password):
    from app.models.identity import EmailAction
    user.hashed_password = hash_password(password)
    await db.execute(delete(EmailAction).where(EmailAction.user_id == user.id))
    await db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
    audit(db, request, user, "password.changed")
    await db.commit()


@router.post("/reset")
async def reset(data: ResetRequest, request: Request, db: AsyncSession = Depends(get_db)):
    uid = await consume(db, "reset", data.token)
    user = await db.get(User, uid)
    if not user or not user.is_active:
        raise HTTPException(400, "inactive_account")
    await replace_password(db, request, user, data.password)
    return {"ok": True}


@router.post("/change-password")
async def change_password(data: ChangeRequest, request: Request, response: Response,
                          user: User = Depends(_current_user), db: AsyncSession = Depends(get_db)):
    if not user.hashed_password or not verify_password(data.current_password, user.hashed_password):
        raise HTTPException(403, "wrong_password")
    await replace_password(db, request, user, data.password)
    await start_session(db, request, response, user)
    return {"ok": True}


@router.get("/me", response_model=AuthResponse)
async def me(user: User = Depends(_current_user), db: AsyncSession = Depends(get_db)) -> AuthResponse:
    return AuthResponse(user=await _user_payload(db, user))


@router.get("/google")
async def google_start() -> RedirectResponse:
    if not settings.google_client_id or not settings.google_client_secret:
        raise HTTPException(status_code=503, detail="Google OAuth is not configured yet")
    state = secrets.token_urlsafe(32)
    params = urlencode({
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "access_type": "online",
        "prompt": "select_account",
    })
    response = RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{params}")
    response.set_cookie("google_oauth_state", state, max_age=600, httponly=True, secure=settings.cookie_secure, samesite="lax", path="/")
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str,
    state: str,
    response: Response,
    google_oauth_state: str | None = Cookie(default=None),
    db: AsyncSession = Depends(get_db),
) -> RedirectResponse:
    if not google_oauth_state or not secrets.compare_digest(state, google_oauth_state):
        raise HTTPException(status_code=400, detail="Invalid Google OAuth state")
    async with httpx.AsyncClient(timeout=15) as client:
        token_response = await client.post("https://oauth2.googleapis.com/token", data={
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": settings.google_redirect_uri,
            "grant_type": "authorization_code",
        })
    if token_response.status_code != 200:
        raise HTTPException(status_code=400, detail="Google authorization code exchange failed")
    token_data = token_response.json()
    try:
        claims = google_id_token.verify_oauth2_token(token_data["id_token"], google_requests.Request(), settings.google_client_id)
    except (ValueError, KeyError) as exc:
        raise HTTPException(status_code=400, detail="Invalid Google identity token") from exc
    if not claims.get("email_verified") or not claims.get("email") or not claims.get("sub"):
        raise HTTPException(status_code=400, detail="Google email is not verified")
    email = str(claims["email"]).lower()
    user = await db.scalar(select(User).where((User.google_sub == str(claims["sub"])) | (User.email == email)))
    if not user or not user.is_active or user.google_sub not in (None, claims["sub"]):
        raise HTTPException(403, "google_account_not_provisioned")
    if user:
        if not user.google_sub:
            user.google_sub = str(claims["sub"])
            await db.commit()
    user = await _sync_configured_admin(db, user)
    destination = "/admin" if user.role in {UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value} else "/dashboard"
    redirect = RedirectResponse(f"{settings.frontend_url}{destination}")
    await start_session(db, request, redirect, user)
    redirect.delete_cookie("google_oauth_state", path="/")
    return redirect
