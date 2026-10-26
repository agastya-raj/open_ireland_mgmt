import httpx
import logging

from backend.config import get_settings

logger = logging.getLogger(__name__)


async def _post_to_webhook(url: str, content: str, allowed_mentions: dict | None = None):
    if not url:
        return

    payload: dict = {"content": content}
    if allowed_mentions is not None:
        payload["allowed_mentions"] = allowed_mentions

    try:
        async with httpx.AsyncClient() as client:
            await client.post(url, json=payload, timeout=5.0)
    except Exception as exc:
        logger.warning("Discord webhook failed: %s", exc)


async def send_booking_notification(content: str):
    settings = get_settings()
    await _post_to_webhook(settings.BOOKING_WEBHOOK, content)


async def send_admin_notification(content: str, discord_id: str | None = None):
    settings = get_settings()
    mentions = None
    if discord_id:
        mentions = {"users": [discord_id], "parse": []}
    await _post_to_webhook(settings.ADMIN_WEBHOOK, content, allowed_mentions=mentions)
