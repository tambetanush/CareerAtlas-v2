"""
End-to-end smoke test of every backend route, with real services and a real resume.

Runs the FastAPI app in-process, signed in as DEV_USER_ID (no browser login, no server).
It WRITES to the configured Supabase project for that user: uploads the PDF, replaces
their gaps, roadmap and job matches. Use a test user, not a real one.

Usage:
    cd backend
    uv run python scripts/smoke_api.py "E:/path/to/resume.pdf" [role_id]
"""
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from app.config import settings  # noqa: E402
from app.dependencies.auth import require_user_id  # noqa: E402
from app.main import app  # noqa: E402

results: list[tuple[str, bool, float, str]] = []


def step(name, fn):
    t = time.time()
    try:
        detail = fn() or ""
        ok = True
    except Exception as e:  # report and keep going; later steps say if they depended on it
        detail, ok = f"{type(e).__name__}: {str(e)[:300]}", False
    results.append((name, ok, time.time() - t, detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {name} ({time.time() - t:.1f}s) {detail}", flush=True)
    return ok


def expect(res, code=200):
    assert res.status_code == code, f"HTTP {res.status_code}: {res.text[:300]}"
    return res.json()


def main() -> int:
    pdf = Path(sys.argv[1])
    role_id = sys.argv[2] if len(sys.argv) > 2 else "ml-engineer"
    assert pdf.is_file(), f"no such file: {pdf}"
    assert settings.dev_user_id, "set DEV_USER_ID in backend/.env to a test user"
    app.dependency_overrides[require_user_id] = lambda: settings.dev_user_id
    c = TestClient(app)
    s = {}

    step("health", lambda: expect(c.get("/health"))["status"])
    step("providers", lambda: "default=" + expect(c.get("/api/llm/providers"))["default"])
    step("llm test (server default)", lambda: "{provider}/{model} said {reply!r}".format(**expect(c.post("/api/llm/test"))))

    def roles():
        rs = expect(c.get("/api/target-roles/"))["roles"]
        s["role"] = next(r for r in rs if r["id"] == role_id)
        return f"{len(rs)} roles; using {s['role']['title']}"
    step("target roles", roles)
    step("public jobs (landing)", lambda: f"{len(expect(c.get('/api/public-jobs/'))['jobs'])} jobs")

    def upload():
        with pdf.open("rb") as f:
            out = expect(c.post("/api/parse-resume/", files={"file": (pdf.name, f, "application/pdf")}))
        s["resume_id"] = out["resume_id"]
        return f"resume_id={out['resume_id']}"
    step("upload + parse resume", upload)

    def latest():
        r = expect(c.get("/api/parse-resume/latest"))["resume"]
        assert r["resume_id"] == s.get("resume_id"), "latest resume is not the one just uploaded"
        s["resume"] = r
        return (f"{r.get('full_name')!r}: {len(r.get('skills') or [])} skills, {len(r.get('experience') or [])} jobs, "
                f"{len(r.get('projects') or [])} projects, {len(r.get('education') or [])} education")
    step("latest resume", latest)

    def set_role():
        expect(c.patch("/api/parse-resume/profile", json={"target_role_id": role_id}))
        got = expect(c.get("/api/parse-resume/profile"))["target_role_id"]
        assert got == role_id, f"saved role {got!r}"
        return f"saved {role_id}"
    step("save + read target role", set_role)

    def gaps():
        out = expect(c.post("/api/analyze-gaps/", json={"target_role_title": s["role"]["title"], "force": True}))
        g = out.get("gaps") or []
        assert g, "no gaps returned"
        known = {k.lower() for k in (s.get("resume", {}).get("skills") or [])}
        overlap = [x["skill"] for x in g if x["skill"].lower() in known]
        assert not overlap, f"suggested skills the resume already lists: {overlap}"
        return f"{len(g)} gaps: " + ", ".join(f"{x['skill']} ({x['relevance']}%)" for x in g)
    step("gap analysis", gaps)
    step("saved gaps", lambda: f"{len(expect(c.get('/api/analyze-gaps/'))['gaps'])} gaps")

    def research():
        out = expect(c.post("/api/deep-research/", json={"target_role_id": role_id}))
        ms = out["pathway"]["milestones"]
        v = out.get("verdict") or {}
        empty = [m["skill"] for m in ms if not m["resources"]]
        return (f"{len(ms)} milestones {[m['skill'] for m in ms]}; {len(out['sources'])} sources; "
                f"verdict {v.get('overall_score')} {v.get('pass_fail')}; no resources: {empty or 'none'}")
    step("deep research roadmap", research)
    step("latest pathway", lambda: f"target={expect(c.get('/api/deep-research/latest', params={'target_role_id': role_id})).get('target_role')}")
    step("roadmap milestones", lambda: f"{len(expect(c.get('/api/generate-roadmap/', params={'target_role_id': role_id}))['milestones'])} milestones")

    def jobs():
        out = expect(c.post("/api/research-jobs/", json={"target_role_id": role_id}))
        js = out["jobs"]
        lines = [f"{round(j['score']['final'])}% ovl={j['score']['skill_overlap']} {j.get('seniority')} {j['title'][:40]!r}" for j in js]
        return f"{out['total_jobs_fetched']} fetched, {len(js)} shown: " + " | ".join(lines)
    step("job research", jobs)
    step("saved job matches", lambda: f"{len(expect(c.get('/api/research-jobs/'))['jobs'])} jobs")
    step("github status", lambda: str(expect(c.get("/api/github/status"))))

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed in {sum(r[2] for r in results):.0f}s")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
