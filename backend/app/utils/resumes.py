"""Shared resume-lookup helpers.

Several routers need "the user's resumes, newest first" or just "the latest
one". These lookups are always strictly scoped to `user_id` — never a global
fallback, which would hand one user another user's resume.
"""
from app.dependencies.database import db_client


def user_resume_ids(user_id: str) -> list[str]:
    """All of the user's resume ids, newest first. Strictly scoped to user_id."""
    try:
        resp = (
            db_client.table("resumes")
            .select("id")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .execute()
        )
        return [r["id"] for r in (resp.data or []) if r.get("id")]
    except Exception:
        return []


def latest_resume_id(user_id: str) -> str | None:
    """The user's most recent resume id, or None if they have none."""
    ids = user_resume_ids(user_id)
    return ids[0] if ids else None


def user_skills(user_id: str, resume_id: str) -> list[str]:
    """Every skill that counts for gaps and job matching, deduped.

    Resume skills + programming languages + CONFIRMED GitHub skills only (CATRK-14):
    quarantined GitHub guesses never count.
    """
    skills = db_client.table("skills").select("skill").eq("resume_id", resume_id).execute().data or []
    langs = db_client.table("programming_languages").select("language").eq("resume_id", resume_id).execute().data or []
    github = (
        db_client.table("github_skill_evidence").select("skill")
        .eq("user_id", user_id).eq("confirmed", True).execute().data or []
    )
    names = [r.get("skill") for r in skills] + [r.get("language") for r in langs] + [r.get("skill") for r in github]
    return list(dict.fromkeys(n for n in names if n))
