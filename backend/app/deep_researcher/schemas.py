"""
Deep Researcher Agent — Pydantic schemas.

The structurer returns a PathwayDraft that cites sources by number; code turns it
into the Pathway tree (Pathway -> Milestone[] -> Resource[]) the API and UI use.
"""
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


# ── Output tree ──────────────────────────────────────────────────────────────

class Resource(BaseModel):
    title: str
    kind: str = Field(
        description="Resource type: course, doc, video, article, project, blog, tutorial, book"
    )
    provider: str = Field(description="e.g. Coursera, YouTube, official docs, fast.ai")
    url: str
    why: str = Field(description="1 sentence — why this resource for this milestone")


class Milestone(BaseModel):
    phase: Literal["Foundations", "Intermediate", "Advanced"]
    skill: str = Field(description="Gap skill being closed")
    estimated_weeks: int
    objective: str = Field(description="What the learner will be able to do after this milestone")
    resources: List[Resource] = Field(default_factory=list)
    checklist: List[str] = Field(description="3-5 concrete, checkable items")
    mini_project: Optional[str] = Field(None, description="Hands-on project suggestion")


class Pathway(BaseModel):
    target_role: str
    milestones: List[Milestone]
    rationale: str = Field(description="2-3 sentence reasoning on why the ordering works")


# ── Input gap shape (mirrors gap_analysis.schemas.GapSchema) ─────────────────

class GapIn(BaseModel):
    skill: str
    category: str
    relevance: int
    difficulty: str
    prerequisites: List[str] = Field(default_factory=list)
    why: str = ""
    level_required: str = "intermediate"


# ── Research sources + structurer output ────────────────────────────────────

class Source(BaseModel):
    """A live search result the structurer may cite, by `id` only."""
    id: int
    gap: str
    title: str
    url: str
    provider: str
    published: Optional[str] = None
    snippet: str = ""


class ResourcePick(BaseModel):
    source_id: int = Field(description="The [S#] number of a source listed in RESEARCH SOURCES")
    kind: str = Field(description="course, doc, video, article, project, blog, tutorial, or book")
    why: str = Field(description="1 sentence: why this resource for this milestone")


class MilestoneDraft(BaseModel):
    skill: str = Field(description="The gap skill name, exactly as given")
    phase: Literal["Foundations", "Intermediate", "Advanced"]
    estimated_weeks: int
    objective: str = Field(description="What the learner will be able to do after this milestone")
    resources: List[ResourcePick] = Field(description="2-4 picks from the sources")
    checklist: List[str] = Field(description="3-5 concrete, checkable items")
    mini_project: Optional[str] = Field(None, description="Hands-on project in the context of the target role")


class PathwayDraft(BaseModel):
    milestones: List[MilestoneDraft]
    rationale: str = Field(description="2-3 sentences on why this plan suits this learner")


# ── Evaluation: LLM-as-judge ─────────────────────────────────────────────────

JudgeCriterion = Literal[
    "coverage",          # every gap addressed with a concrete milestone
    "ordering",          # milestones respect prerequisite logic
    "resource_quality",  # resources real, relevant, role-aligned
    "actionability",     # checklist + project concrete and doable
    "personalization",   # plan reflects the target role + user gaps
    "grounding",         # claims/links backed by the research notes
    "recency",           # resources current, not deprecated/expired
]


class JudgeScore(BaseModel):
    criterion: JudgeCriterion
    score: int = Field(ge=1, le=5)
    rationale: str = Field(description="One concise reason with evidence")


class SubjectiveReview(BaseModel):
    """What only a model can judge; the other rubric criteria are computed in code."""
    rubric_scores: List[JudgeScore] = Field(
        description="Exactly three scores: resource_quality, actionability, personalization"
    )
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    improvement_actions: List[str] = Field(
        default_factory=list, description="Concrete fixes, naming the milestone and the problem"
    )
    confidence: Literal["low", "medium", "high"] = "medium"


class JudgeVerdict(BaseModel):
    overall_score: float = Field(ge=1, le=5)
    pass_fail: Literal["pass", "fail"]
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    improvement_actions: List[str] = Field(
        default_factory=list,
        description="Concrete fixes the structurer should apply on a retry",
    )
    rubric_scores: List[JudgeScore] = Field(default_factory=list)
    confidence: Literal["low", "medium", "high"] = "medium"


# ── Validation: link grounding + liveness ────────────────────────────────────

class DroppedResource(BaseModel):
    milestone_skill: str
    title: str
    url: str
    reason: Literal["ungrounded", "dead_link"]


class ValidationResult(BaseModel):
    checked: int = 0
    kept: int = 0
    dropped: List[DroppedResource] = Field(default_factory=list)


# ── API request / response ───────────────────────────────────────────────────

class DeepResearchRequest(BaseModel):
    target_role_id: str
    max_iter: int = 3  # unused since the single-pass pipeline; kept so older clients still validate


class DeepResearchResponse(BaseModel):
    success: bool
    target_role: str
    role_slug: str
    pathway: Pathway
    iterations_used: int
    sources: List[str] = Field(default_factory=list)
    quality_score: Optional[float] = None
    quality_passed: Optional[bool] = None
    verdict: Optional[JudgeVerdict] = None
    validation: Optional[ValidationResult] = None
