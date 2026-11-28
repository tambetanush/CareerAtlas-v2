# Backend (FastAPI)

## Run
```bash
uv sync
uv run uvicorn app.main:app --reload     # http://localhost:8000, docs at /docs
uv run pytest -q                         # offline unit tests
uv run python scripts/smoke_api.py path/to/resume.pdf   # every route against real services
```

## API Routes
All routes except `/health`, `/api/target-roles/`, `/api/public-jobs/` and `/api/llm/providers` need a Supabase JWT (`Authorization: Bearer ...`).
Routes that call an LLM accept optional `X-LLM-Provider`, `X-LLM-Model`, `X-LLM-Base-URL` and `X-LLM-Api-Key` headers (the user's choice from Profile → AI provider).

### Resume and profile
- `POST /api/parse-resume/` — multipart `file` (or `resume_key`); extracts with the active LLM and stores the normalised resume
- `POST /api/parse-resume/manual` — structured `ResumeExtraction` JSON body
- `GET /api/parse-resume/latest` — the latest assembled resume
- `GET /api/parse-resume/all`, `POST /api/parse-resume/select/{resume_id}` — list and switch profiles
- `GET` / `PATCH /api/parse-resume/profile` — read or set the target role (`{ "target_role_id": "..." }`)
- `POST` / `DELETE /api/parse-resume/skills`, `PATCH /api/parse-resume/experiences/{id}` — profile edits

### Agents
- `POST /api/analyze-gaps/` — `{ "target_role_title": "...", "force": false }`; `GET` returns saved gaps
- `POST /api/deep-research/` — `{ "target_role_id": "..." }`; builds the learning roadmap (2–3 LLM calls) and saves milestones; `GET /api/deep-research/latest` returns it
- `GET /api/generate-roadmap/?target_role_id=...` — saved milestones; `PATCH /api/generate-roadmap/milestones/{id}` updates status
- `POST /api/research-jobs/` — `{ "target_role_id": "..." }`; ranks live Adzuna jobs; `GET` returns saved matches

### Public and settings
- `GET /api/target-roles/` — role catalog
- `GET /api/public-jobs/` — landing-page jobs (refreshed lazily once a week)
- `GET /api/llm/providers` — available providers and default models; `POST /api/llm/test` — one-line connection test

### GitHub profile analysis
- `POST /api/github/oauth/callback` — exchanges the OAuth `code` for a token (CSRF `state` verified client-side), stores it
- `GET  /api/github/repos` — lists the user's owned + contributed (non-fork) repos
- `POST /api/github/analyze` — analyzes selected repos; writes per-repo facts + evidence-bound skills (high-confidence auto-confirmed, rest quarantined)
- `GET  /api/github/profile` — stored profile + per-repo facts + skill evidence (for the insights panel)
- `POST /api/github/skills/confirm` and `/api/github/skills/reject` — promote/discard suggested skills (body: `{ "evidence_ids": [...] }`)
- `GET  /api/github/status` — whether GitHub is connected (+ username)

## Environment
See **`backend/.env.example`** for the full, copy-pasteable list. Key vars:
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (service key: bypasses RLS, **backend only**, never in a `VITE_` variable)
- `LLM_PROVIDER` — `groq` (default), `gemini`, `anthropic` or `openai_compatible`; other configured providers are fallbacks
- `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-120b`)
- `GOOGLE_API_KEY` and/or `GOOGLE_API_KEY_1` … `_4` (rotated on failure), `GEMINI_MODEL` (default `gemini-3.5-flash`); Gemini also provides embeddings
- `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` (default `claude-haiku-5-5`)
- `OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_MODEL` — local model server; `ALLOW_PRIVATE_LLM_URLS=true` only when self-hosting
- `TAVILY_API_KEY`, `JINA_API_KEY`, `PINECONE_*`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` — GitHub OAuth App
- `SENTRY_DSN`, `LANGCHAIN_*` — optional
- `ENVIRONMENT=production` on any server: disables `/sentry-debug` and blocks private model URLs
- `CORS_ORIGINS=http://localhost:8080,...`

Local-only dev bypass (never on a server): `DEV_BYPASS_AUTH=true`, `DEV_USER_ID=<uuid from auth.users>`.

## Migrations
Files in `sql/` are applied in order. `scripts/apply_all_migrations.py` creates the base tables; apply later files by name:
`uv run python scripts/apply_migrations.py 008_public_jobs.sql` (or paste them into the Supabase SQL editor).

## Resume Storage
- Uploaded resume PDFs are stored in the **Supabase Storage** bucket named `resumes` (private). See `RESUME_BUCKET` in `app/utils/storage.py`.

## Expected Supabase Tables (current schema integration)
- `resumes`
- `contacts`
- `skills`
- `programming_languages`
- `spoken_languages`
- `keywords`
- `experiences`
- `experience_bullets`
- `experience_technologies`
- `education`
- `education_notes`
- `projects`
- `project_technologies`
- `certifications`
- `public_jobs` (landing page; see `sql/008_public_jobs.sql`)

Optional but used by downstream flows:
- `skill_gaps`
- `milestones`
- `target_roles`
- `job_matches`
- `profiles`

GitHub profile analysis (see `backend/sql/006_*` and `007_*`):
- `github_tokens` — stored OAuth access token (RLS, cascade on user delete)
- `github_profiles` — overall summary + coding behavior + inferred skill names
- `github_repositories` — per-repo summary, languages %, commit stats
- `github_skill_evidence` — quarantined inferred skills (skill, evidence, confidence, source_repo, `confirmed` bool); only `confirmed=true` rows feed the profile/gaps/jobs

`job_matches` now also stores the structured job-search payload when the schema migration is applied:
- `job_id`
- `query_role`
- `user_location_preference`
- `score_json`
- `explanation_json`
