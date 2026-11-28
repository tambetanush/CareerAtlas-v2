"""
Deep Researcher — single-pass pipeline.

  order gaps (code) -> search every gap in parallel (code) -> drop dead links (code)
  -> structure (1 LLM call) -> coverage/grounding/ordering/recency checks (code)
  -> fix only the failing milestones (0-1 LLM call) -> judge (1 LLM call, Gemini when available)

Usually 2 LLM calls, never more than 3. Code does everything that has an exact answer:
prerequisite order, which gaps got researched, whether every link is real (the model cites
sources by number, so it cannot invent a URL), and how recent the sources are. The model
does only what needs judgement: writing the plan, and scoring its quality.
"""
import logging
import re
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

from app.deep_researcher.judge import review_pathway
from app.deep_researcher.prompts import STRUCTURE_PROMPT
from app.deep_researcher.schemas import (
    GapIn,
    JudgeScore,
    JudgeVerdict,
    Milestone,
    MilestoneDraft,
    Pathway,
    PathwayDraft,
    Resource,
    Source,
    ValidationResult,
)
from app.deep_researcher.tools import search_many
from app.deep_researcher.validation import keep_live
from app.utils.llm_factory import build_structured_chain

logger = logging.getLogger(__name__)

SOURCES_PER_GAP = 4
SNIPPET_CHARS = 280
RECENT_DAYS = 2 * 365


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9+#]", "", (name or "").lower())


# ── 1. Order (code) ──────────────────────────────────────────────────────────

def order_gaps(gaps: List[GapIn]) -> List[GapIn]:
    """Prerequisites first; among gaps that are ready, the most relevant first.

    Prerequisites that aren't themselves gaps are ignored (the user has them). A cycle
    can't be ordered, so whatever is left is appended by relevance.
    """
    by_key = {_key(g.skill): g for g in gaps}
    pending = {k: {_key(p) for p in g.prerequisites} & set(by_key) - {k} for k, g in by_key.items()}
    ordered: List[GapIn] = []
    while pending:
        ready = [k for k, deps in pending.items() if not deps]
        if not ready:
            ready = list(pending)
        nxt = max(ready, key=lambda k: by_key[k].relevance)
        ordered.append(by_key[nxt])
        pending.pop(nxt)
        for deps in pending.values():
            deps.discard(nxt)
    return ordered


# ── 2. Research (code) ───────────────────────────────────────────────────────

def gap_query(gap: GapIn, target_role: str, year: int) -> str:
    return f"{gap.skill} for {target_role}: best course, tutorial or official docs {year}"


def _provider(url: str) -> str:
    host = urlparse(url).netloc.lower()
    return host[4:] if host.startswith("www.") else host


def collect_sources(gaps: List[GapIn], target_role: str, year: int) -> Tuple[List[Source], ValidationResult]:
    """Search every gap at once, keep each URL once (first gap wins), drop dead pages."""
    results = search_many([gap_query(g, target_role, year) for g in gaps])
    seen, raw = set(), []
    for gap, hits in zip(gaps, results):
        kept = 0
        for h in hits:
            url = (h.get("url") or "").strip()
            if not url or url.rstrip("/").lower() in seen or kept == SOURCES_PER_GAP:
                continue
            seen.add(url.rstrip("/").lower())
            kept += 1
            raw.append(Source(
                id=0, gap=gap.skill, title=(h.get("title") or url)[:150], url=url,
                provider=_provider(url), published=h.get("published_date"),
                snippet=" ".join((h.get("content") or "").split())[:SNIPPET_CHARS],
            ))
    live, validation = keep_live(raw)
    return [s.model_copy(update={"id": i}) for i, s in enumerate(live, 1)], validation


def _sources_text(gaps: List[GapIn], sources: List[Source]) -> str:
    blocks = []
    for g in gaps:
        mine = [s for s in sources if s.gap == g.skill]
        lines = [f"[S{s.id}] {s.title} · {s.provider} · {s.published or 'date n/a'}\n    {s.snippet}" for s in mine]
        blocks.append(f"## {g.skill}\n" + ("\n".join(lines) if lines else "(no sources found)"))
    return "\n\n".join(blocks)


