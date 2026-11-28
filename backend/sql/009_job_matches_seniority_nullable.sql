-- Seniority is inferred from the job title (app/job_hunter/agent.py:infer_seniority) and is
-- None when the title has no seniority word, so the NOT NULL from 001 made those saves fail.
-- Apply: uv run python scripts/apply_migrations.py 009_job_matches_seniority_nullable.sql  (or the Supabase SQL editor)

ALTER TABLE job_matches ALTER COLUMN seniority DROP NOT NULL;
