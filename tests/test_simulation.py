import sqlite3
from collections.abc import Mapping
from contextlib import closing
from pathlib import Path
from random import Random
from time import monotonic, sleep
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app import create_app
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.graph_store import RevisionConflict
from backend.project_models import graph_digest
from backend.project_store import SQLiteGraphStore, StorageError
from backend.simulation import (
    SimulationEngine,
    SimulationGraphRef,
    SimulationRequest,
    SimulationSettings,
    TokenWalkSettings,
    build_simulation,
)
from backend.simulation_store import MAX_PENDING, SimulationStore, SimulationSummary
from backend.simulation_types import (
    ProcessState,
    Scalar,
    SimulationError,
    SimulationEvent,
    SimulationFrame,
    SimulationMode,
)


def path_graph(*, directed: bool = True) -> Graph:
    return Graph(
        name="Three stations",
        settings=GraphSettings(directed=directed),
        nodes=[Node(id=node) for node in "abc"],
        edges=[Edge(id=a + b, source=a, target=b) for a, b in ("ab", "bc")],
    )


def settings(mode: SimulationMode = "step", seed: int = 42) -> SimulationSettings:
    return SimulationSettings(
        process=TokenWalkSettings(source="a", tokens=2),
        mode=mode,
        seed=seed,
        transitions=12,
    )


def run(engine: SimulationEngine) -> list[SimulationFrame]:
    history = [engine.initial()]
    while (frame := engine.advance(history[-1])) is not None:
        history.append(frame)
    return history


def test_synchronous_transitions_and_event_exhaustion() -> None:
    graph = path_graph()
    steps = run(build_simulation(graph, settings()))
    assert len(steps) == 13
    assert [[v["tokens"] for v in f.states.values()] for f in steps[:4]] == [
        [2, 0, 0],
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 2],
    ]
    assert steps[2].metrics == {"moves": 2, "total_tokens": 2, "occupied_nodes": 2}
    assert steps[-1].metrics["moves"] == 0
    events = run(build_simulation(graph, settings("event")))
    assert [f.time for f in events] == [0, 1, 2, 3, 4]
    assert all(f.metrics["moves"] == 1 for f in events[1:])
    assert events[-1].states == steps[-1].states
    graph.edges.clear()
    assert len(run(build_simulation(graph, settings("event")))) == 1


@pytest.mark.parametrize("mode", ["step", "event"])
def test_repeatable_conservation_and_restart(mode: SimulationMode) -> None:
    graph = path_graph(directed=False)
    for seed in range(16):
        params = settings(mode, seed)
        engine = build_simulation(graph, params)
        history = run(engine)
        assert len(history) == 13
        for frame in history:
            values = [state["tokens"] for state in frame.states.values()]
            assert all(type(count) is int and count >= 0 for count in values)
            assert sum(v for v in values if isinstance(v, int)) == 2
        graph.nodes.reverse()
        graph.edges.reverse()
        restarted = build_simulation(graph, params)
        assert run(restarted) == history
        restored = SimulationFrame.model_validate_json(history[6].model_dump_json())
        assert restarted.advance(restored) == history[7]
    assert run(build_simulation(graph, settings(mode, 1))) != run(
        build_simulation(graph, settings(mode, 2))
    )


class Agenda:
    def initial(self, mode: SimulationMode) -> ProcessState:
        return ProcessState(
            {},
            {},
            (
                SimulationEvent(time=4, action="last"),
                SimulationEvent(time=1, action="first"),
                SimulationEvent(time=1, action="second"),
            ),
        )

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState:
        assert event
        extra = (
            (SimulationEvent(time=time, action="third"),)
            if event.action == "first"
            else ()
        )
        return ProcessState({"node": {"action": event.action}}, {}, extra)


def test_generic_engine_uses_time_then_insertion_order() -> None:
    frames = run(SimulationEngine(Agenda(), settings("event")))
    assert [f.time for f in frames] == [0, 1, 1, 1, 4]
    assert [f.states["node"]["action"] for f in frames[1:]] == [
        "first",
        "second",
        "third",
        "last",
    ]


def test_input_limits() -> None:
    with pytest.raises(ValidationError):
        SimulationRequest(settings=settings())
    with pytest.raises(ValidationError):
        SimulationRequest(
            settings=settings(),
            graph=path_graph(),
            project=SimulationGraphRef(id=uuid4(), revision=1),
        )
    with pytest.raises(ValidationError):
        SimulationSettings(process=TokenWalkSettings(source="a"), transitions=1001)
    with pytest.raises(SimulationError, match="source"):
        build_simulation(Graph(name="Empty"), settings())
    graph = Graph(
        name="Large", nodes=[Node(id="a"), *(Node(id=str(i)) for i in range(500))]
    )
    with pytest.raises(SimulationError, match="500 nodes"):
        build_simulation(graph, settings())
    graph.nodes.pop()
    with pytest.raises(SimulationError, match="budget"):
        build_simulation(
            graph,
            SimulationSettings(process=TokenWalkSettings(source="a"), transitions=400),
        )


