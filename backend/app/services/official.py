"""Official API transports. A remote acknowledgement can be asynchronous."""

import os
from dataclasses import dataclass
from typing import Protocol

import httpx
from dotenv import dotenv_values



CONFIG = {**dotenv_values(".env"), **os.environ}
GRAPH = "https://graph.facebook.com/" + CONFIG.get("META_GRAPH_VERSION", "v23.0")
YT = "https://www.googleapis.com/youtube/v3"
TT = "https://open.tiktokapis.com/v2"
LI = "https://api.linkedin.com/rest"
NETWORKS = ("telegram", "instagram", "facebook", "youtube", "shorts", "tiktok", "linkedin")


class DeliveryError(Exception):
    """Only codes safe to persist can be passed here."""


@dataclass
class Attachment:
    mime: str
    data: bytes
    url: str


@dataclass
class Receipt:
    status: str
    external_id: str
    metrics: dict | None = None


class SocialProvider(Protocol):
    async def check(self) -> None: ...
    async def publish(self, title: str, text: str, media: list[Attachment]) -> Receipt: ...
    async def poll(self, identifier: str) -> Receipt: ...
    async def analytics(self, identifier: str) -> dict: ...


class MockSocialProvider:
    def __init__(self, key: str):
        self.key = key

    async def check(self):
        return None

    async def publish(self, title, text, media):
        return Receipt("MOCK", "mock-" + self.key)

    async def poll(self, identifier):
        return Receipt("MOCK", identifier)

    async def analytics(self, identifier):
        return {}


def decode(response):
    if response.status_code == 429:
        raise DeliveryError("RATE_LIMIT")
    if response.status_code in (401, 403):
        raise DeliveryError("AUTH")
    if not response.is_success:
        raise DeliveryError("REMOTE_REJECTED" if response.status_code < 500 else "UNCONFIRMED")
    if not response.content:
        return {}
    data = response.json()
    if data.get("error", {}).get("code") not in (None, "ok"):
        raise DeliveryError("REMOTE_REJECTED")
    return data


