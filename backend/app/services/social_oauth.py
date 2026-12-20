"""OAuth authorization code exchange only with fixed provider endpoints."""
from urllib.parse import urlencode

import httpx

from app.core.config import settings
from app.services.official import CONFIG, GRAPH, TT, DeliveryError, decode

GOOGLE = ("GOOGLE","https://accounts.google.com/o/oauth2/v2/auth","https://oauth2.googleapis.com/token",
          "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly")
META = ("META","https://www.facebook.com/"+GRAPH.rsplit("/",1)[1]+"/dialog/oauth",GRAPH+"/oauth/access_token",
        "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish")
PROVIDERS = {
    "youtube": GOOGLE, "shorts": GOOGLE, "instagram": META, "facebook": META,
    "tiktok": ("TIKTOK","https://www.tiktok.com/v2/auth/authorize/",TT+"/oauth/token/","user.info.basic,video.upload"),
    "linkedin": ("LINKEDIN","https://www.linkedin.com/oauth/v2/authorization",
                 "https://www.linkedin.com/oauth/v2/accessToken","openid profile w_member_social"),
}


def credentials(platform):
    prefix, _, _, _ = PROVIDERS[platform]
    if prefix=="META":
        client,secret=CONFIG.get("META_APP_ID"),CONFIG.get("META_APP_SECRET")
    else:
        key=prefix+("_CLIENT_KEY" if prefix=="TIKTOK" else "_CLIENT_ID")
        client,secret=CONFIG.get(key),CONFIG.get(prefix+"_CLIENT_SECRET")
    if not client or not secret:
        raise DeliveryError("missing_credentials")
    return {"client_key" if prefix=="TIKTOK" else "client_id":client, "client_secret":secret}


def callback():
    return f"{settings.public_api_url}{settings.api_prefix}/connections/callback"


def consent(platform,state):
    prefix,url,_,scope=PROVIDERS[platform]
    params=credentials(platform)
    del params["client_secret"]
    params.update(scope=CONFIG.get(prefix+"_SOCIAL_SCOPE") or scope, response_type="code",redirect_uri=callback(),state=state)
    if prefix=="GOOGLE":
        params.update(access_type="offline",prompt="consent")
    return url+"?"+urlencode(params)


async def exchange(client,platform,account,code=None,refresh=None):
    payload=credentials(platform)
    if refresh:
        payload.update(grant_type="refresh_token",refresh_token=refresh)
    else:
        payload.update(grant_type="authorization_code",code=code,redirect_uri=callback())
    response=await client.post(PROVIDERS[platform][2],data=payload)
    if not response.is_success:
        raise DeliveryError("AUTH")
    data=response.json()
    if "access_token" not in data:
        raise DeliveryError("AUTH")
    if platform in ("instagram","facebook"):
        pages=decode(await client.get(GRAPH+"/me/accounts",headers={"Authorization":"Bearer "+data["access_token"]},
                                      params={"fields":"id,access_token,instagram_business_account"}))
        for page in pages["data"]:
            chosen=page if platform=="facebook" else page.get("instagram_business_account",{})
            if chosen.get("id")==account:
                return {"access_token":page["access_token"]}
        raise DeliveryError("CHANNEL_MISMATCH")
    if platform=="tiktok" and data.get("open_id")!=account:
        raise DeliveryError("CHANNEL_MISMATCH")
    return data