def _gaps_text(gaps: List[GapIn]) -> str:
    return "\n".join(
        f"{i}. {g.skill} (relevance {g.relevance}, {g.difficulty}"
        + (f", needs {', '.join(g.prerequisites)}" if g.prerequisites else "")
        + ")"
        for i, g in enumerate(gaps, 1)
    )


# ── 3. Structure (1 LLM call, +1 for fixes) ──────────────────────────────────

def draft_pathway(target_role, year, context, gaps, sources, feedback="") -> PathwayDraft:
    chain = build_structured_chain(STRUCTURE_PROMPT, PathwayDraft, temperature=0.2)
    return chain.invoke({
        "target_role": target_role,
        "current_year": year,
        "context": context or "(none)",
        "gaps": _gaps_text(gaps),
        "sources": _sources_text(gaps, sources),
        "feedback": feedback or "(none)",
    })


def build_pathway(drafts: List[MilestoneDraft], gaps: List[GapIn], sources: List[Source],
                  target_role: str, rationale: str) -> Pathway:
    """Map source numbers to real links, keep gap order, drop milestones for unknown skills."""
    by_id = {s.id: s for s in sources}
    by_gap = {}
    for d in drafts:
        k = _key(d.skill)
        if k in {_key(g.skill) for g in gaps} and k not in by_gap:
            by_gap[k] = d
    milestones = []
    for g in gaps:
        d = by_gap.get(_key(g.skill))
        if not d:
            continue
        resources, used = [], set()
        for pick in d.resources:
            src = by_id.get(pick.source_id)
            if not src or src.id in used:
                continue  # a number that wasn't offered is simply ignored
            used.add(src.id)
            resources.append(Resource(title=src.title, kind=pick.kind, provider=src.provider, url=src.url, why=pick.why))
        milestones.append(Milestone(
            phase=d.phase, skill=g.skill, estimated_weeks=max(1, d.estimated_weeks),
            objective=d.objective, resources=resources[:4], checklist=d.checklist,
            mini_project=d.mini_project,
        ))
    return Pathway(target_role=target_role, milestones=milestones, rationale=rationale)


# ── 4. Checks (code) ─────────────────────────────────────────────────────────

def _age_days(published: Optional[str], now: datetime) -> Optional[int]:
    if not published:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d", "%a, %d %b %Y %H:%M:%S %Z"):
        try:
            dt = datetime.strptime(published.replace("Z", "+0000"), fmt)
            return (now - (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc))).days
        except ValueError:
            continue
    return None


def _score(fraction: float) -> int:
    return max(1, min(5, round(1 + 4 * fraction)))


def check_pathway(pathway: Pathway, gaps: List[GapIn], sources: List[Source],
                  now: Optional[datetime] = None) -> Tuple[List[JudgeScore], Dict[str, str]]:
    """Exact rubric scores plus per-skill problems worth one fix pass."""
    now = now or datetime.now(timezone.utc)
    have = {_key(m.skill): m for m in pathway.milestones}
    problems: Dict[str, str] = {}
    for g in gaps:
        m = have.get(_key(g.skill))
        if not m:
            problems[g.skill] = "milestone is missing"
        elif not m.resources and any(s.gap == g.skill for s in sources):
            problems[g.skill] = "no resources picked, although sources were listed for this gap"
        elif len(m.checklist) < 3:
            problems[g.skill] = "checklist needs 3-5 concrete items"

    covered = sum(1 for g in gaps if _key(g.skill) in have) / max(1, len(gaps))
    with_links = sum(1 for m in pathway.milestones if m.resources) / max(1, len(pathway.milestones))
    by_url = {s.url: s for s in sources}
    ages = [_age_days(by_url[r.url].published, now) for m in pathway.milestones for r in m.resources if r.url in by_url]
    # Searches were limited to the last year, so an undated result still earns most of the credit.
    recent = sum(1.0 if a is not None and a <= RECENT_DAYS else 0.0 if a is not None else 0.75 for a in ages) / max(1, len(ages))
    scores = [
        JudgeScore(criterion="coverage", score=_score(covered), rationale=f"{covered:.0%} of gaps have a milestone"),
        JudgeScore(criterion="ordering", score=5, rationale="Order computed in code from prerequisites, then relevance"),
        JudgeScore(criterion="grounding", score=_score(with_links),
                   rationale=f"Every link comes from live search results; {with_links:.0%} of milestones have resources"),
        JudgeScore(criterion="recency", score=_score(recent) if ages else 3,
                   rationale=f"{recent:.0%} recency credit across {len(ages)} resources" if ages else "No resources to date"),
    ]
    return scores, problems


