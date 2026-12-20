"""Persistent queue. One atomic claim per approved publication and destination."""
import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, Request
from jose import jwt, JWTError
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import JSON, UniqueConstraint, select, update
from sqlalchemy.orm import Mapped, mapped_column

from app.api.auth import _current_user, require_admin
from app.core.config import settings
from app.core.security import TokenCipher
from app.db.base import Base, get_db, AsyncSessionLocal
from app.identity import department_ids
from app.services.official import Attachment, DeliveryError, MockSocialProvider, NETWORKS, OfficialProvider, Receipt

router = APIRouter(tags=["delivery"])
logging.getLogger("httpx").setLevel(logging.WARNING)


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def as_utc(value):
    return value.astimezone(timezone.utc).replace(tzinfo=None) if value.tzinfo else value


def iso(value):
    return value.isoformat() + "Z" if value else None


class Connection(Base):
    __tablename__ = "studio_connections"
    department: Mapped[str] = mapped_column(primary_key=True)
    platform: Mapped[str] = mapped_column(primary_key=True)
    mode: Mapped[str] = mapped_column(default="disconnect")
    account: Mapped[str] = mapped_column(default="")
    status: Mapped[str] = mapped_column(default="WAITING")
    secret: Mapped[str] = mapped_column(default="")
    refresh_secret: Mapped[str] = mapped_column(default="")
    updated_at: Mapped[datetime] = mapped_column(default=now)
    expires_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(default=now)


class Job(Base):
    __tablename__ = "studio_delivery"
    __table_args__ = (UniqueConstraint("post_id","platform"),)
    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: uuid.uuid4().hex)
    post_id: Mapped[str] = mapped_column(index=True)
    department: Mapped[str]
    platform: Mapped[str]
    account: Mapped[str] = mapped_column(default="")
    mode: Mapped[str] = mapped_column(default="")
    title: Mapped[str]
    text: Mapped[str]
    media: Mapped[list] = mapped_column(JSON)
    due: Mapped[datetime] = mapped_column(index=True)
    status: Mapped[str] = mapped_column(index=True)
    attempts: Mapped[int] = mapped_column(default=0)
    error: Mapped[str] = mapped_column(default="")
    external_id: Mapped[str] = mapped_column(default="")
    metrics: Mapped[dict] = mapped_column(JSON,default=dict)
    updated_at: Mapped[datetime] = mapped_column(default=now)
    history: Mapped[list] = mapped_column(JSON, default=list)


class Connect(BaseModel):
    department: str = Field(min_length=1,max_length=100)
    platform: str
    mode: Literal["mock","live","disconnect","check"]
    account: str = Field(default="",max_length=200,pattern=r"^[@a-zA-Z0-9_:\-]*$")
    token: SecretStr | None = None
    expires_at: datetime | None = None


def public(department, platform, row):
    status = row.status if row else "WAITING"
    if row and row.expires_at and row.expires_at<=now():
        status = "EXPIRED"
    return dict(department=department, platform=platform, mode=row.mode if row else "disconnect",
                account=row.account if row else "", status=status,
                updated_at=iso(row.updated_at) if row else None, expires_at=iso(row.expires_at) if row else None,
                created_at=iso(row.created_at) if row else None)


@router.get("/connections")
async def connections(department:str,user=Depends(_current_user),db=Depends(get_db)):
    if department not in await department_ids(db,user):
        raise HTTPException(403,"permission_denied")
    return [public(department,p,await db.get(Connection,(department,p))) for p in NETWORKS]


@router.post("/connections")
async def save_connection(payload:Connect,user=Depends(require_admin),db=Depends(get_db)):
    return await connect(payload,user,db)


