"""Deep Researcher — web search (recency-filtered Tavily), parallel and cached."""
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List

from app.utils.tavily import tavily_search

# Courses, docs, tutorials — restrict to the last 12 months so we don't surface
# deprecated framework versions or expired course pages.
SEARCH_TIME_RANGE = "year"
CACHE_TTL_SECONDS = 7 * 24 * 3600

# shortcut: per-process cache, lost on restart and not shared between workers; move it to a
# Supabase table if Tavily credits run short with several workers.
_cache: Dict[str, tuple[float, List[Dict]]] = {}


def search_web(query: str) -> List[Dict]:
    """One recency-filtered search. "basic" depth costs 1 Tavily credit instead of 2."""
    key = query.strip().lower()
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_TTL_SECONDS:
        return hit[1]
    results = tavily_search(query, max_results=5, time_range=SEARCH_TIME_RANGE, search_depth="basic")
    if results:  # never cache a failure or an empty answer
        _cache[key] = (time.time(), results)
    return results


def search_many(queries: List[str]) -> List[List[Dict]]:
    """Run all searches at once; results line up with `queries`."""
    if not queries:
        return []
    with ThreadPoolExecutor(max_workers=min(6, len(queries))) as pool:
        return list(pool.map(search_web, queries))
