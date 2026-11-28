"""Tests for the single-pass deep researcher pipeline (app.deep_researcher.agent)."""
from datetime import datetime, timezone

from app.deep_researcher import agent, tools
from app.deep_researcher.schemas import (
    GapIn,
    JudgeScore,
    MilestoneDraft,
    PathwayDraft,
    ResourcePick,
    Source,
    SubjectiveReview,
    ValidationResult,
)


def _gap(skill, rel=50, prereqs=()):
    return GapIn(skill=skill, category="tool", relevance=rel, difficulty="Medium", prerequisites=list(prereqs))


def _draft(skill, ids, checklist=3):
    return MilestoneDraft(
        skill=skill, phase="Foundations", estimated_weeks=2, objective="o",
        resources=[ResourcePick(source_id=i, kind="course", why="w") for i in ids],
        checklist=[f"c{i}" for i in range(checklist)], mini_project="p",
    )


def _sources():
    return [
        Source(id=1, gap="Python", title="Py course", url="https://py.org/course", provider="py.org", published="2026-06-01"),
        Source(id=2, gap="Docker", title="Docker docs", url="https://docs.docker.com", provider="docs.docker.com"),
        Source(id=3, gap="Docker", title="Old post", url="https://old.blog/docker", provider="old.blog", published="2019-01-01"),
    ]


# ── ordering ─────────────────────────────────────────────────────────────────

def test_order_gaps_puts_prerequisites_first_then_relevance():
    gaps = [_gap("Kubernetes", 95, ["Docker"]), _gap("Docker", 60, ["Linux"]), _gap("SQL", 80)]
    # Linux isn't a gap (the user has it), so Docker is ready; SQL outranks Docker on relevance.
    assert [g.skill for g in agent.order_gaps(gaps)] == ["SQL", "Docker", "Kubernetes"]


def test_order_gaps_survives_a_cycle():
    gaps = [_gap("A", 10, ["B"]), _gap("B", 20, ["A"])]
    assert sorted(g.skill for g in agent.order_gaps(gaps)) == ["A", "B"]


# ── research ─────────────────────────────────────────────────────────────────

def test_collect_sources_dedupes_caps_and_numbers(monkeypatch):
    hits = [{"url": f"https://x/{i}", "title": f"t{i}", "content": "  lots   of   text  "} for i in range(6)]
    monkeypatch.setattr(agent, "search_many", lambda queries: [hits, hits[:2] + [{"url": "https://y/1"}]])
    monkeypatch.setattr(agent, "keep_live", lambda s: (s, ValidationResult(checked=len(s), kept=len(s))))
    sources, _ = agent.collect_sources([_gap("Python"), _gap("Docker")], "Backend Engineer", 2026)
    assert [s.gap for s in sources].count("Python") == agent.SOURCES_PER_GAP
    assert [s.url for s in sources if s.gap == "Docker"] == ["https://y/1"]  # shared URLs stay with the first gap
    assert [s.id for s in sources] == list(range(1, len(sources) + 1))
    assert sources[0].snippet == "lots of text" and sources[0].provider == "x"


def test_search_cache_skips_repeat_queries_but_not_failures(monkeypatch):
    calls = []
    monkeypatch.setattr(tools, "_cache", {})
    monkeypatch.setattr(tools, "tavily_search", lambda q, **k: calls.append(q) or ([{"url": "u"}] if "ok" in q else []))
    tools.search_web("ok query"); tools.search_web("OK query ")
    tools.search_web("bad"); tools.search_web("bad")
    assert calls == ["ok query", "bad", "bad"]


# ── building + checks ────────────────────────────────────────────────────────

def test_build_pathway_maps_numbers_to_real_links_and_keeps_gap_order():
    gaps = [_gap("Python"), _gap("Docker")]
    drafts = [_draft("docker", [2, 99, 2]), _draft("Python", [1]), _draft("Rust", [1])]
    p = agent.build_pathway(drafts, gaps, _sources(), "Backend Engineer", "why")
    assert [m.skill for m in p.milestones] == ["Python", "Docker"]  # gap order, unknown skill dropped
    assert [r.url for r in p.milestones[1].resources] == ["https://docs.docker.com"]  # 99 ignored, duplicate ignored


