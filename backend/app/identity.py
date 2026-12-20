from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import _current_user, _provision_workspace, audit
from app.core.security import hash_password
from app.db.base import get_db
from app.models.domain import User, AuditLog
from app.models.identity import Department, DepartmentMember, LoginSession

Role = Literal["SUPER_ADMIN", "ADMIN", "HEAD", "MANAGER", "AUTHOR", "ANALYST"]
router = APIRouter(prefix="/identity", tags=["identity"])


async def department_ids(db: AsyncSession, user: User) -> list[str]:
    query = select(Department.id)
    if user.role not in ("SUPER_ADMIN", "ADMIN", "ANALYST"):
        query = query.join(DepartmentMember).where(DepartmentMember.user_id == user.id)
    return list(await db.scalars(query))


async def owner(user: User = Depends(_current_user)):
    if user.role != "SUPER_ADMIN":
        raise HTTPException(403, "permission_denied")
    return user


class DepartmentInput(BaseModel):
    name: str = Field(min_length=1, max_length=200, pattern=r"\S")
    kind: str = Field(min_length=1, max_length=80, pattern=r"\S")


class AccountInput(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=160, pattern=r"\S")
    password: str = Field(min_length=10, max_length=128)
    role: Role
    departments: list[str] = Field(min_length=1, max_length=100)


class AccountUpdate(BaseModel):
    role: Role | None = None
    is_active: bool | None = None
    departments: list[str] | None = Field(default=None, min_length=1, max_length=100)


@router.get("")
async def directory(user: User = Depends(_current_user), db: AsyncSession = Depends(get_db)):
    ids = await department_ids(db, user)
    departments = await db.scalars(select(Department).where(Department.id.in_(ids)).order_by(Department.name))
    members = {}
    query = select(User, DepartmentMember.department_id).join(DepartmentMember)
    if user.role not in ("SUPER_ADMIN", "ADMIN", "ANALYST"):
        query = query.where(DepartmentMember.department_id.in_(ids))
    for member, department in await db.execute(query.order_by(User.full_name)):
        entry = members.setdefault(member.id, dict(id=str(member.id), email=member.email,
            full_name=member.full_name, role=member.role, is_active=member.is_active, departments=[]))
        entry["departments"].append(department)
    return {"departments": [dict(id=d.id, name=d.name, kind=d.kind) for d in departments],
            "users": list(members.values())}


async def save(db):
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "already_exists") from exc


@router.post("/departments", status_code=201)
async def create_department(data: DepartmentInput, request: Request, actor: User = Depends(owner),
                            db: AsyncSession = Depends(get_db)):
    department = Department(name=data.name.strip(), kind=data.kind.strip())
    db.add(department)
    audit(db, request, actor, "department.create", department.name)
    await save(db)
    return {"id": department.id}


async def assign(db, user, ids):
    if set(await db.scalars(select(Department.id).where(Department.id.in_(ids)))) != set(ids):
        raise HTTPException(422, "invalid_department")
    await db.execute(delete(DepartmentMember).where(DepartmentMember.user_id == user.id))
    db.add_all([DepartmentMember(user_id=user.id, department_id=i) for i in set(ids)])


@router.post("/users", status_code=201)
async def create_user(data: AccountInput, request: Request, actor: User = Depends(owner),
                      db: AsyncSession = Depends(get_db)):
    user = User(email=data.email.lower(), full_name=data.full_name.strip(), role=data.role,
                hashed_password=hash_password(data.password), locale="kk")
    try:
        await _provision_workspace(db, user)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "already_exists") from exc
    await assign(db, user, data.departments)
    audit(db, request, actor, "user.create", str(user.id))
    await save(db)
    return {"id": str(user.id)}


@router.patch("/users/{user_id}")
async def update_user(user_id: UUID, data: AccountUpdate, request: Request,
                      actor: User = Depends(owner), db: AsyncSession = Depends(get_db)):
    if actor.id == user_id and (data.is_active is False or data.role not in (None, "SUPER_ADMIN")):
        raise HTTPException(409, "cannot_disable_self")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(404, "user_missing")
    if data.role:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.departments:
        await assign(db, user, data.departments)
    if user.id != actor.id:
        await db.execute(delete(LoginSession).where(LoginSession.user_id == user_id))
    audit(db, request, actor, "user.update", str(user.id), data.model_dump(exclude_none=True))
    await save(db)
    return {"id": str(user.id)}


@router.get("/audit")
async def audit_list(actor: User = Depends(owner), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(250))
    return [{"id": str(row.id), "user_id": str(row.actor_user_id), "action": row.action,
             "created_at": row.created_at, "metadata": row.metadata_json} for row in rows]
