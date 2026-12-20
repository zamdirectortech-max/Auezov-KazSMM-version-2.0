"""Create Docker-only secrets, without overwriting any existing .env."""
import base64
import secrets
from pathlib import Path

root = Path(__file__).resolve().parent
auth = secrets.token_urlsafe(48)
cipher = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()
db_password = secrets.token_urlsafe(32)
values = {
    "POSTGRES_PASSWORD": db_password,
    "DATABASE_URL": f"postgresql+asyncpg://studio:{db_password}@postgres:5432/studio",
    "AUTH_SECRET": auth,
    "JWT_SECRET": auth,
    "ENCRYPTION_KEY": cipher,
    "OAUTH_TOKEN_ENCRYPTION_KEY": cipher,
    "S3_ACCESS_KEY": secrets.token_hex(10),
    "S3_SECRET_KEY": secrets.token_urlsafe(32),
}
lines = (root / ".env.example").read_text(encoding="utf8").splitlines()
with (root / ".env").open("x", encoding="utf8") as target:
    for line in lines:
        key = line.partition("=")[0]
        print(f"{key}={values[key]}" if key in values else line, file=target)
