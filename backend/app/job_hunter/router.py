import asyncio
import logging
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.dependencies.auth import require_user_id
from app.dependencies.database import db_client
from app.job_hunter.agent import job_finder_agent
from app.job_hunter.schemas import JobExplanation, JobResult, JobSearchResponse, ScoreBreakdown
from app.resume_extraction.router import fetch_full_resume
from app.utils.resumes import latest_resume_id, user_skills as shared_user_skills

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/research-jobs", tags=["Jobs"])


class ResearchJobsRequest(BaseModel):
    target_role_id: str


def _posted_days_to_int(v) -> int:
    """Coerce the LLM's free-text 'posted' value into a day count for the int column."""
    if v is None:
        return 0
    if isinstance(v, int):
        return v
    s = str(v).lower()
    m = re.search(r"\d+", s)
    if not m:
        return 0
    n = int(m.group())
    if "week" in s:
        return n * 7
    if "month" in s:
        return n * 30
    return n


def _safe_first(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return rows[0] if rows else {}


def _resolve_profile_context(user_id: str) -> tuple[str, str]:
    query_role = ""  # no role chosen yet; never shown to the user as a placeholder title
    location = "Remote"

    try:
        profile_resp = (
            db_client.table("profiles")
            .select("location,target_role_id")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        profile = _safe_first(profile_resp.data or [])
        location = profile.get("location") or location
        target_role_id = profile.get("target_role_id")
        if target_role_id:
            role_resp = (
                db_client.table("target_roles")
                .select("title")
                .eq("id", target_role_id)
                .limit(1)
                .execute()
            )
            role = _safe_first(role_resp.data or [])
            query_role = role.get("title") or query_role
    except Exception:
        logger.warning("profile/role context lookup failed for user %s", user_id, exc_info=True)

    if location == "Remote":
        try:
            resume_id = latest_resume_id(user_id)
            if resume_id:
                contact_resp = (
                    db_client.table("contacts")
                    .select("location")  # contacts has no city/country columns
                    .eq("resume_id", resume_id)
                    .limit(1)
                    .execute()
                )
                contact = _safe_first(contact_resp.data or [])
                location = (
                    contact.get("location")
                    or contact.get("city")
                    or contact.get("country")
                    or location
                )
        except Exception:
            logger.warning("contact-location lookup failed for user %s", user_id, exc_info=True)

    return query_role, location or "Remote"


def _is_effectively_empty_score(score_payload: dict[str, Any]) -> bool:
    if not score_payload:
        return True
    keys = ("semantic", "skill_overlap", "experience", "education", "final")
    try:
        return all(float(score_payload.get(key) or 0) == 0 for key in keys)
    except (TypeError, ValueError):
        logger.debug("non-numeric score payload treated as empty: %r", score_payload)
        return True


def _row_to_job_result(row: dict[str, Any]) -> JobResult:
    score_payload = row.get("score_json") or row.get("score") or {}
    explanation_payload = row.get("explanation_json") or row.get("explanation") or {}
    matched = row.get("matched") or explanation_payload.get("strengths") or []
    missing = row.get("missing") or explanation_payload.get("gaps") or []
    final_value = score_payload.get("final")
    if final_value is None:
        final_value = row.get("match_pct", 0)
    final_pct = float(final_value)
    if final_pct <= 1:
        final_pct *= 100
    if _is_effectively_empty_score(score_payload):
        matched_count = len(matched)
        missing_count = len(missing)
        base = max(matched_count + missing_count, 1)
        semantic = min(100.0, final_pct * 0.9)
        skill_overlap = min(100.0, (matched_count / base) * 100 if base else final_pct)
        experience = 70.0 if not any("experience" in str(m).lower() for m in missing) else 55.0
        education = 75.0 if not any("education" in str(m).lower() for m in missing) else 60.0
        score_payload = {
            "semantic": semantic,
            "skill_overlap": skill_overlap,
            "experience": experience,
            "education": education,
            "final": final_pct,
        }

    return JobResult(
        job_id=str(row.get("job_id") or row.get("id") or ""),
        title=row.get("title") or "Untitled role",
        company=row.get("company"),
        location=row.get("location"),
        apply_url=row.get("external_url") or row.get("apply_url"),
        score=ScoreBreakdown(
            semantic=float(score_payload.get("semantic") or 0),
            skill_overlap=float(score_payload.get("skill_overlap") or 0),
            experience=float(score_payload.get("experience") or 0),
            education=float(score_payload.get("education") or 0),
            final=round(float(final_pct), 2),
        ),
        explanation=JobExplanation(
            strengths=list(explanation_payload.get("strengths") or matched or []),
            gaps=list(explanation_payload.get("gaps") or missing or []),
            reasoning=explanation_payload.get("reasoning")
            or row.get("description")
            or "Legacy job match record.",
        ),
        remote=row.get("remote"),
        seniority=row.get("seniority"),
        match_pct=int(round(float(row.get("match_pct") or final_pct))),
        matched=list(matched or []),
        missing=list(missing or []),
        salary=row.get("salary"),
        posted_days=row.get("posted_days"),
        description=row.get("description"),
        external_url=row.get("external_url") or row.get("apply_url"),
    )


_LEGACY_DROP = {"job_id", "query_role", "user_location_preference", "score_json", "explanation_json"}


def _insert_job_matches(rows: list[dict[str, Any]]) -> list[str]:
    """Insert all rows in one call; returns their ids. Falls back to the legacy columns."""
    if not rows:
        return []
    try:
        resp = db_client.table("job_matches").insert(rows).execute()
    except Exception:
        logger.warning("job_matches insert failed with structured columns; retrying legacy shape", exc_info=True)
        legacy = [{k: v for k, v in r.items() if k not in _LEGACY_DROP} for r in rows]
        resp = db_client.table("job_matches").insert(legacy).execute()
    return [r["id"] for r in resp.data or []]


@router.post("/", response_model=JobSearchResponse)
def research_jobs(req: ResearchJobsRequest, user_id: str = Depends(require_user_id)):
    try:
        # 1) Resolve target role from Supabase.
        role_resp = (
            db_client.table("target_roles")
            .select("id,title")
            .eq("id", req.target_role_id)
            .limit(1)
            .execute()
        )
        if not role_resp.data:
            raise HTTPException(status_code=404, detail="Target role not found")
        role_info = role_resp.data[0]

        # 2) Get latest resume for user.
        resume_id = latest_resume_id(user_id)
        if not resume_id:
            raise HTTPException(status_code=400, detail="Run resume extraction first")

        # 3) Pull profile/location and resume context from normalized schema.
        full = asyncio.run(fetch_full_resume(resume_id))  # batched reads; this sync route runs in a worker thread
        _, location = _resolve_profile_context(user_id)

        user_skills = shared_user_skills(user_id, resume_id)
        if not user_skills:
            raise HTTPException(status_code=400, detail="No skills found. Re-run resume extraction.")

        exp_items = [
            {
                "title": e.get("title"),
                "company": e.get("company"),
                "start_date": e.get("start_date"),
                "end_date": e.get("end_date"),
                "description_bullets": [b for b in e.get("description_bullets", []) if b],
            }
            for e in full["experience"]
        ]

        # 4) Run Adzuna + Jina + Gemini pipeline.
        resume_payload = {
            "skills": [s for s in user_skills if s],
            "programming_languages": full["programming_languages"],
            "headline": full.get("headline") or "",
            "experience": exp_items,
            "education": [{"degree": e.get("degree"), "institution": e.get("institution")} for e in full["education"]],
            "projects": [{"name": p.get("name"), "description": p.get("description")} for p in full["projects"]],
            "summary": full.get("summary") or "",
        }
        parsed = job_finder_agent(
            resume=resume_payload,
            target_role=role_info["title"],
            user_location_pref=location or "Remote",
            top_k=8,
        )

        # 5) Persist jobs using the legacy flat columns plus the structured payload.
        rows = []
        for job in parsed.jobs:
            payload = job.model_dump()
            insert_row = {
                "user_id": user_id,
                "job_id": payload.get("job_id"),
                "query_role": parsed.query_role,
                "user_location_preference": parsed.user_location_preference,
                "title": payload.get("title"),
                "company": payload.get("company"),
                "location": payload.get("location"),
                "remote": bool(payload.get("remote") or False),
                "seniority": payload.get("seniority"),
                "match_pct": payload.get("match_pct", 0),
                "matched": payload.get("matched", []),
                "missing": payload.get("missing", []),
                "salary": payload.get("salary"),
                "posted_days": _posted_days_to_int(payload.get("posted_days")),
                "description": payload.get("description"),
                "external_url": payload.get("external_url"),
                "score_json": payload.get("score"),
                "explanation_json": payload.get("explanation"),
            }
            rows.append(insert_row)
        # Insert first, then drop the older rows: a failed insert keeps the previous matches.
        new_ids = _insert_job_matches(rows)
        stale = db_client.table("job_matches").delete().eq("user_id", user_id)
        if new_ids:
            stale = stale.not_.in_("id", new_ids)
        stale.execute()

        return parsed

    except HTTPException:
        raise
    except Exception as e:
        logger.exception("research_jobs failed for user %s", user_id)
        raise HTTPException(status_code=500, detail="Job search failed. Please try again.") from e


@router.get("/", response_model=JobSearchResponse)
def list_job_matches(user_id: str = Depends(require_user_id)):
    """Return the current user's persisted job matches (latest search)."""
    try:
        resp = (
            db_client.table("job_matches")
            .select("*")
            .eq("user_id", user_id)
            .order("match_pct", desc=True)
            .execute()
        )
    except Exception as e:
        logger.exception("job_matches lookup failed for user %s", user_id)
        raise HTTPException(status_code=500, detail="Could not load saved job matches.") from e

    rows = resp.data or []
    query_role, location = _resolve_profile_context(user_id)
    if rows:
        query_role = rows[0].get("query_role") or query_role
        location = rows[0].get("user_location_preference") or location

    return JobSearchResponse(
        query_role=query_role,
        user_location_preference=location,
        total_jobs_fetched=len(rows),
        jobs=[_row_to_job_result(row) for row in rows],
    )
