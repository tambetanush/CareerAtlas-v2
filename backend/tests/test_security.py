"""Security regressions from the audit: auth, ownership checks, server-key use."""
import asyncio
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from app.dependencies import auth
from app.resume_extraction import router as resume_router
from app.utils import llm_factory


def test_no_token_is_401_when_dev_bypass_off(monkeypatch):
    monkeypatch.setattr(auth.settings, "dev_bypass_auth", False)
    with pytest.raises(HTTPException) as e:
        auth.get_current_user_id(None)
    assert e.value.status_code == 401


def test_update_experience_rejects_another_users_row(monkeypatch):
    db = MagicMock()
    db.table.return_value.select.return_value.eq.return_value.limit.return_value.execute.return_value.data = [
        {"id": "exp1", "resume_id": "someone-elses"}
    ]
    monkeypatch.setattr(resume_router, "db_client", db)
    monkeypatch.setattr(resume_router, "user_resume_ids", lambda uid: ["mine"])
    body = resume_router.ExperienceUpdate(title="Hacked")
    with pytest.raises(HTTPException) as e:
        asyncio.run(resume_router.update_experience("exp1", body, user_id="me"))
    assert e.value.status_code == 404
    db.table.return_value.update.assert_not_called()


@pytest.fixture
def server_openai(monkeypatch):
    s = llm_factory.settings
    monkeypatch.setattr(s, "openai_compatible_base_url", "https://server.example/v1")
    monkeypatch.setattr(s, "openai_compatible_api_key", "server-secret")
    return s


def test_user_base_url_never_gets_server_key(server_openai):
    m = llm_factory._build({"provider": "openai_compatible", "base_url": "http://evil.example/v1", "model": "x"}, 0.2)
    assert m.openai_api_key.get_secret_value() == "not-needed"


def test_user_cannot_pick_model_on_server_endpoint(server_openai):
    m = llm_factory._build({"provider": "openai_compatible", "model": "pricey-model"}, 0.2)
    assert m.model_name != "pricey-model"
    assert m.openai_api_key.get_secret_value() == "server-secret"


def test_job_insert_falls_back_to_legacy_columns(monkeypatch):
    from app.job_hunter import router as jobs_router
    db = MagicMock()
    insert = db.table.return_value.insert
    insert.return_value.execute.side_effect = [Exception("no column job_id"), MagicMock(data=[{"id": "a"}])]
    monkeypatch.setattr(jobs_router, "db_client", db)
    assert jobs_router._insert_job_matches([{"user_id": "u", "job_id": "j", "title": "T"}]) == ["a"]
    assert insert.call_args_list[1].args[0] == [{"user_id": "u", "title": "T"}]


def test_user_skills_dedupes_across_sources(monkeypatch):
    from app.utils import resumes
    db = MagicMock()
    q = db.table.return_value.select.return_value.eq.return_value
    q.execute.side_effect = [MagicMock(data=[{"skill": "Python"}, {"skill": ""}]), MagicMock(data=[{"language": "Python"}, {"language": "Go"}])]
    q.eq.return_value.execute.return_value = MagicMock(data=[{"skill": "Docker"}])
    monkeypatch.setattr(resumes, "db_client", db)
    assert resumes.user_skills("u", "r") == ["Python", "Go", "Docker"]
