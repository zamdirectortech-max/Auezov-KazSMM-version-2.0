from typing import Literal
from datetime import datetime, timezone
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from pydantic import BaseModel, Field, ConfigDict, AwareDatetime, model_validator
from app.models.domain import User
from app.identity import department_ids
from app.studio_models import Post, Record, Revision, now, record_event

Channel = Literal["instagram","facebook","telegram","tiktok","youtube","shorts","linkedin"]
Language = Literal["kk","ru","en"]
ADMIN = {"SUPER_ADMIN", "ADMIN"}
EDITORS = ADMIN | {"MANAGER", "AUTHOR"}
LEADS = ADMIN | {"HEAD"}
DEFAULT_ROUTE = ["MANAGER", "HEAD", "ADMIN"]


def require(condition, code=403, message="forbidden"):
    if not condition:
        raise HTTPException(code, message)


class Fields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=20000, str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=250)
    body: str = ""
    category: str = "news"
    topic: str = ""
    goal: str = ""
    audience: str = ""
    language: Language = "kk"
    tags: str = ""
    mentions: str = ""
    link: str = Field(default="", pattern=r"^(https?://\S+)?$")
    location: str = ""
    event: str = ""
    zone: str = "Asia/Almaty"
    assignee: str = ""
    reviewer: str = ""
    deadline: str = ""
    campaign: str = ""
    note: str = ""
    variants: dict[Channel,str] = Field(default_factory=dict)
    translations: dict[Language,str] = Field(default_factory=dict)
    media: list[str] = Field(default_factory=list, max_length=20)


class Action(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["save","submit","approve","reject","return","comment","schedule","reschedule","cancel","retry","archive","delete","assign"]
    id: str = ""
    department: str = Field(max_length=64)
    revision: int = 0
    data: Fields | None = None
    comment: str = Field(default="", max_length=5000)
    due: AwareDatetime | None = None
    platform: Channel | None = None
    assignee: str = ""
    reviewer: str = ""


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=12000)
    kind: Literal["task","campaign","brand","template","workflow","category","settings"]
    department: str
    id: str = ""
    title: str = Field(min_length=1, max_length=250)
    body: str = ""
    status: Literal["new","active","review","done","cancelled"] = "new"
    assignee: str = ""
    deadline: str = ""
    priority: Literal["normal","high","low"] = "normal"
    post: str = ""
    comment: str = ""
    media: list[str] = Field(default_factory=list,max_length=20)
    steps: list[Literal["HEAD","ADMIN","MANAGER"]] = Field(default_factory=list,max_length=3)


async def member(db, value, department):
    try:
        person = await db.get(User, UUID(value))
    except ValueError:
        person = None
    require(person and person.is_active and department in await department_ids(db, person), 422, "invalidMember")
    return person


async def validate_media(db, ids, department):
    from app.api.media import Asset
    if ids:
        assets = (await db.scalars(select(Asset).where(Asset.id.in_(ids), Asset.department == department, Asset.deleted.is_(False)))).all()
        require(len(assets) == len(ids), 422, "invalidMedia")


