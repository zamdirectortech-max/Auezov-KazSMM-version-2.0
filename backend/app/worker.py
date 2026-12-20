import asyncio
import logging
import time
from app.operations import reminders

from app.delivery import run_once
from app.db.base import engine


async def main():
    next_check=0
    try:
        while True:
            try:
                if time.monotonic()>=next_check:
                    next_check=time.monotonic()+300
                    await reminders()
                if not await run_once():
                    await asyncio.sleep(2)
            except Exception as exc:
                logging.error("Queue unavailable (%s)", type(exc).__name__)
                await asyncio.sleep(5)
    finally:
        await engine.dispose()


if __name__=="__main__":
    asyncio.run(main())