def test_check_pathway_scores_and_problems():
    gaps = [_gap("Python"), _gap("Docker"), _gap("Go")]
    p = agent.build_pathway([_draft("Python", [1]), _draft("Docker", [], checklist=3)], gaps, _sources(), "R", "r")
    scores, problems = agent.check_pathway(p, gaps, _sources(), now=datetime(2026, 11, 20, tzinfo=timezone.utc))
    by = {s.criterion: s.score for s in scores}
    assert problems == {"Docker": "no resources picked, although sources were listed for this gap", "Go": "milestone is missing"}
    assert by["coverage"] == 4 and by["ordering"] == 5  # 2 of 3 gaps -> round(1 + 4 * 0.67)
    assert by["recency"] == 5  # the one picked source is from June 2026


def test_verdict_pass_fail_is_computed_not_trusted():
    code = [JudgeScore(criterion=c, score=5, rationale="r") for c in ("coverage", "ordering", "grounding", "recency")]
    review = SubjectiveReview(rubric_scores=[
        JudgeScore(criterion="resource_quality", score=5, rationale="r"),
        JudgeScore(criterion="actionability", score=5, rationale="r"),
        JudgeScore(criterion="personalization", score=2, rationale="r"),
    ])
    v = agent.make_verdict(code, review)
    assert v.overall_score > 4 and v.pass_fail == "fail"  # one score below 3 fails the plan
    assert len(v.rubric_scores) == 7


# ── whole pipeline ───────────────────────────────────────────────────────────

def _offline(monkeypatch, drafts, review_error=None):
    calls = {"draft": [], "review": 0}
    monkeypatch.setattr(agent, "collect_sources", lambda gaps, role, year: (_sources(), ValidationResult(checked=3, kept=3)))

    def fake_draft(role, year, context, gaps, sources, feedback=""):
        calls["draft"].append(([g.skill for g in gaps], feedback))
        return drafts[len(calls["draft"]) - 1]

    def fake_review(**kw):
        calls["review"] += 1
        if review_error:
            raise review_error
        return SubjectiveReview(rubric_scores=[JudgeScore(criterion=c, score=4, rationale="r") for c in ("resource_quality", "actionability", "personalization")])

    monkeypatch.setattr(agent, "draft_pathway", fake_draft)
    monkeypatch.setattr(agent, "review_pathway", fake_review)
    return calls


def test_good_first_draft_takes_two_llm_calls(monkeypatch):
    calls = _offline(monkeypatch, [PathwayDraft(milestones=[_draft("Python", [1]), _draft("Docker", [2])], rationale="r")])
    out = agent.run_deep_research([_gap("Docker", 90, ["Python"]), _gap("Python", 50)], "Backend Engineer")
    assert out["llm_calls"] == 2 and len(calls["draft"]) == 1 and calls["review"] == 1
    assert [m.skill for m in out["pathway"].milestones] == ["Python", "Docker"]
    assert out["verdict"].pass_fail == "pass"


def test_fix_pass_regenerates_only_failing_milestones(monkeypatch):
    first = PathwayDraft(milestones=[_draft("Python", [1])], rationale="r")  # Docker missing
    fix = PathwayDraft(milestones=[_draft("Docker", [2])], rationale="ignored")
    calls = _offline(monkeypatch, [first, fix])
    out = agent.run_deep_research([_gap("Python"), _gap("Docker")], "Backend Engineer")
    assert out["llm_calls"] == 3
    assert calls["draft"][1][0] == ["Docker"] and "milestone is missing" in calls["draft"][1][1]
    assert [m.skill for m in out["pathway"].milestones] == ["Python", "Docker"]
    assert out["pathway"].rationale == "r"


def test_review_failure_still_returns_a_pathway(monkeypatch):
    _offline(monkeypatch, [PathwayDraft(milestones=[_draft("Python", [1])], rationale="r")], review_error=RuntimeError("429"))
    out = agent.run_deep_research([_gap("Python")], "Backend Engineer")
    assert out["pathway"].milestones and out["verdict"].confidence == "low"
    assert len(out["verdict"].rubric_scores) == 4
