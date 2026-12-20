from fastapi import APIRouter
from app.api import auth, media, studio, assistant
from app import identity, delivery, operations

router = APIRouter()
for module in (auth,identity,media,studio,assistant,delivery,operations):
    router.include_router(module.router)


@router.get("/health")
async def health():
    return {"status":"ok","service":"Auezov KazSMM API"}
