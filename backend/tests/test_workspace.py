import os
import secrets
import unittest
from unittest.mock import patch

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["JWT_SECRET"] = secrets.token_hex(32)
os.environ["ADMIN_EMAILS"] = ""
os.environ["ALLOW_REGISTRATION"] = "1"
from fastapi.testclient import TestClient
from app.main import app
from app.services.auth_support import env
from app.db.base import engine


class WorkspaceJourney(unittest.TestCase):
    def setUp(self):
        self.assertEqual(engine.url.database, ":memory:")
        self.enterContext(patch.dict(env, ALLOW_REGISTRATION="1", SMTP_HOST="", SEED_PASSWORD=""))

    def test_account_and_calendar(self):
        password = secrets.token_urlsafe(18)
        account = {"email": "editor@example.org", "password": password}
        with TestClient(app) as client:
            auth = "/api/v1/auth/"
            self.assertEqual(client.get(auth + "me").status_code, 401)
            registered = client.post(auth + "register", json={**account, "full_name": "Test Editor"})
            self.assertEqual(registered.status_code, 201, registered.text)
            self.assertEqual(client.get(auth + "me").json()["user"]["role"], "AUTHOR")
            self.assertEqual(client.get("/api/v1/media/assets").json(), [])
            self.assertEqual(client.get("/api/v1/calendar/posts").status_code, 404)
            self.assertEqual(client.post(auth + "refresh").status_code, 200)
            self.assertEqual(client.post(auth + "logout").status_code, 204)
            self.assertEqual(client.get(auth + "me").status_code, 401)
            self.assertEqual(client.post(auth + "login", json=account).status_code, 200)


    def test_seed_permissions_and_recovery(self):
        from unittest.mock import patch
        from app.seed import seed_content, seed_users
        from app.services.auth_support import env
        from app.db.base import AsyncSessionLocal

        async def prepare():
            async with AsyncSessionLocal() as db:
                users = await seed_users(db)
                await seed_content(db)
                await db.commit()
                await seed_content(db)
                await db.commit()
                return users

        with TestClient(app) as client:
            users = client.portal.call(prepare)
            email = "author@auezov.edu.kz"
            account = dict(email=email, password=users[email])
            self.assertEqual(client.post("/api/v1/auth/login", json=account).status_code, 200)
            self.assertEqual(client.get("/api/v1/identity/audit").status_code, 403)
            self.assertEqual(client.post("/api/v1/identity/departments", json={"name":"Dept", "kind":"school"}).status_code,403)
            self.assertEqual(len(client.get("/api/v1/studio").json()["posts"]),4)
            with patch.dict(env, {"SMTP_HOST":"test.invalid"}), patch("app.services.auth_support.send_email") as send:
                self.assertEqual(client.post("/api/v1/auth/forgot", json={"email":email}).status_code,200)
                token = send.call_args.args[2]
                payload = {"token":token, "password":secrets.token_urlsafe(20)}
                self.assertEqual(client.post("/api/v1/auth/reset", json=payload).status_code,200)
                self.assertEqual(client.post("/api/v1/auth/reset", json=payload).status_code,400)
                self.assertEqual(client.get("/api/v1/auth/me").status_code,401)
                self.assertEqual(client.post("/api/v1/auth/login", json=account).status_code,401)
            owner = "superadmin@auezov.edu.kz"
            self.assertEqual(client.post("/api/v1/auth/login", json={"email":owner,"password":users[owner]}).status_code,200)
            dept = client.post("/api/v1/identity/departments", json={"name":"Demo School","kind":"school"})
            self.assertEqual(dept.status_code,201,dept.text)
            created = client.post("/api/v1/identity/users", json={
                "email":"new@example.org", "password": secrets.token_urlsafe(20),
                "full_name":"Test User", "role":"AUTHOR", "departments":[dept.json()["id"]]})
            self.assertEqual(created.status_code, 201, created.text)
            self.assertEqual(client.patch("/api/v1/identity/users/" + created.json()["id"], json={"is_active":False}).status_code,200)
