from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def uid():
    return str(uuid4())


def now():
    return datetime.now(timezone.utc).isoformat()


class Post(Base):
    __tablename__ = "studio_posts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    department: Mapped[str] = mapped_column(String(64), index=True)
    author: Mapped[str] = mapped_column(String(36), index=True)
    status: Mapped[str] = mapped_column(String(32), index=True, default="DRAFT")
    data: Mapped[dict] = mapped_column(JSON)
    steps: Mapped[list] = mapped_column(JSON, default=list)
    stage: Mapped[int] = mapped_column(Integer, default=0)
    revision: Mapped[int] = mapped_column(Integer, default=1)
    due: Mapped[str | None] = mapped_column(String(64), index=True)
    created: Mapped[str] = mapped_column(String(64), default=now)
    updated: Mapped[str] = mapped_column(String(64), default=now)
    __mapper_args__ = {"version_id_col": revision}


class Revision(Base):
    __tablename__ = "studio_versions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    post: Mapped[str] = mapped_column(ForeignKey("studio_posts.id"), index=True)
    actor: Mapped[str] = mapped_column(String(36))
    action: Mapped[str] = mapped_column(String(32))
    comment: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(32))
    data: Mapped[dict] = mapped_column(JSON)
    created: Mapped[str] = mapped_column(String(64), default=now)


class Record(Base):
    __tablename__ = "studio_records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    department: Mapped[str] = mapped_column(String(64), index=True)
    kind: Mapped[str] = mapped_column(String(32), index=True)
    actor: Mapped[str] = mapped_column(String(36))
    data: Mapped[dict] = mapped_column(JSON)
    updated: Mapped[str] = mapped_column(String(64), default=now)


class Event(Base):
    __tablename__ = "studio_events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    department: Mapped[str] = mapped_column(String(64), index=True)
    actor: Mapped[str] = mapped_column(String(64))
    action: Mapped[str] = mapped_column(String(120))
    object_id: Mapped[str] = mapped_column(String(100))
    recipient: Mapped[str | None] = mapped_column(String(36), index=True)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created: Mapped[str] = mapped_column(String(64), default=now)
    ip: Mapped[str] = mapped_column(String(100), default="")
    agent: Mapped[str] = mapped_column(String(300), default="")


def record_event(db, actor, department, action, object_id, recipient=None, request=None):
    db.add(Event(actor=actor, department=department, action=action, object_id=object_id,
                 recipient=recipient, ip=request.client.host if request and request.client else "",
                 agent=request.headers.get("user-agent", "")[:300] if request else ""))
