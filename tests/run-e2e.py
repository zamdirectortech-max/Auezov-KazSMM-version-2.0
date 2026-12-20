"""Launch temporary test services. Requires a production frontend build."""
import os
import secrets
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import urllib.request
import socket

root=Path(__file__).resolve().parents[1]
processes=[]

def start(command,cwd):
    processes.append(subprocess.Popen(command,cwd=cwd))

def ready(url):
    for attempt in range(60):
        try:
            with urllib.request.urlopen(url,timeout=3) as res:
                if res.status==200:
                    return
        except OSError:
            time.sleep(0.5)
    raise TimeoutError(url)

for port in (3100,8100):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",port))
with tempfile.TemporaryDirectory() as folder:
    os.environ.update(SEED_PASSWORD=secrets.token_urlsafe(20),JWT_SECRET=secrets.token_hex(32),
        FRONTEND_URL="http://localhost:3100",APP_ENV="test",ADMIN_EMAILS="",E2E_MOCK_ONLY="1",
        STORAGE_DRIVER="local",UPLOAD_DIR=folder,AI_PROVIDER="mock",TEST_ORIGIN="http://localhost:3100",
        DATABASE_URL="sqlite+aiosqlite:///"+Path(folder,"test.db").as_posix())
    try:
        python=[sys.executable,"-m"]
        subprocess.run(python+["app.migrate"],cwd=root/"backend",check=True)
        subprocess.run(python+["app.seed"],cwd=root/"backend",check=True)
        start(python+["uvicorn","app.main:app","--host","127.0.0.1","--port","8100","--no-access-log"],root/"backend")
        start(python+["app.worker"],root/"backend")
        start(["node","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3100"],root)
        ready("http://localhost:8100/api/v1/health")
        ready("http://localhost:3100/")
        subprocess.run(["node","tests/journey.cjs"],cwd=root,check=True)
    finally:
        for process in processes:
            process.terminate()
            process.wait(timeout=10)
