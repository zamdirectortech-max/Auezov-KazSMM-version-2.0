import uuid
import time
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Department(Base):
    __tablename__ = "departments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(200), unique=True)
    kind: Mapped[str] = mapped_column(String(80))


class DepartmentMember(Base):
    __tablename__ = "department_members"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    department_id: Mapped[str] = mapped_column(ForeignKey("departments.id"), primary_key=True)


class LoginSession(Base):
    __tablename__ = "login_sessions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    last_seen: Mapped[int] = mapped_column(default=lambda: int(time.time()))
    expires: Mapped[int]


class EmailAction(Base):
    __tablename__ = "email_actions"
    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    purpose: Mapped[str] = mapped_column(String(12))
    expires: Mapped[int]


class AccountSecurity(Base):
    __tablename__ = "account_security"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    verified: Mapped[bool] = mapped_column(default=False)
    mfa_secret_encrypted: Mapped[str | None] = mapped_column(String(500))


async def ensure_membership(db, user):
    from sqlalchemy import select
    if user.role == "USER":
        user.role = "AUTHOR"
    if await db.scalar(select(DepartmentMember).where(DepartmentMember.user_id == user.id)):
        return
    if not await db.get(Department, "university"):
        db.add(Department(id="university", name="Auezov University", kind="university"))
        await db.flush()
    db.add(DepartmentMember(user_id=user.id, department_id="university"))
    await db.flush()
