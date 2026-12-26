import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from uuid import uuid4

import pytest

from backend.app import create_app
from backend.graph import Graph, Node
from backend.graph_store import RevisionConflict
from backend.project_store import (
    APPLICATION_ID,
    MIGRATIONS,
    SQLiteGraphStore,
    StorageError,
)
from tests.loopback import TestClient


def test_service_keeps_wal_between_commits_and_closes_on_exit(tmp_path: Path) -> None:
    path = tmp_path / "session.db"
    wal = path.with_name(path.name + "-wal")
    with TestClient(create_app(path)) as client:
        for i in range(3):
            created = client.post("/api/graphs", json={"name": f"Graph {i}"})
            assert created.status_code == 201
            assert wal.is_file()
        # A long-lived read transaction would prevent a full checkpoint.
        with closing(sqlite3.connect(path, timeout=1)) as db:
            assert db.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()[0] == 0
    assert not wal.exists()
    assert len(SQLiteGraphStore(path).list_current()) == 3


@pytest.mark.parametrize("version", [1, 2, 3, 4])
def test_migrate_project_database(tmp_path: Path, version: int) -> None:
    path = tmp_path / f"v{version}.sqlite3"
    graph_id = uuid4()
    snapshot = Graph(name="Pre-migration", nodes=[Node(id="first")])
    created = "2026-01-02T03:04:05+00:00"
    with closing(sqlite3.connect(path)) as db, db:
        for statement in MIGRATIONS[0]:
            db.execute(statement)
        db.execute(f"PRAGMA user_version = {version}")
        db.execute(
            """INSERT INTO projects
            (id, name, current_revision, created_at, updated_at)
            VALUES (?, ?, 1, ?, ?)""",
            (str(graph_id), snapshot.name, created, created),
        )
        db.execute(
            "INSERT INTO revisions VALUES (?, 1, ?)",
            (str(graph_id), snapshot.model_dump_json()),
        )

        if version >= 2:
            db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
            for migration in MIGRATIONS[1:version]:
                for statement in migration:
                    db.execute(statement)
            db.execute("UPDATE projects SET description = 'Keep metadata'")

    store = SQLiteGraphStore(path)
    expected = "Keep metadata" if version >= 2 else ""
    assert store.details(graph_id).description == expected
    assert store.details(graph_id).created_at == created
    assert store.details(graph_id).last_opened_at is None
    assert store.read(graph_id).graph == snapshot
    assert store.details(graph_id).last_opened_at is not None
    with closing(sqlite3.connect(path)) as db:
        assert db.execute("PRAGMA user_version").fetchone() == (5,)
        assert db.execute("PRAGMA application_id").fetchone() == (APPLICATION_ID,)
    assert SQLiteGraphStore(path).read(graph_id, revision=1).graph == snapshot


def test_database_corruption_stops_startup_and_preserves_input(tmp_path: Path) -> None:
    path = tmp_path / "corrupt.sqlite3"
    corrupted = b"SQLite format 3\x00" + b"\x3c" * 1024
    path.write_bytes(corrupted)
    with pytest.raises(StorageError, match="Project storage error"):
        with TestClient(create_app(path)):
            pytest.fail("Corrupt project storage must fail startup.")
    assert path.read_bytes() == corrupted


def test_concurrent_replacement_checks_revision(tmp_path: Path) -> None:
    path = tmp_path / "shared.sqlite3"
    store = SQLiteGraphStore(path)
    graph_id = store.create(Graph(name="Original")).id

    def try_write(name: str) -> str:
        try:
            changed = SQLiteGraphStore(path).replace(graph_id, 1, Graph(name=name))
            return changed.graph.name
        except RevisionConflict:
            return "stale"

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(try_write, ["First", "Second"]))
    assert results.count("stale") == 1
    assert store.read(graph_id, revision=1).graph.name == "Original"
    head = store.read(graph_id)
    assert head.revision == 2
    assert head.graph.name == next(name for name in results if name != "stale")