async def connect(payload,user,db,refresh_token=None):
    from app.studio_models import record_event
    dep,p = payload.department,payload.platform.lower()
    if dep not in await department_ids(db,user):
        raise HTTPException(403,"permission_denied")
    if p not in NETWORKS:
        raise HTTPException(400,"unsupported_platform")
    row = await db.get(Connection,(dep,p))
    if not row:
        row = Connection(department=dep,platform=p)
        db.add(row)
    if payload.mode=="check":
        if row.mode not in ("mock","live"):
            raise HTTPException(409,"not_connected")
        if row.mode=="live":
            try:
                async with httpx.AsyncClient(timeout=10) as client:
                    await official(row,client).check()
                row.status="CONNECTED"
            except Exception:
                row.status="ERROR"
    else:
        row.account = row.secret = row.refresh_secret = ""
        row.expires_at = None
        row.mode = payload.mode
        row.status = "WAITING"
        row.created_at = now()
        if row.mode=="mock":
            row.status,row.account = "MOCK","MockSocialProvider"
        elif row.mode=="live":
            if not payload.account or not payload.token or not payload.token.get_secret_value():
                raise HTTPException(422,"missing_credentials")
            row.account = payload.account
            row.expires_at = as_utc(payload.expires_at) if payload.expires_at else None
            try:
                if refresh_token:
                    row.refresh_secret = TokenCipher.from_settings().encrypt(refresh_token)
                row.secret = TokenCipher.from_settings().encrypt(payload.token.get_secret_value())
                async with httpx.AsyncClient(timeout=10) as client:
                    await official(row,client).check()
            except RuntimeError:
                raise HTTPException(503,"encryption_key_required")
            except Exception:
                raise HTTPException(400,"connection_check_failed")
            row.status="CONNECTED"
    row.updated_at=now()
    record_event(db,str(user.id),dep,"connection."+payload.mode,p)
    await db.commit()
    return public(dep,p,row)


def official(row,client):
    if row.expires_at and row.expires_at<=now():
        raise DeliveryError("EXPIRED")
    return OfficialProvider(row.platform,row.account,TokenCipher.from_settings().decrypt(row.secret),client)


async def jobs(db,post_id):
    return list(await db.scalars(select(Job).where(Job.post_id==str(post_id)).order_by(Job.platform)))


async def results(db,post_id):
    return [dict(platform=j.platform,status=j.status,attempts=j.attempts,error=j.error,due=iso(j.due),
                 external_id=j.external_id,metrics=j.metrics,history=j.history) for j in await jobs(db,post_id)]


async def enqueue(db,post_id,department,variants,title,due,media=None):
    existing = {j.platform:j for j in await jobs(db,post_id)}
    for network, text in variants.items():
        p = network.lower()
        if p not in NETWORKS:
            raise HTTPException(422,"unsupported_platform")
        job = existing.get(p)
        if job and job.status not in ("CANCELLED","SCHEDULED","WAITING"):
            raise HTTPException(409,"delivery_locked")
        if not job:
            job = Job(post_id=str(post_id),platform=p,department=department)

        connection = await db.get(Connection,(department,p))
        job.account = connection.account if connection else ""
        job.mode = connection.mode if connection else "disconnect"
        job.title,job.text,job.media = title,text,media or []
        job.due,job.status = as_utc(due),"SCHEDULED"
        job.attempts = 0
        job.external_id = ""
        job.error = ""
        db.add(job)
    await db.flush()


async def cancel(db,post_id):
    entries=await jobs(db,post_id)
    if any(j.status in ("PUBLISHING","PROCESSING","INBOX","PRIVATE","PUBLISHED") or j.error=="UNCONFIRMED" for j in entries):
        raise HTTPException(409,"delivery_locked")
    for j in entries:
        if j.status in ("SCHEDULED","WAITING","FAILED"):
            changed=await db.execute(update(Job).where(Job.id==j.id,Job.status==j.status).values(status="CANCELLED"))
            if not changed.rowcount:
                raise HTTPException(409,"delivery_locked")
    await db.flush()


async def retry(db,post_id,platform):
    job=await db.scalar(select(Job).where(Job.post_id==post_id,Job.platform==platform.lower()))
    if not job or job.status not in ("WAITING","FAILED") or job.error=="UNCONFIRMED":
        raise HTTPException(409,"delivery_locked")
    row=await db.get(Connection,(job.department,job.platform))
    if not row or row.mode=="disconnect":
        raise HTTPException(409,"not_connected")
    job.account,job.mode,job.due,job.status,job.attempts,job.error=row.account,row.mode,now(),"SCHEDULED",0,""
    await db.flush()


async def get_asset(db,department,key):
    from app.api.media import Asset,read_blob
    asset=await db.get(Asset,key)
    if not asset or asset.department!=department or asset.deleted:
        raise DeliveryError("MISSING_ASSET")
    return asset.mime,await read_blob(asset.key)


@router.get("/delivery/media/{key}")
async def download(key:str,signature:str,db=Depends(get_db)):
    try:
        claims=jwt.decode(signature,settings.jwt_secret,algorithms=["HS256"],audience="social-media")
        if claims["asset"]!=key:
            raise HTTPException(403)
        mime,data=await get_asset(db,claims["department"],key)
    except (JWTError,KeyError,DeliveryError):
        raise HTTPException(403)
    return Response(data,media_type=mime,headers={"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store"})


