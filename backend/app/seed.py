import asyncio
import secrets
from app.studio_models import Post, Revision, Record
from app.editorial import Fields, Entry, DEFAULT_ROUTE
from app.delivery import Connection
from sqlalchemy import select
from app.api.auth import _provision_workspace
from app.core.security import hash_password
from app.db.base import AsyncSessionLocal, Base, engine
from app.identity import assign
from app.models.domain import User
from app.models.identity import Department, AccountSecurity
from app.services.auth_support import env

ACCOUNTS = {
    "superadmin": "SUPER_ADMIN", "smm.admin": "ADMIN", "head": "HEAD",
    "manager": "MANAGER", "author": "AUTHOR", "analyst": "ANALYST",
}


async def seed_users(db):
    created = {}
    for key, name, kind in [("science", "Ғылым · Demo", "department"),
                            ("media", "Медиа · Demo", "center")]:
        if not await db.get(Department, key):
            db.add(Department(id=key, name=name, kind=kind))
    await db.flush()
    for name, role in ACCOUNTS.items():
        email = f"{name}@auezov.edu.kz"
        if await db.scalar(select(User.id).where(User.email == email)):
            continue
        password = env.get("SEED_PASSWORD") or secrets.token_urlsafe(18)
        if len(password) < 10:
            raise ValueError("SEED_PASSWORD requires at least ten characters")
        user = User(email=email, full_name=f"Demo · {role}", role=role,
                    locale="kk", hashed_password=hash_password(password))
        await _provision_workspace(db, user)
        await assign(db, user, ["media", "science"] if role in ("SUPER_ADMIN", "ADMIN", "ANALYST") else ["media"])
        db.add(AccountSecurity(user_id=user.id, verified=True))
        created[email] = password
    return created


async def seed_content(db):
    author = await db.scalar(select(User).where(User.email == "author@auezov.edu.kz"))
    if not author or not author.full_name.startswith("Demo ·"):
        return
    uid = str(author.id)
    for channel in ("instagram", "telegram"):
        if not await db.get(Connection, ("media", channel)):
            db.add(Connection(department="media", platform=channel, mode="mock", status="MOCK", account="MockSocialProvider"))
    examples = [
        ("draft", "DRAFT", "Ашық есік күні", "Жаңа оқу бағдарламаларымен танысыңыз."),
        ("review", "REVIEW", "Ғылыми форум", "Студенттер өздерінің ғылыми жобаларын ұсынады."),
        ("approved", "APPROVED", "Спорт күні", "Университет командалары жарысқа дайындалуда."),
        ("published", "PUBLISHED", "Студенттер клубы", "Клуб мүшелері алғашқы кездесуін өткізді."),
    ]
    for key, status, title, body in examples:
        if await db.get(Post, "demo-" + key):
            continue
        data = Fields(title="DEMO · " + title, body=body, variants={"instagram": body, "telegram": body}).model_dump()
        if status == "PUBLISHED":
            data["demoMetrics"] = dict(reach=820, views=1200, likes=80, comments=14,
                                       shares=8, saves=9, clicks=40, followers=12)
        post = Post(id="demo-" + key, author=uid, department="media", data=data, status=status, steps=DEFAULT_ROUTE)
        db.add(post)
        await db.flush()
        db.add(Revision(post=post.id, actor=uid, action="save", comment="DEMO", status=status, data=data))
    for key, kind, title, body in [
        ("interview", "task", "Сұхбат", "Студенттер клубының мүшесімен сұхбат дайындау"),
        ("photos", "task", "Фотосессия", "Спорт күнінің фотоларын іріктеу"),
        ("event", "template", "Іс-шара", "[Атауы] • [Күні] • [Өтетін орны]"),
        ("news", "template", "Жаңалық", "[Тақырып] — [Оқиға] • [Қатысушылар] • [Нәтиже]"),
        ("intake", "campaign", "Қабылдау", "Талапкерлерге арналған материалдар"),
    ]:
        if await db.get(Record, "demo-" + key):
            continue
        entry = Entry(kind=kind, department="media", title="DEMO · " + title, body=body, assignee=uid)
        db.add(Record(id="demo-" + key, department="media", actor=uid, kind=kind,
                      data=entry.model_dump(exclude={"id", "department", "kind"})))


async def main():
    if env.get("APP_ENV", "").lower() in ("prod", "production"):
        raise RuntimeError("Development seed disabled in production")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        created = await seed_users(db)
        await seed_content(db)
        await db.commit()
    for email, password in created.items():
        print(email, "SEED_PASSWORD" if env.get("SEED_PASSWORD") else password)
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
