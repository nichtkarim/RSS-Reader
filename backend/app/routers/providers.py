from fastapi import APIRouter, Depends

from app.config import settings
from app.schemas import ProviderOut

router = APIRouter(prefix="/providers", tags=["providers"])

PROVIDERS = [
    ProviderOut(name="rss", display_name="RSS / Atom", description="Klassische RSS- und Atom-Feeds.",
                supports_discovery=True, supports_oauth=False, supports_webhooks=False, enabled=True),
    ProviderOut(name="json_feed", display_name="JSON Feed", description="Moderne JSON-Feeds.",
                supports_discovery=True, supports_oauth=False, supports_webhooks=False, enabled=True),
    ProviderOut(name="youtube", display_name="YouTube",
                description="Kanäle und Playlists über öffentliche RSS-Feeds; optional YouTube Data API.",
                supports_discovery=True, supports_oauth=False, supports_webhooks=True, enabled=True),
    ProviderOut(name="instagram", display_name="Instagram",
                description="Business- und Creator-Konten über die offizielle Meta-API (OAuth).",
                supports_discovery=False, supports_oauth=True, supports_webhooks=True,
                enabled=settings.instagram_enabled),
    ProviderOut(name="webhook", display_name="Generischer Webhook", description="Eingehende Webhooks als Quelle.",
                supports_discovery=False, supports_oauth=False, supports_webhooks=True, enabled=True),
]


@router.get("", response_model=list[ProviderOut])
async def list_providers():
    return PROVIDERS


@router.get("/{name}/capabilities", response_model=ProviderOut)
async def capabilities(name: str):
    for p in PROVIDERS:
        if p.name == name:
            return p
    from fastapi import HTTPException
    raise HTTPException(404, "Provider nicht gefunden.")
