"""
Deep Researcher — prompt templates.

Only two prompts remain: the structurer writes the pathway from numbered sources,
and the judge scores the three criteria code cannot check. Search queries, ordering,
coverage, grounding and recency are handled in code (see agent.py).
"""
from langchain_core.prompts import ChatPromptTemplate


STRUCTURE_PROMPT = ChatPromptTemplate.from_template('''You are a senior learning-path designer.

TARGET ROLE: {target_role}
CURRENT YEAR: {current_year}

CANDIDATE CONTEXT (may be empty):
{context}

SKILL GAPS — write exactly one milestone per gap, in THIS order (prerequisites already come first):
{gaps}

RESEARCH SOURCES, grouped by gap. Cite them only by their [S#] number:
{sources}

FIX REQUESTS (empty on the first attempt):
{feedback}

Rules:
- `skill` must be the gap name exactly as written above.
- Pick 2-4 resources per milestone by `source_id`. Prefer the gap's own sources; a source
  listed under another gap is fine if it clearly teaches this skill. Never pick a number
  that is not listed. If a gap has no sources, return an empty resources list.
- Prefer the most recent, most authoritative sources (official docs, well-known courses).
- `phase`: Foundations for prerequisites and basics, Advanced for the hardest skills.
- `checklist`: 3-5 concrete, checkable actions. `mini_project`: one project that uses the
  skill in the context of the target role.
- `rationale`: why this plan suits this learner.
- Address every fix request.''')


JUDGE_PROMPT = ChatPromptTemplate.from_template('''You are a strict evaluator of AI-generated career learning pathways.

Coverage, ordering, link grounding and recency were already checked in code. Score ONLY these
three criteria from 1 (poor) to 5 (excellent):
- resource_quality — the chosen resources are relevant, authoritative and right for each skill.
- actionability    — checklists and mini-projects are concrete and doable.
- personalization  — the plan fits the target role and this learner's specific gaps.

CURRENT YEAR: {current_year}
TARGET ROLE: {target_role}

USER GAPS:
{gaps}

PATHWAY JSON:
{pathway_json}

Return exactly three rubric_scores (one per criterion above), with a one-line rationale each.
`improvement_actions` must name the milestone and the specific problem.''')
