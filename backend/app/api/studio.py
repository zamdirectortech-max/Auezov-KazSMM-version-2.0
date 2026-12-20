from fastapi import APIRouter, Request, Depends, HTTPException
from sqlalchemy import select, update
from app.api.auth import _current_user
from app.db.base import get_db
from app.identity import department_ids
from app.studio_models import Post, Revision, Event, Record, now, record_event
from app.editorial import Action, Entry, ADMIN, LEADS, require, transition, validate_media, member
from app import delivery

router=APIRouter(prefix="/studio",tags=["studio"])


@router.get("")
async def workspace(user=Depends(_current_user),db=Depends(get_db)):
    scope=await department_ids(db,user)
    posts=select(Post).where(Post.department.in_(scope),Post.status!="DELETED")
    if user.role=="AUTHOR":
        posts=posts.where(Post.author==str(user.id))
    items=(await db.scalars(posts.order_by(Post.updated.desc()))).all()
    versions=(await db.scalars(select(Revision).where(Revision.post.in_([p.id for p in items])).order_by(Revision.created.desc()))).all()
    events=select(Event).where(Event.department.in_(scope))
    if user.role=="SUPER_ADMIN":
        events=select(Event)
    if user.role not in ADMIN:
        events=events.where(Event.recipient==str(user.id))
    entries=select(Record).where(Record.department.in_(scope))
    if user.role=="AUTHOR":
        entries=entries.where((Record.kind!="task")|(Record.actor==str(user.id))|(Record.data["assignee"].as_string()==str(user.id)))
    rows=(await db.scalars(entries.order_by(Record.updated.desc()))).all()
    return {"posts":[{**p.__dict__,"results":await delivery.results(db,p.id)} for p in items],
            "versions":versions,"records":rows,
            "events":(await db.scalars(events.order_by(Event.created.desc()).limit(300))).all()}


@router.post("/posts")
async def change(payload:Action,request:Request,user=Depends(_current_user),db=Depends(get_db)):
    return await transition(db,user,payload,request)


@router.post("/records")
async def save_record(payload:Entry,request:Request,user=Depends(_current_user),db=Depends(get_db)):
    dep=payload.department
    uid=str(user.id)
    require(dep in await department_ids(db,user))
    row=await db.get(Record,payload.id) if payload.id else None
    if payload.id:
        require(row and row.department==dep and row.kind==payload.kind)
    if payload.kind in {"workflow","brand","settings"}:
        require(user.role=="SUPER_ADMIN")
        row=await db.scalar(select(Record).where(Record.department==dep,Record.kind==payload.kind))
        if payload.kind=="workflow":
            require(payload.steps and len(payload.steps)==len(set(payload.steps)),422,"missingFields")
    elif payload.kind=="task" and user.role not in LEADS:
        require(row and row.data["assignee"]==uid and user.role!="ANALYST")
        payload=Entry(**{**row.data,"comment":payload.comment,"status":payload.status})
    else:
        require(user.role in LEADS)
    if payload.assignee:
        await member(db,payload.assignee,dep)
    if payload.post:
        post=await db.get(Post,payload.post)
        require(post and post.department==dep)
    await validate_media(db,payload.media,dep)
    if not row:
        row=Record(department=dep,actor=uid,kind=payload.kind)
        db.add(row)
    data=payload.model_dump(exclude={"id","department","kind"})
    if payload.kind=="task" and row.data and payload.comment:
        data["comment"]=row.data.get("comment","")+"\n"+user.full_name+" · "+payload.comment
    row.data=data
    row.updated=now()
    await db.flush()
    record_event(db,uid,dep,row.kind,row.id,payload.assignee or uid,request)
    await db.commit()
    return row


@router.post("/read")
async def mark_read(user=Depends(_current_user),db=Depends(get_db)):
    await db.execute(update(Event).where(Event.recipient==str(user.id)).values(read=True))
    await db.commit()
    return {"ok": True}
