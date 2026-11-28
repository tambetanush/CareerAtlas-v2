"""The whole app must import: catches syntax errors in routers that unit tests don't touch."""


def test_app_imports_and_registers_routes():
    from app.main import app

    paths = {r.path for r in app.routes}
    assert {"/api/deep-research/", "/api/research-jobs/", "/api/parse-resume/", "/api/public-jobs/", "/api/llm/test"} <= paths