def test_restart_portable_project_bundle_and_backup_restore(tmp_path: Path) -> None:
    db = tmp_path / "original.sqlite3"
    draft = f"/api/projects/workspace/drafts/{uuid4()}"
    initial = {"name": "Original", "nodes": [{"id": "first", "label": "Älva"}]}
    with TestClient(create_app(db)) as api:
        created = api.post("/api/graphs", json=initial)
        assert created.status_code == 201
        graph_id = created.json()["id"]
        graph = f"/api/graphs/{graph_id}"
        project = f"/api/projects/{graph_id}"
        assert (
            api.put(
                graph,
                json={
                    "expected_revision": 1,
                    "graph": {**initial, "name": "Saved revision"},
                },
            ).status_code
            == 200
        )
        assert (
            api.put(project, json={"description": "Study results"}).status_code == 200
        )
        view = {"name": "Focused", "state": {"display": "table", "query": "Älva"}}
        assert api.put(f"{project}/views", json=view).status_code == 200
        marked = {"revision": 1, "nodes": ["first"], "edges": [], "note": "Älva"}
        invalid_states: list[dict[str, object]] = [
            {"revision": 3},
            {"nodes": []},
            {"nodes": ["first", "first"]},
            {"note": "é" * 2001},
            {"edges": ["a"] * 501},
        ]
        for invalid in invalid_states:
            response = api.put(
                f"{project}/views",
                json={"name": "Invalid", "state": {"bookmark": {**marked, **invalid}}},
            )
            assert response.status_code == (409 if "revision" in invalid else 422)
        assert (
            api.put(
                f"{project}/views",
                json={
                    "name": "Study",
                    "state": {"bookmark": marked, "pins": ["first"]},
                },
            ).status_code
            == 200
        )
        assert api.get(draft).json() == {"version": 0, "data": None}
        written = api.put(
            draft,
            json={
                "expected_version": 0,
                "data": {
                    "project_id": graph_id,
                    "base_revision": 2,
                    "graph": {**initial, "name": "In-progress revision"},
                },
            },
        )
        assert written.status_code == 200

    with TestClient(create_app(db)) as api:
        assert api.get(draft).json() == written.json()
        assert api.get(graph).json()["graph"]["name"] == "Saved revision"
        assert api.get(project).json()["description"] == "Study results"
        assert api.get(f"{project}/views").json()[0]["state"]["query"] == "Älva"
        bundle = api.get(f"{project}/bundle")
        assert bundle.status_code == 200
        views = {v["name"]: v["state"] for v in bundle.json()["views"]}
        assert views["Study"]["bookmark"] == marked
        assert views["Study"]["pins"] == ["first"]
        assert views["Focused"]["bookmark"] is None
        invalid_bundle = bundle.json()
        next(v for v in invalid_bundle["views"] if v["name"] == "Study")["state"][
            "bookmark"
        ]["revision"] = 3
        assert api.post("/api/projects/import", json=invalid_bundle).status_code == 422
        imported = api.post(
            "/api/projects/import",
            content=bundle.content,
            headers={
                "Content-Type": "application/json",
            },
        )
        assert imported.status_code == 201
        copy_id = imported.json()["id"]
        assert copy_id != graph_id
        assert api.get(f"/api/projects/{copy_id}/bundle").json() == bundle.json()
        assert api.get("/api/projects").json()[0]["id"] == copy_id
        assert api.get(graph).status_code == 200
        assert api.get("/api/projects").json()[0]["id"] == graph_id

        tampered = bundle.json()
        tampered["revisions"][0]["graph"]["name"] = "Changed after export"
        invalid = api.post("/api/projects/import", json=tampered)
        assert invalid.status_code == 422
        assert "integrity check" in invalid.json()["detail"][0]["msg"]
        assert len(api.get("/api/projects").json()) == 2

        backup = api.get("/api/projects/backup")
        assert backup.status_code == 200
        assert backup.headers["content-type"] == "application/vnd.sqlite3"
        assert backup.content.startswith(b"SQLite format 3\x00")
        assert api.put(draft, json={"expected_version": 1, "data": None}).json() == {
            "version": 2,
            "data": None,
        }
        assert (
            api.put(draft, json={"expected_version": 1, "data": None}).status_code
            == 409
        )

    restored_path = tmp_path / "restored.sqlite3"
    restored_path.write_bytes(backup.content)
    with TestClient(create_app(restored_path)) as api:
        assert api.get(draft).json() == written.json()
        assert api.get(f"{project}/bundle").json() == bundle.json()
        assert api.get(f"/api/projects/{copy_id}/bundle").json() == bundle.json()
