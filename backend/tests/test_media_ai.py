import io
import os
import secrets
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ.setdefault("JWT_SECRET", secrets.token_hex(32))
os.environ["ALLOW_REGISTRATION"] = "1"

from PIL import Image
from fastapi.testclient import TestClient
from app.main import app
from app.api import media
from app.core.config import settings
from app.db.base import AsyncSessionLocal, engine
from app.seed import seed_users


class MediaJourney(unittest.TestCase):
    def test_media_and_reviewable_ai_draft(self):
        self.assertEqual(engine.url.database, ":memory:")

        async def seed():
            async with AsyncSessionLocal() as db:
                accounts = await seed_users(db)
                await db.commit()
                return accounts

        with tempfile.TemporaryDirectory() as directory, patch.object(media, "ROOT", Path(directory)), \
                patch.dict(os.environ, STORAGE_DRIVER="local"), patch.object(settings, "ai_provider", "mock"), \
                TestClient(app) as client:
            base = "/api/v1/media/assets"
            ai = "/api/v1/assistant"
            self.assertEqual(client.get(base).status_code, 401)
            users = client.portal.call(seed)
            email = "author@auezov.edu.kz"
            account = {"email": email, "password": users[email]}
            self.assertEqual(client.post("/api/v1/auth/login", json=account).status_code, 200)
            dept = client.get("/api/v1/identity").json()["departments"][0]["id"]
            data = {"department": dept}
            buf = io.BytesIO()
            Image.new("RGB", (300, 150)).save(buf, "PNG")
            files = {"media": ("news.png", buf.getvalue(), "image/png")}
            self.assertEqual(client.post(base, data={"department":"another"}, files=files).status_code, 403)
            self.assertEqual(client.post(base, data=data, files={"media": ("x.png",b"invalid","image/png")}).status_code, 415)
            created = client.post(base, data=data, files=files)
            self.assertEqual(created.status_code, 201, created.text)
            self.assertEqual(client.post(base, data=data, files=files).status_code, 409)
            item = base + "/" + created.json()["id"]
            preview = client.get(item + "/file?variant=square")
            self.assertEqual(Image.open(io.BytesIO(preview.content)).size, (1080,1080))
            self.assertEqual(client.put(item + "/trash?deleted=true").status_code, 200)
            self.assertEqual(client.get(item + "/file").status_code, 404)
            self.assertEqual(client.put(item + "/trash?deleted=false").status_code, 200)
            document = client.post(base, data=data, files={"media": ("notes.txt", b"Campus lecture", "text/plain")})
            self.assertEqual(document.status_code, 201)
            self.assertEqual(client.get(ai+"/config").status_code, 403)
            draft = client.post(ai, json={**data,"action":"translate","target":"kk","media":[document.json()["id"]]})
            self.assertEqual(draft.status_code, 200, draft.text)
            self.assertTrue(draft.json()["mock"])
            self.assertIn("Campus lecture", draft.json()["text"])
            self.assertEqual(client.post(ai,json={**data,"action":"publish"}).status_code, 422)
            self.assertFalse(client.get("/api/v1/studio").json()["posts"])