async def attachment(db,dep,key):
    mime,data=await get_asset(db,dep,key)
    sig=jwt.encode(dict(asset=key,department=dep,aud="social-media",exp=now()+timedelta(hours=1)),settings.jwt_secret)
    url=f"{settings.public_api_url}{settings.api_prefix}/delivery/media/{key}?signature={sig}"
    return Attachment(mime,data,url)


def aggregate(statuses):
    statuses = statuses - {"CANCELLED"}
    if statuses == {"PUBLISHED"}:
        return "PUBLISHED"
    if "PUBLISHING" in statuses or "PROCESSING" in statuses:
        return "PUBLISHING"
    if "SCHEDULED" in statuses:
        return "SCHEDULED"
    if "PUBLISHED" in statuses:
        return "PARTIAL"
    if "FAILED" in statuses:
        return "FAILED"
    if "WAITING" in statuses or "INBOX" in statuses or "PRIVATE" in statuses:
        return "WAITING"
    return "MOCK" if "MOCK" in statuses else "CANCELLED"


async def execute(db,job):
    connection=await db.get(Connection,(job.department,job.platform))
    if not connection or connection.mode=="disconnect" or (job.mode,job.account)!=(connection.mode, connection.account):
        return Receipt("WAITING",job.external_id)
    if job.mode=="mock":
        return await MockSocialProvider(job.id).publish(job.title,job.text,[])
    async with httpx.AsyncClient(timeout=60) as client:
        if connection.refresh_secret and connection.expires_at and connection.expires_at < now()+timedelta(minutes=2):
            from app.services.social_oauth import exchange
            cipher=TokenCipher.from_settings()
            data=await exchange(client,job.platform,job.account,refresh=cipher.decrypt(connection.refresh_secret))
            connection.secret=cipher.encrypt(data["access_token"])
            if data.get("refresh_token"):
                connection.refresh_secret=cipher.encrypt(data["refresh_token"])
            connection.expires_at=now()+timedelta(seconds=int(data.get("expires_in",3600)))
            await db.commit()
        provider=official(connection,client)
        if job.external_id:
            receipt=await provider.poll(job.external_id)
        else:
            files=[await attachment(db,job.department,key) for key in job.media]
            receipt=await provider.publish(job.title,job.text,files)
        if receipt.status=="PUBLISHED":
            try:
                receipt.metrics=await provider.analytics(receipt.external_id)
            except Exception:
                # A stats outage must never trigger another publication.
                receipt.metrics={}
        return receipt


async def process_one(db):
    from app.studio_models import Post,record_event
    stale=now()-timedelta(minutes=10)
    query=select(Job).where(((Job.status.in_(("SCHEDULED","PROCESSING")))&(Job.due<=now())) |
                            ((Job.status=="PUBLISHING")&(Job.updated_at<stale))).order_by(Job.due).limit(1)
    job=await db.scalar(query.execution_options(populate_existing=True))
    if not job:
        return False
    abandoned=job.status=="PUBLISHING"
    post=await db.get(Post,job.post_id,with_for_update=True,populate_existing=True)
    claim=await db.execute(update(Job).where(Job.id==job.id,Job.status==job.status,Job.updated_at==job.updated_at)
                           .values(status="PUBLISHING",updated_at=now(),attempts=Job.attempts+1))
    if claim.rowcount!=1:
        await db.rollback()
        return False
    if not post or post.status not in ("SCHEDULED","PUBLISHING","FAILED","PARTIAL","WAITING"):
        job.status="CANCELLED"
        await db.commit()
        return True
    post.status="PUBLISHING"
    await db.commit()
    await db.refresh(job)
    error=""
    try:
        if abandoned:
            raise DeliveryError("UNCONFIRMED")
        receipt=await asyncio.wait_for(execute(db,job),timeout=240)
    except DeliveryError as exc:
        error=str(exc)
    except (httpx.ConnectError,httpx.ConnectTimeout):
        error="NETWORK"
    except Exception:
        error="UNCONFIRMED"
    if error:
        status="FAILED"
        if error in ("NETWORK","RATE_LIMIT") and job.attempts<5:
            status="PROCESSING" if job.external_id else "SCHEDULED"
            job.due=now()+timedelta(seconds=15*2**job.attempts)
        if error in ("EXPIRED","AUTH"):
            status="WAITING"
        receipt=Receipt(status,job.external_id)
    elif receipt.status=="PROCESSING":
        job.due=now()+timedelta(seconds=30)
        if job.attempts>=120:
            error="UNCONFIRMED"
            receipt.status="FAILED"
    job.external_id,job.metrics=receipt.external_id,receipt.metrics or {}
    job.updated_at,job.error,job.status=now(),error,receipt.status
    job.history=[*job.history,dict(at=iso(job.updated_at),status=job.status,error=error)]
    await db.flush()
    post=await db.get(Post,job.post_id,with_for_update=True,populate_existing=True)
    post.status=aggregate({j.status for j in await jobs(db,job.post_id)})
    post.updated=iso(now())
    if job.status=="FAILED" or error in ("EXPIRED","AUTH"):
        from app.models.domain import User
        admins=await db.scalars(select(User.id).where(User.is_active,User.role.in_(("SUPER_ADMIN","ADMIN"))))
        for admin in admins:
            if str(admin)!=post.author:
                record_event(db,"worker",job.department,"delivery."+job.platform+"."+job.status,job.post_id,str(admin))
    if job.status not in ("SCHEDULED","PROCESSING"):
        record_event(db,"worker",job.department,"delivery."+job.platform+"."+job.status,job.post_id,post.author)
    await db.commit()
    return True