def make_verdict(code_scores: List[JudgeScore], review) -> JudgeVerdict:
    """Pass/fail is decided here, from all seven scores, not by the model."""
    scores = code_scores + (list(review.rubric_scores) if review else [])
    overall = round(sum(s.score for s in scores) / len(scores), 2)
    passed = overall >= 4.0 and min(s.score for s in scores) >= 3
    return JudgeVerdict(
        overall_score=overall,
        pass_fail="pass" if passed else "fail",
        strengths=review.strengths if review else [],
        weaknesses=review.weaknesses if review else ["Quality review unavailable; scores cover code checks only"],
        improvement_actions=review.improvement_actions if review else [],
        rubric_scores=scores,
        confidence=review.confidence if review else "low",
    )


# ── Pipeline ─────────────────────────────────────────────────────────────────

def run_deep_research(gaps: List[GapIn], target_role: str, context: str = "") -> dict:
    year = datetime.now().year
    ordered = order_gaps(gaps)
    sources, validation = collect_sources(ordered, target_role, year)

    draft = draft_pathway(target_role, year, context, ordered, sources)
    pathway = build_pathway(draft.milestones, ordered, sources, target_role, draft.rationale)
    code_scores, problems = check_pathway(pathway, ordered, sources)
    llm_calls = 1

    if problems:
        # One targeted fix: regenerate only the failing milestones, keep everything else.
        failing = [g for g in ordered if g.skill in problems]
        feedback = "\n".join(f"- {skill}: {why}" for skill, why in problems.items())
        try:
            fix = draft_pathway(target_role, year, context, failing, sources, feedback)
            llm_calls += 1
            fixed = {_key(m.skill): m for m in fix.milestones}
            merged = [fixed.get(_key(m.skill), m) for m in draft.milestones] + [
                m for k, m in fixed.items() if k not in {_key(d.skill) for d in draft.milestones}
            ]
            candidate = build_pathway(merged, ordered, sources, target_role, draft.rationale)
            cand_scores, cand_problems = check_pathway(candidate, ordered, sources)
            if len(cand_problems) <= len(problems):  # keep whichever version is better
                pathway, code_scores, problems = candidate, cand_scores, cand_problems
        except Exception:
            logger.warning("deep_researcher fix pass failed; keeping first draft", exc_info=True)

    try:
        review = review_pathway(target_role=target_role, gaps=ordered, pathway=pathway, current_year=year)
        llm_calls += 1
    except Exception:
        logger.warning("deep_researcher review failed; verdict uses code checks only", exc_info=True)
        review = None

    verdict = make_verdict(code_scores, review)
    logger.info(
        "deep_researcher done: gaps=%d sources=%d llm_calls=%d overall=%.2f %s",
        len(ordered), len(sources), llm_calls, verdict.overall_score, verdict.pass_fail,
    )
    return {
        "pathway": pathway,
        "verdict": verdict,
        "validation": validation,
        "sources": [s.url for s in sources],
        "searches": len(ordered),
        "llm_calls": llm_calls,
    }
