"""Upgrade the installed database, including pre-Alembic development workspaces."""
import asyncio
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from app.db.base import engine, Base
from app.api import routes


async def bootstrap():
    async with engine.begin() as connection:
        tables = await connection.run_sync(lambda c: inspect(c).get_table_names())
        if "alembic_version" not in tables:
            await connection.run_sync(Base.metadata.create_all)
    await engine.dispose()
    return "alembic_version" not in tables


if __name__ == "__main__":
    config = Config("alembic.ini")
    if asyncio.run(bootstrap()):
        command.stamp(config, "9c14b71a2e03")
    command.upgrade(config, "head")