async def transition(db, user, payload, request):
    from app import delivery
    uid, role, action = str(user.id), user.role, payload.action
    dep = payload.department
    require(dep in await department_ids(db,user))
    post = await db.get(Post,payload.id,with_for_update=True) if payload.id else None
    if not post:
        require(not payload.id and action=="save" and role in EDITORS)
        post = Post(author=uid, department=dep, status="DRAFT",data={},stage=0,steps=[])
        db.add(post)
    else:
        require(post.department==dep and (role!="AUTHOR" or post.author==uid))
        require(post.revision==payload.revision,409,"stale")
    own = post.author==uid
    can_edit = role in EDITORS and (own or role!="AUTHOR")
    editable = post.status in {"DRAFT","CHANGES","REJECTED","APPROVED","CANCELLED"}
    recipient = post.author
    require(post.status!="DELETED",404,"missing")
    if action=="save":
        require(can_edit and editable and payload.data)
        data = payload.data
        await validate_media(db,data.media,dep)
        for value in [data.assignee,data.reviewer]:
            if value:
                await member(db,value,dep)
        post.data=data.model_dump()
        post.status="DRAFT"
        post.stage=0
        post.due=None
    elif action=="submit":
        require(can_edit and editable and post.status!="APPROVED")
        require(post.data["body"] and post.data["variants"],422,"missingFields")
        workflow=await db.scalar(select(Record).where(Record.department==dep,Record.kind=="workflow"))
        post.steps=workflow.data["steps"] if workflow else DEFAULT_ROUTE
        post.stage=0
        post.status="REVIEW"
    elif action in {"approve","reject","return"}:
        require(post.status=="REVIEW" and (role=="SUPER_ADMIN" or role==post.steps[post.stage]))
        if action=="approve":
            post.stage+=1
            if post.stage==len(post.steps):
                post.status="APPROVED"
        else:
            require(payload.comment.strip(),422,"needComment")
            post.status="REJECTED" if action=="reject" else "CHANGES"
    elif action=="assign":
        require(role in LEADS and post.status=="REVIEW")
        recipient=payload.reviewer or payload.assignee
        for value in [payload.assignee,payload.reviewer]:
            if value:
                await member(db,value,dep)
        require(recipient,422,"invalidMember")
        post.data={**post.data,"assignee":payload.assignee,"reviewer":payload.reviewer,
                   "deadline":payload.due.isoformat() if payload.due else ""}
    elif action=="comment":
        require(role!="ANALYST" and payload.comment.strip())
    elif action=="reschedule":
        require(role in ADMIN|{"MANAGER"} and post.status=="SCHEDULED" and payload.due)
        due=payload.due.astimezone(timezone.utc)
        await delivery.reschedule(db,post.id,due)
        post.due=due.isoformat()
    elif action=="schedule":
        require(role in ADMIN|{"MANAGER"} and post.status=="APPROVED")
        due=(payload.due or datetime.now(timezone.utc)).astimezone(timezone.utc)
        await validate_media(db,post.data["media"],dep)
        variants={k:(v or post.data["body"]) for k,v in post.data["variants"].items()}
        require(variants and len(variants.get("instagram",""))<=2200,422,"missingFields")
        await delivery.enqueue(db,post.id,dep,variants,post.data["title"],due,post.data["media"])
        post.status="SCHEDULED"
        post.due=due.isoformat()
    elif action=="cancel":
        require(role in ADMIN|{"MANAGER"} and post.status in {"SCHEDULED","WAITING","FAILED"})
        await delivery.cancel(db,post.id)
        post.status="CANCELLED"
    elif action=="retry":
        require(role in ADMIN|{"MANAGER"} and payload.platform in post.data["variants"] and post.status in {"FAILED","PARTIAL","WAITING"})
        await delivery.retry(db,post.id,payload.platform)
    elif action in {"archive","delete"}:
        require(role in ADMIN and post.status not in {"PUBLISHING","SCHEDULED","PROCESSING"})
        post.status="ARCHIVED" if action=="archive" else "DELETED"
    post.updated=now()
    await db.flush()
    db.add(Revision(post=post.id,actor=uid,action=action,comment=payload.comment,status=post.status,data=post.data))
    record_event(db,uid,dep,action,post.id,recipient,request)
    if post.status=="REVIEW" and action in {"submit","approve"}:
        reviewers=await db.scalars(select(User).where(User.role.in_([post.steps[post.stage],"SUPER_ADMIN"]),User.is_active.is_(True)))
        for reviewer in reviewers.all():
            if dep in await department_ids(db,reviewer) and str(reviewer.id)!=recipient:
                record_event(db,uid,dep,"REVIEW",post.id,str(reviewer.id),request)
    await db.commit()
    return post