class OfficialProvider:
    def __init__(self, platform, account, token, client):
        self.platform, self.account = platform, account
        self.client = client
        self.token = token
        self.headers = {"Authorization": "Bearer " + token}
        if platform == "linkedin":
            self.headers.update({"LinkedIn-Version": CONFIG.get("LINKEDIN_VERSION", ""),
                                 "X-Restli-Protocol-Version": "2.0.0"})

    async def request(self, method, url, **kwargs):
        return decode(await self.client.request(method, url, headers=self.headers, **kwargs))

    async def telegram(self, method, **kwargs):
        # Bot API puts credentials in URL. Never include request exceptions in logs.
        response = await self.client.post(f"https://api.telegram.org/bot{self.token}/{method}", **kwargs)
        return decode(response)["result"]

    async def check(self):
        if self.platform == "telegram":
            bot = await self.telegram("getMe")
            await self.telegram("getChatMember", json={"chat_id": self.account, "user_id": bot["id"]})
        elif self.platform in ("instagram", "facebook"):
            await self.request("GET", f"{GRAPH}/{self.account}", params={"fields": "id"})
        elif self.platform in ("youtube", "shorts"):
            channels = await self.request("GET", YT + "/channels", params={"part": "id", "mine": "true"})
            if self.account not in [item["id"] for item in channels.get("items", [])]:
                raise DeliveryError("CHANNEL_MISMATCH")
        elif self.platform == "tiktok":
            profile = await self.request("GET", TT + "/user/info/", params={"fields":"open_id"})
            if profile["data"]["user"]["open_id"] != self.account:
                raise DeliveryError("CHANNEL_MISMATCH")
        elif self.platform == "linkedin":
            if not self.headers["LinkedIn-Version"]:
                raise DeliveryError("LINKEDIN_VERSION")
            await self.request("GET", "https://api.linkedin.com/v2/userinfo")

    async def publish(self, title, text, media):
        if len(media) > 1 and self.platform != "instagram":
            raise DeliveryError("ONE_ATTACHMENT_REQUIRED")
        file = media[0] if media else None
        if self.platform == "telegram":
            params = {"chat_id": self.account}
            if file:
                field = {"image": "photo", "video": "video"}.get(file.mime.split("/")[0], "document")
                params["caption"] = text
                result = await self.telegram("send" + field.title(), data=params,
                                             files={field: ("upload", file.data, file.mime)})
            else:
                result = await self.telegram("sendMessage", json={**params, "text": text})
            return Receipt("PUBLISHED", str(result["message_id"]))
        if self.platform == "facebook":
            path, data = "feed", {"message": text}
            files = None
            if file:
                path = "videos" if file.mime.startswith("video/") else "photos"
                data = {"description" if path == "videos" else "message": text}
                files = {"source": ("upload", file.data, file.mime)}
            reply = await self.request("POST", f"{GRAPH}/{self.account}/{path}", data=data, files=files)
            return Receipt("PUBLISHED", reply.get("post_id") or reply["id"])
        if self.platform == "instagram":
            if not file or len(media) > 10 or len(text) > 2200:
                raise DeliveryError("INSTAGRAM_CONTENT")
            ids = []
            for asset in media:
                if not asset.url.startswith("https://"):
                    raise DeliveryError("PUBLIC_HTTPS_REQUIRED")
                params = {"image_url": asset.url}
                if asset.mime.startswith("video/"):
                    params = {"video_url": asset.url, "media_type": "REELS" if len(media)==1 else "VIDEO"}
                elif asset.mime != "image/jpeg":
                    raise DeliveryError("JPEG_REQUIRED")
                if len(media)>1:
                    params["is_carousel_item"] = "true"
                else:
                    params["caption"] = text
                container = await self.request("POST", f"{GRAPH}/{self.account}/media", data=params)
                ids.append(container["id"])
            if len(ids)>1:
                carousel = await self.request("POST", f"{GRAPH}/{self.account}/media",
                                              data={"caption":text, "media_type":"CAROUSEL","children":",".join(ids)})
                ids = [carousel["id"]]
            return Receipt("PROCESSING", ids[0])
        if self.platform == "linkedin":
            if file:
                raise DeliveryError("TEXT_ONLY")
            payload = {"author": self.account, "commentary": text, "visibility": "PUBLIC",
                       "distribution": {"feedDistribution":"MAIN_FEED"}, "lifecycleState":"PUBLISHED"}
            response = await self.client.post(LI + "/posts", headers=self.headers, json=payload)
            decode(response)
            return Receipt("PUBLISHED", response.headers["x-restli-id"])
        if not file or not file.mime.startswith("video/"):
            raise DeliveryError("VIDEO_REQUIRED")
        if self.platform == "tiktok":
            if not file.url.startswith("https://"):
                raise DeliveryError("PUBLIC_HTTPS_REQUIRED")
            # Upload to the creator's inbox. The creator explicitly finishes posting in-app.
            payload = {"source_info":{"source":"PULL_FROM_URL","video_url":file.url}}
            reply = await self.request("POST", TT + "/post/publish/inbox/video/init/", json=payload)
            return Receipt("PROCESSING", reply["data"]["publish_id"])
        if self.platform in ("youtube","shorts"):
            metadata = {"snippet":{"title":title, "description": text},
                        "status":{"privacyStatus":CONFIG.get("YOUTUBE_PRIVACY","private")}}
            response = await self.client.post("https://www.googleapis.com/upload/youtube/v3/videos",
                params={"part":"snippet,status","uploadType":"resumable"},
                headers={**self.headers,"X-Upload-Content-Type":file.mime},json=metadata)
            decode(response)
            reply = await self.client.put(response.headers["location"], content=file.data,
                                          headers={"Content-Type":file.mime})
            return Receipt("PROCESSING", decode(reply)["id"])
        raise DeliveryError("UNSUPPORTED")

    async def poll(self, identifier):
        if self.platform == "instagram":
            data = await self.request("GET", f"{GRAPH}/{identifier}",params={"fields":"status_code"})
            if data["status_code"] == "FINISHED":
                reply = await self.request("POST", f"{GRAPH}/{self.account}/media_publish",
                                           data={"creation_id":identifier})
                return Receipt("PUBLISHED",reply["id"])
            if data["status_code"] in ("EXPIRED","ERROR"):
                raise DeliveryError("PROCESSING_FAILED")
        elif self.platform == "tiktok":
            data = await self.request("POST", TT + "/post/publish/status/fetch/",json={"publish_id":identifier})
            status = data["data"]["status"]
            if status == "PUBLISH_COMPLETE":
                return Receipt("PUBLISHED", identifier)
            if status == "FAILED":
                raise DeliveryError("PROCESSING_FAILED")
            if status == "SEND_TO_USER_INBOX":
                return Receipt("INBOX", identifier)
        elif self.platform in ("youtube","shorts"):
            data = await self.request("GET",YT + "/videos",params={"part":"status","id":identifier})
            status = data["items"][0]["status"]
            if status["uploadStatus"] == "processed":
                return Receipt("PUBLISHED" if status["privacyStatus"]=="public" else "PRIVATE",identifier)
            if status["uploadStatus"] in ("failed","rejected","deleted"):
                raise DeliveryError("PROCESSING_FAILED")
        return Receipt("PROCESSING",identifier)

    async def analytics(self, identifier):
        if self.platform in ("youtube","shorts"):
            data = await self.request("GET",YT+"/videos",params={"part":"statistics","id":identifier})
            stats = data["items"][0]["statistics"]
            return {k:int(stats[v]) for k,v in {"views":"viewCount","likes":"likeCount","comments":"commentCount"}.items() if v in stats}
        if self.platform == "instagram":
            stats = await self.request("GET",f"{GRAPH}/{identifier}",params={"fields":"like_count,comments_count"})
            return {k:int(stats[v]) for k,v in {"likes":"like_count","comments":"comments_count"}.items() if v in stats}
        return {}