async def run_once():
    async with AsyncSessionLocal() as db:
        return await process_one(db)



@router.get("/connections/oauth/{platform}")
async def oauth(platform:str,department:str,account:str,user=Depends(require_admin),db=Depends(get_db)):
    import re
    import secrets
    from fastapi.responses import RedirectResponse
    from app.services.social_oauth import consent,PROVIDERS
    if platform not in PROVIDERS or not re.fullmatch(r"[@a-zA-Z0-9_:\-]{1,200}",account):
        raise HTTPException(422,"missingFields")
    if department not in await department_ids(db,user):
        raise HTTPException(403,"permission_denied")
    state=secrets.token_urlsafe(32)
    claims=dict(department=department,account=account,platform=platform,state=state,
                sub=str(user.id),aud="social-oauth",exp=now()+timedelta(minutes=10))
    try:
        response=RedirectResponse(consent(platform,state))
    except DeliveryError:
        raise HTTPException(503,"missing_credentials")
    response.set_cookie("auezov_social_state",jwt.encode(claims,settings.jwt_secret),httponly=True,
                        samesite="lax",secure=settings.cookie_secure,max_age=600)
    return response


@router.get("/connections/callback")
async def callback(request:Request,code:str,state:str,user=Depends(require_admin),db=Depends(get_db)):
    from fastapi.responses import RedirectResponse
    from app.services.social_oauth import exchange
    try:
        claims=jwt.decode(request.cookies.get("auezov_social_state",""),settings.jwt_secret,algorithms=["HS256"],audience="social-oauth")
        if claims["state"]!=state or claims["sub"]!=str(user.id):
            raise HTTPException(403,"forbidden")
        p,dep,account=claims["platform"],claims["department"],claims["account"]
    except (JWTError,KeyError):
        raise HTTPException(403,"forbidden")
    if dep not in await department_ids(db,user):
        raise HTTPException(403,"permission_denied")
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            data=await exchange(client,p,account,code=code)
        expiry=now()+timedelta(seconds=int(data["expires_in"])) if data.get("expires_in") else None
        payload=Connect(department=dep,platform=p,mode="live",account=account,token=data["access_token"],expires_at=expiry)
        await connect(payload,user,db,refresh_token=data.get("refresh_token"))
    except Exception:
        raise HTTPException(400,"connection_check_failed")
    response=RedirectResponse(settings.frontend_url+"/dashboard/accounts")
    response.delete_cookie("auezov_social_state")
    return response




async def reschedule(db,post_id,due):
    entries = [j for j in await jobs(db,post_id) if j.status != "CANCELLED"]
    if not entries or any(j.status != "SCHEDULED" or j.attempts for j in entries):
        raise HTTPException(409,"stale")
    changed = await db.execute(update(Job).where(
        Job.post_id == post_id, Job.status == "SCHEDULED", Job.attempts == 0
    ).values(due=as_utc(due),updated_at=now()))
    if changed.rowcount != len(entries):
        raise HTTPException(409,"stale")
