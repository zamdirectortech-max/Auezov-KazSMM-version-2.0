import os
import hashlib
import smtplib
import secrets
import ssl
import time
from email.message import EmailMessage
from collections import defaultdict, deque
from dotenv import dotenv_values
from fastapi import HTTPException, Request
from sqlalchemy import delete, select
from app.models.identity import EmailAction
from app.core.config import settings

env = {**dotenv_values(".env"), **os.environ}
attempts = defaultdict(deque)


def limit(request: Request):
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") != settings.frontend_url.rstrip("/"):
        raise HTTPException(403, "origin_rejected")
    if request.url.path.endswith(("/login", "/register", "/forgot", "/reset", "/verify", "/change-password")):
        recent = attempts[(request.client.host if request.client else "", request.url.path)]
        now = time.monotonic()
        while recent and recent[0] < now - 60:
            recent.popleft()
        if len(recent) >= 12:
            raise HTTPException(429, "rate_limited")
        recent.append(now)


def send_email(email, purpose, token):
    msg = EmailMessage()
    msg["From"] = env.get("SMTP_FROM") or env.get("SMTP_USER")
    msg["To"] = email
    msg["Subject"] = "Auezov KazSMM · " + purpose
    msg.set_content(f"{settings.frontend_url}/{purpose}?token={token}")
    port = int(env.get("SMTP_PORT") or 587)
    client = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
    try:
        with client(env["SMTP_HOST"], port, timeout=10) as server:
            if port != 465:
                server.starttls(context=ssl.create_default_context())
            if env.get("SMTP_USER"):
                server.login(env["SMTP_USER"], env["SMTP_PASSWORD"])
            server.send_message(msg)
    except (OSError, smtplib.SMTPException):
        # Never include the recipient or token in the logs.
        import logging
        logging.getLogger(__name__).warning("SMTP delivery failed")


async def issue(db, user, purpose, background):
    if not env.get("SMTP_HOST"):
        raise HTTPException(503, "smtp_not_configured")
    token = secrets.token_urlsafe(32)
    await db.execute(delete(EmailAction).where(EmailAction.user_id == user.id, EmailAction.purpose == purpose))
    db.add(EmailAction(digest=hashlib.sha256(token.encode()).hexdigest(),
                       purpose=purpose, user_id=user.id, expires=int(time.time()) + 1800))
    background.add_task(send_email, user.email, purpose, token)


async def consume(db, purpose, token):
    query = delete(EmailAction).where(EmailAction.digest == hashlib.sha256(token.encode()).hexdigest(),
        EmailAction.purpose == purpose, EmailAction.expires > int(time.time())).returning(EmailAction.user_id)
    user_id = await db.scalar(query)
    if not user_id:
        raise HTTPException(400, "invalid_or_expired_link")
    return user_id
