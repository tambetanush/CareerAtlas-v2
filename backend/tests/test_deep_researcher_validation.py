"""Tests for app.deep_researcher.validation (link liveness before structuring)."""
from app.deep_researcher import validation
from app.deep_researcher.schemas import Source


def _src(url, gap="Docker"):
    return Source(id=0, gap=gap, title=url, url=url, provider="p")


def test_norm_strips_trailing_slash_and_lowercases():
    assert validation._norm(" HTTPS://Example.com/Docs/ ") == "https://example.com/docs"
    assert validation._norm(None) == ""


def test_keep_live_drops_only_explicitly_dead_links(monkeypatch):
    async def fake_probe_all(urls):
        return {"https://a/dead": True, "https://a/live": False}  # https://a/unknown: not probed -> kept

    monkeypatch.setattr(validation, "_probe_all", fake_probe_all)
    live, result = validation.keep_live([_src("https://a/dead"), _src("https://a/live"), _src("https://a/unknown")])
    assert [s.url for s in live] == ["https://a/live", "https://a/unknown"]
    assert (result.checked, result.kept) == (3, 2)
    assert result.dropped[0].reason == "dead_link" and result.dropped[0].milestone_skill == "Docker"