def test_pause_cancel_revoke_claims_and_keep_partial_replay(tmp_path: Path) -> None:
    path = tmp_path / "pause.sqlite3"
    store = SimulationStore(SQLiteGraphStore(path))
    graph = path_graph()
    job = store.create(SimulationRequest(graph=graph, settings=settings()))
    claim = store.claim()
    assert claim and store.claim() is None
    history = run(build_simulation(graph, settings()))
    assert store.append(claim, [history[1]], complete=False)
    assert store.action(job.id, "pause").status == "paused"
    assert not store.append(claim, [history[2]], complete=False)
    store = SimulationStore(SQLiteGraphStore(path))
    assert store.claim() is None
    store.action(job.id, "resume")
    replacement = store.claim()
    assert replacement and replacement.frame == history[1]
    assert not store.append(claim, [history[2]], complete=False)
    assert store.action(job.id, "cancel").status == "cancelled"
    assert not store.append(replacement, [history[2]], complete=False)
    store.release(replacement)
    assert store.read(job.id).status == "cancelled"
    assert store.frames(job.id, 0, 20) == history[:2]
    with pytest.raises(RevisionConflict):
        store.action(job.id, "resume")


def test_capacity_and_checkpoint_integrity(tmp_path: Path) -> None:
    path = tmp_path / "bounded.sqlite3"
    store = SimulationStore(SQLiteGraphStore(path))
    request = SimulationRequest(graph=path_graph(), settings=settings())
    jobs = [store.create(request) for _ in range(MAX_PENDING)]
    with pytest.raises(RevisionConflict, match="queue is full"):
        store.create(request)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute(
            "UPDATE simulation_frames SET payload = '{}' WHERE run_id = ?",
            (str(jobs[0].id),),
        )
    assert store.claim() is None
    assert store.summary(jobs[0].id).status == "failed"
    with pytest.raises(StorageError, match="integrity"):
        store.frames(jobs[0].id, 0, 1)
    next_claim = store.claim()
    assert next_claim and next_claim.id == jobs[1].id
    assert store.create(request).status == "queued"


def finished(client: TestClient, url: str) -> SimulationSummary:
    deadline = monotonic() + 10
    while monotonic() < deadline:
        response = client.get(url + "/status")
        assert response.status_code == 200
        summary = SimulationSummary.model_validate_json(response.content)
        if summary.status not in ("queued", "running"):
            assert summary.status == "completed", summary.issue
            return summary
        sleep(0.02)
    pytest.fail("The simulation worker did not finish in time.")


def test_expired_worker_recovery_and_revision_replay(tmp_path: Path) -> None:
    path = tmp_path / "worker.sqlite3"
    projects = SQLiteGraphStore(path)
    graph = path_graph(directed=False)
    original = projects.create(graph)
    projects.replace(original.id, 1, Graph(name="Replacement"))
    store = SimulationStore(projects)
    request = SimulationRequest(
        project=SimulationGraphRef(id=original.id, revision=1),
        settings=settings("event"),
    )
    job = store.create(request)
    assert job.manifest.graph_sha256 == graph_digest(graph)
    history = run(build_simulation(graph, request.settings))
    claim = store.claim()
    assert claim
    for frame in history[1:6]:
        assert store.append(claim, [frame], complete=False)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("UPDATE simulation_runs SET lease_until = 0")
    url = f"/api/simulations/{job.id}"
    with TestClient(create_app(path)) as client:
        recovered = finished(client, url)
        assert recovered.completed_steps == 12
        assert not store.append(claim, [history[6]], complete=False)
        assert store.frames(job.id, 0, 20) == history
        assert client.get(url + "/frames?start=4&limit=2").json() == [
            f.model_dump(mode="json") for f in history[4:6]
        ]
        assert client.get(url + "/frames?limit=101").status_code == 422
        assert client.post(url + "/actions/cancel").status_code == 409
        repeated = client.post("/api/simulations", json=request.model_dump(mode="json"))
        assert repeated.status_code == 201
        repeat = finished(client, "/api/simulations/" + repeated.json()["id"])
        assert recovered.output_sha256 == repeat.output_sha256
        assert recovered.manifest == repeat.manifest
    with TestClient(create_app(path)) as client:
        assert client.get(url).json()["graph"] == graph.model_dump(mode="json")
        assert client.get("/api/simulations?limit=1&offset=1").json()[0]["id"] == str(
            job.id
        )
        assert client.get(f"/api/simulations/{uuid4()}").status_code == 404
        assert (
            client.post(
                "/api/simulations",
                json={"graph": {"name": "Empty"}, "settings": settings().model_dump()},
            ).status_code
            == 400
        )


def test_paused_run_awaits_api_resume_after_restart(tmp_path: Path) -> None:
    path = tmp_path / "paused.sqlite3"
    store = SimulationStore(SQLiteGraphStore(path))
    job = store.create(SimulationRequest(graph=path_graph(), settings=settings()))
    store.action(job.id, "pause")
    url = f"/api/simulations/{job.id}"
    with TestClient(create_app(path)) as client:
        assert client.get(url).json()["status"] == "paused"
        assert client.post(url + "/actions/resume").status_code == 200
        assert finished(client, url).completed_steps == 12


def test_atomic_checkpoint_and_stale_batch(tmp_path: Path) -> None:
    store = SimulationStore(SQLiteGraphStore(tmp_path / "atomic.sqlite3"))
    graph = path_graph(directed=False)
    request = SimulationRequest(graph=graph, settings=settings())
    job = store.create(request)
    claim = store.claim()
    assert claim
    history = run(build_simulation(graph, settings()))
    with pytest.raises(StorageError, match="out-of-order"):
        store.append(claim, [history[1], history[3]], complete=False)
    assert store.frames(job.id, 0, 20) == history[:1]
    assert store.summary(job.id).output_sha256 == job.output_sha256
    assert store.append(claim, history[1:6], complete=False)
    store.action(job.id, "cancel")
    assert not store.append(claim, history[6:], complete=True)
    assert store.frames(job.id, 0, 20) == history[:6]
    assert store.summary(job.id).completed_steps == 5
