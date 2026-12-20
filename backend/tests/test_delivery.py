import os
import secrets
import unittest
from datetime import timedelta

os.environ["DATABASE_URL"]="sqlite+aiosqlite:///:memory:"
os.environ["ALLOW_REGISTRATION"]="1"
os.environ["ADMIN_EMAILS"]=""
os.environ.setdefault("JWT_SECRET",secrets.token_hex(32))

from sqlalchemy.ext.asyncio import create_async_engine,async_sessionmaker

from app.db.base import Base
from app.delivery import Connection,enqueue,results,process_one,now,cancel,retry,reschedule
from app.studio_models import Post


class DeliveryTests(unittest.IsolatedAsyncioTestCase):
    async def test_mixed_mock_and_disconnected_results(self):
        engine=create_async_engine("sqlite+aiosqlite://")
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with async_sessionmaker(engine,expire_on_commit=False)() as db:
            db.add(Post(id="post",department="dept",author="editor",data={},status="SCHEDULED"))
            db.add(Connection(department="dept",platform="instagram",mode="mock",status="MOCK"))
            await enqueue(db,"post","dept",{"instagram":"A","facebook":"B"},"Title",now())
            await db.commit()
            self.assertTrue(await process_one(db))
            self.assertTrue(await process_one(db))
            self.assertFalse(await process_one(db))
            rows=await results(db,"post")
            self.assertEqual([j["status"] for j in rows],["WAITING","MOCK"])
            db.add(Connection(department="dept",platform="facebook",mode="mock",status="MOCK"))
            await retry(db,"post","facebook")
            await db.commit()
            self.assertTrue(await process_one(db))
            self.assertEqual((await db.get(Post,"post")).status,"MOCK")
            await enqueue(db,"later","dept",{"facebook":"Later"},"Later",now()+timedelta(days=1))
            await db.commit()
            self.assertFalse(await process_one(db))
            later = now()+timedelta(days=2)
            await reschedule(db,"later",later)
            self.assertEqual((await results(db,"later"))[0]["due"],later.isoformat()+"Z")
            await cancel(db,"later")
            self.assertEqual((await results(db,"later"))[0]["status"],"CANCELLED")
        await engine.dispose()


    async def test_telegram_adapter_and_throttling(self):
        import httpx
        from app.services.official import DeliveryError, OfficialProvider

        def respond(request):
            if request.url.path.endswith("getMe"):
                return httpx.Response(200,json={"result":{"id":1}})
            if request.url.path.endswith("getChatMember"):
                return httpx.Response(200,json={"result":{"status":"administrator"}})
            if b"limited" in request.content:
                return httpx.Response(429,json={"error_code":429})
            return httpx.Response(200,json={"result":{"message_id":47}})

        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            provider=OfficialProvider("telegram","@test",secrets.token_hex(20),client)
            await provider.check()
            receipt=await provider.publish("title","message",[])
            self.assertEqual(receipt.external_id,"47")
            with self.assertRaisesRegex(DeliveryError,"RATE_LIMIT"):
                await provider.publish("title","limited",[])

    async def test_inbox_result_does_not_count_as_public(self):
        from app.delivery import aggregate
        self.assertEqual(aggregate({"PRIVATE","INBOX"}),"WAITING")
        self.assertEqual(aggregate({"PUBLISHED","MOCK"}),"PARTIAL")
        self.assertEqual(aggregate({"PUBLISHED","FAILED"}),"PARTIAL")
        self.assertEqual(aggregate({"PUBLISHED","CANCELLED"}),"PUBLISHED")

