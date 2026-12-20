import asyncio
import hashlib
import io
import os
import re
import subprocess
import tempfile
import uuid
import zipfile
from pathlib import Path
from datetime import date, datetime, timezone
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, HTTPException, Response, UploadFile
from PIL import Image, ImageOps
from pydantic import BaseModel, Field
from sqlalchemy import JSON, UniqueConstraint, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column

from app.api.auth import _current_user
from app.db.base import Base, get_db
from app.identity import department_ids

router = APIRouter(prefix="/media", tags=["media"])
ROOT = Path(os.getenv("UPLOAD_DIR") or Path(__file__).resolve().parents[3] / "uploads")
ROOT.mkdir(exist_ok=True, parents=True)
LIMIT = int(os.getenv("MEDIA_MAX_MB") or 50) * 1024**2
FORMATS = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
    "video/mp4": "mp4", "video/quicktime": "mov", "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "text/plain": "txt",
}
WRITERS = {"AUTHOR","MANAGER","SUPER_ADMIN","ADMIN"}


class Asset(Base):
    __tablename__ = "studio_assets"
    __table_args__ = (UniqueConstraint("department","digest"),)
    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: uuid.uuid4().hex)
    department: Mapped[str] = mapped_column(index=True)
    owner: Mapped[str]
    author: Mapped[str]
    key: Mapped[str]
    mime: Mapped[str]
    size: Mapped[int]
    name: Mapped[str]
    digest: Mapped[str]
    created: Mapped[str]
    deleted: Mapped[bool] = mapped_column(default=False)
    details: Mapped[dict] = mapped_column(JSON)
    info: Mapped[dict] = mapped_column(JSON)


class Details(BaseModel):
    folder: str = Field("",max_length=100)
    tags: str = Field("",max_length=500)
    source: str = Field("",max_length=500)
    rights: str = Field("",max_length=500)
    taken: date | None = None


def storage(key, body=None):
    if not re.fullmatch(r"[a-zA-Z0-9_.-]{10,100}",key):
        raise ValueError("key")
    if os.getenv("STORAGE_DRIVER","local").lower() in ("s3","minio"):
        import boto3
        client = boto3.client("s3",endpoint_url=os.environ["S3_ENDPOINT"],region_name=os.getenv("S3_REGION","us-east-1"),
                              aws_access_key_id=os.environ["S3_ACCESS_KEY"],aws_secret_access_key=os.environ["S3_SECRET_KEY"])
        location = dict(Bucket=os.environ["S3_BUCKET"],Key=key)
        if body is None:
            return client.get_object(**location)["Body"].read()
        client.put_object(**location,Body=body)
    elif body is None:
        return (ROOT/key).read_bytes()
    else:
        (ROOT/key).write_bytes(body)


async def read_blob(key):
    try:
        return await asyncio.to_thread(storage,key)
    except Exception:
        raise HTTPException(503,"storage") from None


def extract(data, ext):
    if ext=="txt":
        return data.decode("utf-8-sig")[:20000]
    if ext=="pdf" and data.startswith(b"%PDF-"):
        from pypdf import PdfReader
        reader=PdfReader(io.BytesIO(data))
        return "\n".join(page.extract_text() for page in reader.pages[:20])[:20000]
    if ext=="docx":
        from docx import Document
        with zipfile.ZipFile(io.BytesIO(data)) as doc:
            if sum(i.file_size for i in doc.infolist()) > 40_000_000:
                raise ValueError("size")
        return "\n".join(p.text for p in Document(io.BytesIO(data)).paragraphs)[:20000]
    raise ValueError("format")


def process(data, ext):
    variants={}
    if ext in ("png","jpg","webp"):
        with Image.open(io.BytesIO(data)) as raw:
            if raw.width*raw.height>25_000_000 or Image.MIME.get(raw.format) not in FORMATS or FORMATS[Image.MIME[raw.format]]!=ext:
                raise ValueError("image")
            img=ImageOps.exif_transpose(raw).convert("RGB")
            for label,size in {"preview":(480,480),"square":(1080,1080),"vertical":(1080,1920),"web":(1920,1920)}.items():
                target=ImageOps.fit(img,size) if label in ("square","vertical") else ImageOps.contain(img,size)
                out=io.BytesIO()
                target.save(out,"WEBP",quality=82)
                variants[label]=out.getvalue()
            return {"width":img.width,"height":img.height},variants
    if ext in ("mp4","mov"):
        from imageio_ffmpeg import get_ffmpeg_exe
        if data[4:8] not in [b"ftyp",b"moov",b"mdat"]:
            raise ValueError("video")
        with tempfile.TemporaryDirectory() as work:
            path=Path(work)/("video."+ext)
            path.write_bytes(data)
            args=[get_ffmpeg_exe(),"-nostdin","-protocol_whitelist","file","-f","mov","-i",str(path)]
            result=subprocess.run(args+["-frames:v","1","-vf","scale=480:-2","preview.webp"],cwd=work,capture_output=True,check=True,timeout=30)
            log=result.stderr.decode(errors="replace")
            width,height=re.search(r"Video: .*?, (\d+)x(\d+)",log).groups()
            duration=re.search(r"Duration: ([\d:.]+)",log).group(1)
            variants["preview"]=(Path(work)/"preview.webp").read_bytes()
            if os.getenv("VIDEO_VERTICAL","true").lower()=="true":
                vertical=Path(work)/"vertical.mp4"
                subprocess.run(args+["-vf","scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280",
                                     "-pix_fmt","yuv420p","-c:v","libx264","-preset","veryfast","-threads","2",
                                     "-c:a","aac","-movflags","+faststart",str(vertical)],
                               cwd=work,capture_output=True,check=True,timeout=240)
                if vertical.stat().st_size<=LIMIT:
                    variants["vertical.mp4"]=vertical.read_bytes()
            return {"duration":duration,"width":int(width),"height":int(height)},variants
    if not extract(data,ext).strip() or (ext=="txt" and b"\0" in data):
        raise ValueError("document")
    return {},variants


