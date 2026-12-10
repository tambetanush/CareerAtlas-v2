# CareerAtlas v2

CareerAtlas is an AI career planner for students and early-career engineers. Upload a resume, pick a target role, and it finds your real skill gaps, builds a week-by-week learning roadmap from live, verified sources, and ranks current job postings by how well you fit them.

Pipeline: **resume extraction → gap analysis → learning roadmap → job matches**, with optional GitHub analysis.

- 🌐 **Live app:** [careeratlas.tambetanush.workers.dev](https://careeratlas.tambetanush.workers.dev)
- 📄 **Agent review and roadmap of fixes:** [`Documentation/agent-review.md`](Documentation/agent-review.md)

## What's new in v2

| Area | v1 | v2 |
|---|---|---|
| AI models | Gemini + Groq, hard-wired | One provider layer: **Claude**, Gemini, Groq, or a **local model** (Ollama, LM Studio); automatic fallback; users can switch in the app |
| Learning roadmap | LangGraph loop, 4–9 LLM calls, could invent links | Single pass, **2 LLM calls**, every gap researched in parallel, links cited by number so none can be invented, a second model judges quality |
| Job matching | Single-word skill matching (often 0% overlap), invented fallback listings | Phrase-level matching, structured explanations, seniority from the title, real salary and posting age, location search that widens until it finds jobs |
| Gap analysis | The LLM decided what you already know | Known skills are filtered out in code; gaps must come from the role's requirements |
| Landing page | Invented testimonials and stats | Real Adzuna jobs, cached and refreshed weekly |
| Reliability | Blocking routes, missing columns, broken milestone saves | Heavy routes run off the event loop; schema mismatches fixed; end-to-end smoke test |

## Features

- **Resume extraction:** PDF (with OCR fallback) or a manual form → structured profile in Supabase. Multiple profiles per user, switchable.
- **Gap analysis for any role:** hybrid retrieval (Gemini embeddings + Pinecone, BM25, Jina rerank) over a skill taxonomy. 8 curated roles; any other role gets a generated taxonomy, labelled experimental.
- **Deep researcher roadmap:** prerequisite-ordered milestones, 2–4 live resources each, a checklist and a mini-project, plus a 7-criterion quality verdict.
- **Job matching:** live Adzuna postings scored on semantic fit (Jina embeddings), skill overlap, experience and education, with a short explanation per job.
- **GitHub analysis:** OAuth, then evidence-bound skills from your own repositories. Only skills you confirm feed your profile.
- **Pick your AI provider:** Profile → AI provider. Bring your own key; it stays in your browser and is never stored on the server.
- **Live jobs on the landing page,** themes (Default, Sunset, Ocean), and honest empty states instead of placeholder data.

## Screenshots

| | |
|---|---|
| ![Landing page](docs/screenshots/01-landing.png) Landing page | ![How it works](docs/screenshots/02-how-it-works.png) How it works |
| ![Dashboard](docs/screenshots/03-dashboard.png) Dashboard | ![Profile](docs/screenshots/04-profile.png) Profile |
| ![Skill gaps](docs/screenshots/05-skill-gaps.png) Skill gaps | ![Roadmap](docs/screenshots/06-roadmap.png) Roadmap |
| ![Roadmap milestones](docs/screenshots/07-roadmap-milestones.png) Roadmap milestones | ![Job matches](docs/screenshots/08-job-matches.png) Job matches |
| ![GitHub repo selection](docs/screenshots/09-github.png) GitHub repo selection | ![GitHub insights](docs/screenshots/10-github-insights.png) GitHub insights |

## How the agents work

| Agent | What it does | LLM calls |
|---|---|---|
| Resume extraction | PDF → markdown → one structured extraction (one repair call only if the JSON is invalid) | 1–2 |
| Gap analysis | Retrieve the role's requirements → drop known skills → rank gaps | 1 |
| Deep researcher | Order gaps by prerequisites (code) → search all gaps in parallel (Tavily) → drop dead links (code) → write the roadmap → check coverage, ordering, grounding, recency (code) → judge quality on a second model | 2 (3 with a fix) |
| Job hunter | Adzuna search → score → explain all shown jobs in one call | 1 |
| GitHub analysis | Fetch files in parallel → analyse each repo (max 3 at once) → profile summary | repos + 1 |

All calls go through [`backend/app/utils/llm_factory.py`](backend/app/utils/llm_factory.py), which picks the active provider and attaches fallbacks to the others. Provider SDKs retry only rate limits, server errors and connection failures.

## Tech stack

- **Frontend:** React 19, TanStack Start/Router/Query, Vite, Tailwind CSS, Motion; deployed as a Cloudflare Worker.
- **Backend:** FastAPI, Python 3.12, LangChain, uv, pytest; deployed on AWS Lightsail.
- **Data:** Supabase (Postgres, Auth with Google sign-in, Storage for resume PDFs).
- **AI and search:** Claude (`claude-haiku-5-5`), Groq (`openai/gpt-oss-120b`), Gemini (`gemini-3.5-flash`, plus embeddings), Pinecone, Jina, Tavily, Adzuna.

## Run it locally

### 1. Backend

```bash
cd backend
cp .env.example .env          # fill in your keys (see Configuration)
uv sync
uv run python scripts/apply_all_migrations.py              # base tables (fresh project)
uv run python scripts/apply_migrations.py 006_github_analysis.sql 007_github_hardening.sql 008_public_jobs.sql
uv run python scripts/ingest_taxonomy.py --wipe            # skill taxonomy for gap analysis
uv run uvicorn app.main:app --reload                       # http://localhost:8000
```

You can also paste the files in `backend/sql/` into the Supabase SQL editor, in order.

### 2. Frontend

```bash
cd frontend
cp .env.example .env          # VITE_ variables
npm install                   # or bun install
npm run dev                   # http://localhost:8080
```

### 3. Signing in locally

Google sign-in returns to `http://localhost:8080/onboarding`. Supabase only allows that if you add `http://localhost:8080/**` under **Authentication → URL Configuration → Redirect URLs**; otherwise it sends you to the deployed site.

To skip Google entirely, set `DEV_BYPASS_AUTH=true` and `DEV_USER_ID=<a test user's id>` in `backend/.env`, and `VITE_DISABLE_AUTH=true` and `VITE_DEV_USER_ID=<same id>` in `frontend/.env`. Never enable these on a deployed server.

## Configuration

`backend/.env.example` is the full list. The important ones:

| Variable | Purpose |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Database access for the backend (service key: **backend only**) |
| `LLM_PROVIDER` | Default provider: `groq`, `gemini`, `anthropic` or `openai_compatible` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq; default `openai/gpt-oss-120b` |
| `GOOGLE_API_KEY`, `GOOGLE_API_KEY_1..4`, `GEMINI_MODEL` | Gemini chat and embeddings; extra keys rotate on failure |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` | Claude; default `claude-haiku-5-5` |
| `OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_MODEL` | Local or self-hosted model server |
| `TAVILY_API_KEY`, `JINA_API_KEY`, `PINECONE_*`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Search, rerank, vectors, jobs |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth |
| `ENVIRONMENT` | Set to `production` on a server: it disables debug routes and blocks private model URLs |
| `ALLOW_PRIVATE_LLM_URLS` | `true` only when self-hosting with a local model |

Frontend (`frontend/.env`): `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (the public **anon/publishable** key, never the service key), `VITE_GITHUB_CLIENT_ID`.

## Testing

```bash
cd backend
uv run pytest -q                                            # unit tests, all offline
uv run python scripts/smoke_api.py path/to/resume.pdf       # every route, real services, as DEV_USER_ID
uv run python scripts/smoke_deep_researcher.py              # the roadmap pipeline on sample gaps
```

`smoke_api.py` writes to your Supabase project for `DEV_USER_ID` (uploads the PDF, replaces that user's gaps, roadmap and jobs), so point it at a test user.

## Run with a local model

Self-host the backend and point it at a local OpenAI-compatible server, for example [Ollama](https://ollama.com):

```bash
ollama pull llama3.1
```

```
LLM_PROVIDER=openai_compatible
OPENAI_COMPATIBLE_BASE_URL=http://localhost:11434/v1
OPENAI_COMPATIBLE_MODEL=llama3.1
ALLOW_PRIVATE_LLM_URLS=true
```

Or choose **Profile → AI provider → Local / OpenAI-compatible** in the app. The hosted site can't reach a model on your computer and blocks private addresses on purpose, so local models only work when you run CareerAtlas yourself. Instruction-tuned models of 8B parameters or more handle the structured outputs best.

## Built with Claude

- **Claude API:** a first-class provider for every agent. Set `ANTHROPIC_API_KEY` and `LLM_PROVIDER=anthropic`; structured outputs use Claude's JSON-schema mode.
- **Claude Code:** used to review and rebuild v2: the provider layer, the single-pass deep researcher, the job-matching and gap-analysis fixes, the weekly jobs cache, the end-to-end smoke test, and the agent review in [`Documentation/agent-review.md`](Documentation/agent-review.md).

## Walkthrough

Screenshots are from v1 and will be refreshed.

| | |
|---|---|
| ![Landing Page](static/1%20landing%20page.png) | ![Dashboard](static/2%20dashboard.png) |
| ![Resume Skills](static/3%20resume%20skills.png) | ![Resume Skills & Experience](static/4%20resume%20skills%20experience.png) |
| ![Resume Projects](static/5%20resume%20projects.png) | ![Roadmap](static/6roadmap.png) |
| ![Gap Analysis](static/7%20gaps.png) | ![Job Finder](static/8%20jobs.png) |
| ![GitHub Overview](static/9%20github%20overview.png) | ![GitHub Repo Analysis](static/10%20github%20repo%20analysis.png) |

## Evaluation (v1 notebooks)

LLM-as-judge evaluations from the original notebooks in `Notebooks/`:

- **Gap analysis:** retrieval-augmented gaps (Pinecone + Jina rerank) against a plain LLM prompt. ![Gap Analysis Evaluation](static/eval_Gap_Analysis_Evaluation_0.png)
- **Resume extraction:** field-level precision and recall. ![Resume Extraction Evaluation](static/eval_resume_extraction_eval_0.png)
- **Deep researcher (v1 loop):** ![Deep Researcher Evaluation](static/eval_deep_researcher_evaluation_notebook_0.png)
- **Job hunter:** location and role relevance on Adzuna results. ![Job Hunter Evaluation](static/eval_job_hunter_evaluation_0.png)

## Contributors

- **Tanush Tambe:** resume extractor, job finder, evaluation notebooks, v2
- **Dripto Bhattacharyya:** deep researcher (v1), GitHub analyzer, deployment
- **Sidhaarth Shree:** gap analysis agent, evaluation
- **G Hamsini:** contributor
- **Shivanshu Gupta:** contributor

## License

[MIT](LICENSE)
