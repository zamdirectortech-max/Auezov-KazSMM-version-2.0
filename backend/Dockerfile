FROM python:3.12-slim-bookworm
WORKDIR /srv/api
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UPLOAD_DIR=/data/uploads
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --system --create-home studio && mkdir -p /data/uploads && chown -R studio /data
COPY . .
USER studio
EXPOSE 8100
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","8100","--no-access-log"]