async def accessible(db,user,asset_id,write=False):
    item=await db.get(Asset,asset_id)
    if not item or item.department not in await department_ids(db,user):
        raise HTTPException(404,"missing")
    if write and (user.role not in WRITERS or user.role=="AUTHOR" and item.owner!=str(user.id)):
        raise HTTPException(403,"forbidden")
    return item


@router.get("/assets")
async def assets(user=Depends(_current_user),db=Depends(get_db)):
    ids=await department_ids(db,user)
    items=await db.scalars(select(Asset).where(Asset.department.in_(ids)).order_by(Asset.created.desc()))
    return [dict(id=a.id,name=a.name,mime=a.mime,department=a.department,created=a.created,size=a.size,
                 author=a.author,deleted=a.deleted,details=a.details,info=a.info,
                 editable=user.role in WRITERS and (user.role!="AUTHOR" or a.owner==str(user.id))) for a in items]


@router.post("/assets",status_code=201)
async def upload(media:UploadFile,department:str=Form(...),details:str=Form("{}"),
                 user=Depends(_current_user),db=Depends(get_db)):
    if user.role not in WRITERS or department not in await department_ids(db,user):
        raise HTTPException(403,"forbidden")
    ext=FORMATS.get(media.content_type)
    if not ext or ext not in (os.getenv("MEDIA_FORMATS") or ",".join(FORMATS.values())).split(","):
        raise HTTPException(415,"format")
    from app.studio_models import Record
    policy=await db.get(Record,"file-policy")
    if policy and ext not in policy.data["formats"]:
        raise HTTPException(415,"format")
    limit=min(LIMIT,policy.data["megabytes"]*1048576) if policy else LIMIT
    data=await media.read(limit+1)
    if len(data)>limit:
        raise HTTPException(413,"size")
    digest=hashlib.sha256(data).hexdigest()
    if await db.scalar(select(Asset.id).where(Asset.department==department,Asset.digest==digest)):
        raise HTTPException(409,"duplicate")
    try:
        metadata=Details.model_validate_json(details)
        info,variants=await asyncio.to_thread(process,data,ext)
    except Exception:
        raise HTTPException(415,"format") from None
    key=uuid.uuid4().hex+"."+ext
    try:
        await asyncio.to_thread(storage,key,data)
        for label,body in variants.items():
            await asyncio.to_thread(storage,key+"."+label,body)
    except Exception:
        raise HTTPException(503,"storage") from None
    item=Asset(department=department,owner=str(user.id),author=user.full_name,key=key,mime=media.content_type,
               name=Path(media.filename or key).name[:240],digest=digest,size=len(data),created=datetime.now(timezone.utc).isoformat(),
               details=metadata.model_dump(mode="json"),info={**info,"variants":list(variants)})
    db.add(item)
    try:
        await db.commit()
    except IntegrityError:
        raise HTTPException(409,"duplicate") from None
    return {"id":item.id}


@router.get("/assets/{asset_id}/file")
async def file(asset_id:str,variant:str="",user=Depends(_current_user),db=Depends(get_db)):
    item=await accessible(db,user,asset_id)
    if item.deleted or variant and variant not in item.info["variants"]:
        raise HTTPException(404,"missing")
    content=await read_blob(item.key+("."+variant if variant else ""))
    mime="video/mp4" if variant=="vertical.mp4" else "image/webp" if variant else item.mime
    disposition="inline" if mime.startswith(("image/","video/")) else "attachment"
    return Response(content,media_type=mime,headers={"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff",
                    "Content-Disposition":f"{disposition}; filename*=UTF-8''{quote(item.name)}"})


@router.patch("/assets/{asset_id}")
async def update(asset_id:str,details:Details,user=Depends(_current_user),db=Depends(get_db)):
    item=await accessible(db,user,asset_id,True)
    item.details=details.model_dump(mode="json")
    await db.commit()
    return {"id":item.id}


@router.put("/assets/{asset_id}/trash")
async def trash(asset_id:str,deleted:bool,user=Depends(_current_user),db=Depends(get_db)):
    item=await accessible(db,user,asset_id,True)
    item.deleted=deleted
    await db.commit()
    return {"deleted":deleted}

