from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from app.identity import owner
from app.db.base import AsyncSessionLocal, get_db
from app.studio_models import Record, Event, record_event, now
from app.models.domain import User
from app.delivery import Connection
from app.api.media import LIMIT, FORMATS

router = APIRouter(prefix="/operations", tags=["operations"])


class Policy(BaseModel):
    megabytes: int = Field(ge=1, le=LIMIT//1048576)
    formats: list[str] = Field(min_length=1, max_length=12)


@router.get("")
async def overview(user=Depends(owner), db=Depends(get_db)):
    import os
    from app.api.assistant import AIRequest
    row = await db.get(Record, "file-policy")
    entries = await db.scalars(select(AIRequest).order_by(AIRequest.created.desc()).limit(50))
    return dict(policy=row.data if row else dict(megabytes=LIMIT//1048576,formats=list(FORMATS.values())),
                max=LIMIT//1048576,available=list(FORMATS.values()),storage=os.getenv("STORAGE_DRIVER","local"),
                logs=list(entries),database=db.bind.dialect.name)


@router.put("")
async def policy(payload: Policy,request: Request,user=Depends(owner),db=Depends(get_db)):
    from app.editorial import require
    require(set(payload.formats)<=set(FORMATS.values()),422,"format")
    await db.merge(Record(id="file-policy",actor=str(user.id),kind="policy",department="global",
                          data=payload.model_dump(),updated=now()))
    record_event(db,str(user.id),"global","settings","file-policy",str(user.id),request)
    await db.commit()
    return {"ok":True}


async def reminders():
    async with AsyncSessionLocal() as db:
        today=datetime.now(timezone.utc)
        zone=ZoneInfo("Asia/Almaty")
        async def notify(dep,kind,key,who,deadline):
            if not who or not deadline or not today <= deadline <= today+timedelta(hours=24):
                return
            found=await db.scalar(select(Event.id).where(Event.recipient==who,Event.action==kind,
                Event.object_id==key,Event.created>=(today-timedelta(days=1)).isoformat()))
            if not found:
                record_event(db,"worker",dep,kind,key,who)
        for row in (await db.scalars(select(Record).where(Record.kind=="task"))).all():
            if row.data.get("deadline") and row.data.get("status") not in ("done","cancelled"):
                try:
                    deadline=datetime.fromisoformat(row.data["deadline"]).replace(tzinfo=zone)
                except ValueError:
                    continue
                await notify(row.department,"deadline",row.id,row.data.get("assignee"),deadline)
        admins=(await db.scalars(select(User.id).where(User.role.in_(("ADMIN","SUPER_ADMIN")),User.is_active))).all()
        for row in (await db.scalars(select(Connection).where(Connection.expires_at.is_not(None)))).all():
            for admin in admins:
                await notify(row.department,"expiry",row.platform,str(admin),row.expires_at.replace(tzinfo=timezone.utc))
        await db.commit()
