import os
import secrets
import unittest
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["ALLOW_REGISTRATION"] = "1"
os.environ["ADMIN_EMAILS"] = ""
os.environ["JWT_SECRET"] = secrets.token_hex(32)

from fastapi.testclient import TestClient
from app.main import app
from app.db.base import AsyncSessionLocal, engine
from app.seed import seed_users, seed_content
from app.delivery import run_once


class ReviewFlow(unittest.TestCase):
    def test_journey(self):
        self.assertEqual(engine.url.database, ":memory:")
        async def prepare():
            async with AsyncSessionLocal() as db:
                credentials=await seed_users(db)
                await seed_content(db)
                await db.commit()
                return credentials
        with TestClient(app) as client:
            passwords=client.portal.call(prepare)
            def login(role):
                email=role+"@auezov.edu.kz"
                res=client.post("/api/v1/auth/login",json={"email":email,"password":passwords[email]})
                self.assertEqual(res.status_code,200,res.text)
            def send(action,expected=200,**extra):
                res=client.post("/api/v1/studio/posts",json={"action":action,"department":"media",**extra})
                self.assertEqual(res.status_code,expected,res.text)
                return res.json()
            login("author")
            data={"title":"Research","body":"Conference","translations":{"ru":"Форум","kk":"Форум","en":"Forum"},"variants":{"instagram":"Instagram","telegram":"Telegram"}}
            send("save",403,department="science",data=data)
            post=send("save",data=data)
            def change(action,expected=200,**extra):
                result=send(action,expected,id=post["id"],revision=post["revision"],**extra)
                if expected==200: post.update(result)
            change("submit")
            change("approve",403)
            login("manager")
            change("return",422)
            change("return",comment="Check title")
            change("save",data=data)
            change("submit")
            change("approve")
            login("head")
            change("approve")
            login("smm.admin")
            change("approve")
            self.assertEqual(post["status"],"APPROVED")
            change("schedule")
            change("schedule",403)
            self.assertTrue(client.portal.call(run_once))
            self.assertTrue(client.portal.call(run_once))
            self.assertFalse(client.portal.call(run_once))
            result=client.get("/api/v1/studio").json()
            sent=next(x for x in result["posts"] if x["id"]==post["id"])
            self.assertEqual([r["status"] for r in sent["results"]],["MOCK","MOCK"])
