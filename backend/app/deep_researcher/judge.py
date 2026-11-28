"""
Deep Researcher — LLM review of the subjective rubric criteria.

Only resource_quality, actionability and personalization are scored here; coverage,
ordering, grounding and recency are computed in code (agent.check_pathway), and pass/fail
is decided in code too (agent.make_verdict). The review runs on Gemini when the server
has a Gemini key, so the judge is a different model family from the default author (Groq).
"""
import logging

from app.deep_researcher.prompts import JUDGE_PROMPT
from app.deep_researcher.schemas import Pathway, SubjectiveReview
from app.utils.llm_factory import build_structured_chain

logger = logging.getLogger(__name__)

SUBJECTIVE = ("resource_quality", "actionability", "personalization")


def _gaps_text(gaps) -> str:
    return "\n".join(
        f"- {g.skill} (rel={g.relevance}, {g.difficulty}, prereqs={g.prerequisites})"
        for g in gaps
    )


def review_pathway(*, target_role: str, gaps, pathway: Pathway, current_year: int) -> SubjectiveReview:
    judge = build_structured_chain(JUDGE_PROMPT, SubjectiveReview, temperature=0.0, prefer="gemini")
    review: SubjectiveReview = judge.invoke({
        "current_year": current_year,
        "target_role": target_role,
        "gaps": _gaps_text(gaps),
        "pathway_json": pathway.model_dump_json(indent=1),
    })
    # The model may add or repeat criteria; keep one score per subjective criterion.
    picked = {}
    for s in review.rubric_scores:
        if s.criterion in SUBJECTIVE and s.criterion not in picked:
            picked[s.criterion] = s
    if len(picked) != len(SUBJECTIVE):
        raise ValueError(f"review returned {sorted(picked)} instead of {list(SUBJECTIVE)}")
    review.rubric_scores = [picked[c] for c in SUBJECTIVE]
    return review
