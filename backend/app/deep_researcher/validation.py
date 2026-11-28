"""
Deep Researcher — link liveness.

Runs on search results BEFORE the structurer sees them, so the model can only cite
live pages. Grounding needs no check any more: the structurer cites sources by number
and code maps numbers to URLs, so an invented link cannot reach the pathway.

An explicit 4xx/5xx marks a link dead. Network errors and timeouts are UNKNOWN and
kept (a bot-blocked HEAD request must not remove a genuine resource).
"""
import asyncio
import logging
from typing import List, Tuple

import httpx

from app.deep_researcher.schemas import DroppedResource, Source, ValidationResult

logger = logging.getLogger(__name__)

_UA = "Mozilla/5.0 (compatible; CareerAtlas/1.0; +https://careeratlas.app)"
_RETRY_GET_STATUSES = {401, 403, 405, 429}


def _norm(url: str) -> str:
    return (url or "").strip().rstrip("/").lower()


async def _probe(client: httpx.AsyncClient, url: str) -> Tuple[str, bool]:
    """Return (url, is_dead). is_dead True only on an explicit 4xx/5xx."""
    try:
        r = await client.head(url, follow_redirects=True, timeout=6.0)
        if r.status_code in _RETRY_GET_STATUSES:
            r = await client.get(url, follow_redirects=True, timeout=8.0)
        return url, r.status_code >= 400
    except Exception:
        # DNS failure, timeout, TLS error, bot block — unknown, don't drop.
        return url, False


async def _probe_all(urls: List[str]) -> dict:
    if not urls:
        return {}
    async with httpx.AsyncClient(headers={"User-Agent": _UA}) as client:
        results = await asyncio.gather(*[_probe(client, u) for u in urls])
    return {u: dead for u, dead in results}


def keep_live(sources: List[Source]) -> Tuple[List[Source], ValidationResult]:
    """Drop sources whose page answers 4xx/5xx. Called from a sync route (no running loop)."""
    dead = asyncio.run(_probe_all([s.url for s in sources]))
    live = [s for s in sources if not dead.get(s.url, False)]
    dropped = [
        DroppedResource(milestone_skill=s.gap, title=s.title, url=s.url, reason="dead_link")
        for s in sources
        if dead.get(s.url, False)
    ]
    result = ValidationResult(checked=len(sources), kept=len(live), dropped=dropped)
    logger.info("deep_researcher links: checked=%d live=%d", result.checked, result.kept)
    return live, result
