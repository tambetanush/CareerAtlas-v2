"""upsert_role_milestones: new rows are inserted, existing rows upserted, separately."""
from app.roadmap_generation import service


class _Table:
    def __init__(self, log, existing):
        self.log, self.existing, self.op = log, existing, None

    def select(self, *a):
        self.op = "select"; return self

    def eq(self, *a):
        return self

    def in_(self, *a):
        return self

    def delete(self):
        self.op = "delete"; self.log.append(("delete", None)); return self

    def upsert(self, rows, **k):
        self.op = "upsert"; self.log.append(("upsert", rows)); return self

    def insert(self, rows):
        self.op = "insert"; self.log.append(("insert", rows)); return self

    def execute(self):
        class R:
            pass
        r = R()
        r.data = self.existing if self.op == "select" else (self.log[-1][1] or [])
        return r


def test_new_and_existing_milestones_saved_in_separate_requests(monkeypatch):
    log = []
    existing = [{"id": "m1", "skill": "Docker", "status": "completed", "completed_at": "t"},
                {"id": "m2", "skill": "Old skill", "status": "locked", "completed_at": None}]
    monkeypatch.setattr(service.db_client, "table", lambda name: _Table(log, existing))
    ms = [{"skill": "Docker", "title": "Docker"}, {"skill": "Kubernetes", "title": "K8s"}, {"skill": "docker", "title": "dup"}]
    saved = service.upsert_role_milestones("u", "role", "Role", "r1", ms)

    ops = {op: rows for op, rows in log}
    assert "delete" in ops  # "Old skill" is stale
    assert [r["id"] for r in ops["upsert"]] == ["m1"] and ops["upsert"][0]["status"] == "completed"
    assert all("id" not in r for r in ops["insert"]) and [r["skill"] for r in ops["insert"]] == ["Kubernetes"]
    assert len(saved) == 2  # the duplicate "docker" was skipped
