"""Tests for the subjective review in app.deep_researcher.judge."""
import pytest

from app.deep_researcher import judge
from app.deep_researcher.schemas import GapIn, JudgeScore, Pathway, SubjectiveReview


def _review(criteria):
    return SubjectiveReview(rubric_scores=[JudgeScore(criterion=c, score=4, rationale="r") for c in criteria])


def _run(monkeypatch, review):
    seen = {}

    class _Chain:
        def invoke(self, payload):
            return review

    def fake_chain(prompt, schema, temperature=0.2, prefer=None):
        seen["prefer"] = prefer
        return _Chain()

    monkeypatch.setattr(judge, "build_structured_chain", fake_chain)
    out = judge.review_pathway(
        target_role="Backend Engineer",
        gaps=[GapIn(skill="Docker", category="tool", relevance=80, difficulty="Medium")],
        pathway=Pathway(target_role="Backend Engineer", milestones=[], rationale="r"),
        current_year=2026,
    )
    return out, seen


def test_review_runs_on_gemini_and_keeps_one_score_per_criterion(monkeypatch):
    out, seen = _run(monkeypatch, _review(["personalization", "coverage", "resource_quality", "actionability", "actionability"]))
    assert seen["prefer"] == "gemini"
    assert [s.criterion for s in out.rubric_scores] == list(judge.SUBJECTIVE)


def test_review_missing_a_criterion_is_an_error(monkeypatch):
    with pytest.raises(ValueError):
        _run(monkeypatch, _review(["resource_quality", "actionability"]))


def test_gaps_text_formats_each_gap():
    gaps = [
        GapIn(skill="Kubernetes", category="devops", relevance=9, difficulty="hard", prerequisites=["Docker"]),
        GapIn(skill="gRPC", category="backend", relevance=6, difficulty="medium"),
    ]
    text = judge._gaps_text(gaps)
    assert "Kubernetes (rel=9, hard, prereqs=['Docker'])" in text
    assert text.count("\n") == 1
