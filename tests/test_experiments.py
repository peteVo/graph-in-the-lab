from pathlib import Path
from time import monotonic, sleep
from typing import Any

import pytest
from pydantic import ValidationError

from backend.app import create_app
from backend.experiment_store import (
    ExperimentRecord,
    ExperimentRequest,
    ExperimentStore,
)
from backend.experiments import ExperimentDesign, trials
from backend.graph_store import RevisionConflict
from backend.project_store import SQLiteGraphStore, StorageError
from backend.simulation import build_simulation
from backend.simulation_store import SimulationStore
from tests.loopback import TestClient

BASE = "/api/experiments"


def design(**changes: Any) -> ExperimentDesign:
    return ExperimentDesign.model_validate(
        {
            "name": "Connectivity",
            "nodes": 10,
            "master_seed": 9,
            "repetitions": 2,
            "pairing": "independent",
            "families": ["er", "ws", "ba"],
            "sweep": {
                "model": "robustness",
                "strategies": ["random", "adaptive_degree"],
                "counts": [3],
            },
            **changes,
        }
    )


def request(store: ExperimentStore, **changes: Any) -> ExperimentRequest:
    preview, _ = store.prepare(design(**changes))
    return ExperimentRequest(
        design=preview.plan.design, expected_sha256=preview.plan_sha256
    )


def finished(client: TestClient, run_id: str) -> ExperimentRecord:
    deadline = monotonic() + 15
    while monotonic() < deadline:
        record = ExperimentRecord.model_validate_json(
            client.get(f"{BASE}/{run_id}").content
        )
        if all(r.status == "completed" for r in record.results):
            return record
        assert not any(r.status == "failed" for r in record.results)
        sleep(0.05)
    pytest.fail("The experiment did not complete.")


def test_three_families_independent_and_exact_rerun(tmp_path: Path) -> None:
    path = tmp_path / "jobs.db"
    with TestClient(create_app(path)) as client:
        spec = design().model_dump()
        preview = client.post(f"{BASE}/preview", json=spec).json()
        assert preview["plan"]["transitions"] == 36
        assert preview["plan"]["node_snapshots"] == 480
        assert client.get(BASE).json() == []
        body = {"design": spec, "expected_sha256": preview["plan_sha256"]}
        assert (
            client.post(BASE, json={**body, "expected_sha256": "0" * 64}).status_code
            == 409
        )
        assert client.get(BASE).json() == []
        saved = client.post(BASE, json={**body, "start_paused": True})
        assert saved.status_code == 201
        key = saved.json()["id"]
    with TestClient(create_app(path)) as client:
        assert client.get(BASE).json()[0]["paused"] == 12
        assert client.post(f"{BASE}/{key}/actions/resume").status_code == 200
        record = finished(client, key)
        assert record.plan_sha256 == record.plan.digest() == preview["plan_sha256"]
        assert {r.cell.family for r in record.plan.runs} == {"er", "ws", "ba"}
        assert len({r.graph_seed for r in record.plan.runs}) == 12
        assert len({r.process_seed for r in record.plan.runs}) == 12
        for result in record.results:
            assert result.endpoint is not None and 0.1 <= result.endpoint <= 0.7
        again = finished(client, client.post(BASE, json=body).json()["id"])
        assert again.plan == record.plan
        assert again.id != record.id
        assert [r.output_sha256 for r in again.results] == [
            r.output_sha256 for r in record.results
        ]
        assert client.get(BASE, params={"limit": 1, "offset": 1}).json()[0]["id"] == key


def test_paired_streams_and_sampled_cells() -> None:
    spec = design(pairing="paired", sample_size=5)
    draws = list(trials(spec))
    assert draws == list(trials(spec))
    assert len({r.cell.model_dump_json() for r in draws}) == 5
    assert len(draws) == 10
    for a in draws:
        for b in draws:
            match = a.cell.family == b.cell.family and a.repetition == b.repetition
            assert (a.graph_seed == b.graph_seed) == match
            assert (a.process_seed == b.process_seed) == match
    assert draws != list(
        trials(design(pairing="paired", sample_size=5, master_seed=10))
    )


def test_sir_initial_node_and_endpoints(tmp_path: Path) -> None:
    spec = design(
        pairing="paired",
        families=["ba"],
        sweep={
            "model": "sir",
            "strategies": ["random", "degree"],
            "counts": [0, 9],
            "probabilities": [0.0, 1.0],
        },
    )
    with TestClient(create_app(tmp_path / "sir.db")) as client:
        preview = client.post(f"{BASE}/preview", json=spec.model_dump()).json()
        response = client.post(
            BASE,
            json={
                "design": spec.model_dump(),
                "expected_sha256": preview["plan_sha256"],
            },
        )
        record = finished(client, response.json()["id"])
        initials: dict[int, set[str]] = {}
        for job, result in zip(record.plan.runs, record.results, strict=True):
            process = job.manifest.settings.process
            assert process.model == "sir"
            initials.setdefault(job.repetition, set()).add(process.infectious[0])
            assert result.endpoint == (
                1 if job.cell.probability and not job.cell.count else 0.1
            )
        assert len(initials) == 2 and all(len(s) == 1 for s in initials.values())


def test_pause_revokes_claim_resume_and_cancel(tmp_path: Path) -> None:
    path = tmp_path / "jobs.db"
    queue = SimulationStore(SQLiteGraphStore(path))
    store = ExperimentStore(queue)
    record = store.create(request(store))
    claim = queue.claim()
    assert claim is not None and queue.claim() is None
    engine = build_simulation(claim.graph, claim.manifest.settings)
    frame = engine.advance(claim.frame)
    assert frame and queue.append(claim, [frame], complete=False)
    store.action(record.id, "pause")
    assert not queue.append(claim, [frame], complete=False)
    reopened = ExperimentStore(SimulationStore(SQLiteGraphStore(path)))
    assert reopened.simulations.claim() is None
    reopened.action(record.id, "resume")
    next_claim = reopened.simulations.claim()
    assert next_claim and next_claim.frame == frame
    assert next_claim.token != claim.token
    result = reopened.action(record.id, "cancel")
    assert all(r.status == "cancelled" and r.endpoint is None for r in result.results)
    assert reopened.action(record.id, "resume") == result
    backup = queue.projects.backup(tmp_path)
    assert (
        ExperimentStore(SimulationStore(SQLiteGraphStore(backup))).read(record.id)
        == result
    )


def test_interrupted_batch_recovers_from_backup_and_matches_clean_run(
    tmp_path: Path,
) -> None:
    queue = SimulationStore(SQLiteGraphStore(tmp_path / "source.db"))
    store = ExperimentStore(queue)
    spec = request(store)
    record = store.create(spec)
    abandoned = queue.claim()
    assert abandoned
    process = build_simulation(abandoned.graph, abandoned.manifest.settings)
    first = process.advance(abandoned.frame)
    assert first and queue.append(abandoned, [first], complete=False)
    # Model a lost worker after a committed checkpoint with other runs queued.
    # Only the restored copy sees the expired lease. The source remains untouched.
    restored = queue.projects.backup(tmp_path)
    copy = SQLiteGraphStore(restored)
    with copy._transaction(write=True) as db:
        db.execute("UPDATE simulation_runs SET lease_until = 0 WHERE status='running'")
    with TestClient(create_app(restored)) as client:
        resumed = finished(client, str(record.id))
        clean = finished(
            client, client.post(BASE, json=spec.model_dump(mode="json")).json()["id"]
        )
        assert resumed.plan_sha256 == clean.plan_sha256 == record.plan_sha256
        assert len(resumed.results) == 12
        for actual, expected in zip(resumed.results, clean.results, strict=True):
            assert actual.completed_steps == expected.completed_steps == 3
            assert (
                actual.output_sha256 and actual.output_sha256 == expected.output_sha256
            )
            assert actual.endpoint is not None and actual.endpoint == expected.endpoint
    assert [r.completed_steps for r in store.read(record.id).results].count(1) == 1


def test_full_queue_rolls_back_create_and_resume(tmp_path: Path) -> None:
    store = ExperimentStore(SimulationStore(SQLiteGraphStore(tmp_path / "jobs.db")))
    store.create(request(store, repetitions=5))
    batch = request(store)
    with pytest.raises(RevisionConflict):
        store.create(batch)
    assert len(store.list_recent(10, 0)) == 1
    assert len(store.simulations.list_runs(100, 0)) == 30
    paused = store.create(batch.model_copy(update={"start_paused": True}))
    with pytest.raises(RevisionConflict):
        store.action(paused.id, "resume")
    assert store.read(paused.id) == paused


def test_reject_modified_plan(tmp_path: Path) -> None:
    store = ExperimentStore(SimulationStore(SQLiteGraphStore(tmp_path / "jobs.db")))
    record = store.create(request(store))
    with store.simulations.projects._transaction(write=True) as db:
        db.execute("UPDATE experiments SET plan_json='{}'")
    with pytest.raises(StorageError, match="integrity"):
        store.read(record.id)


@pytest.mark.parametrize(
    "changes",
    [
        {"sample_size": 7},
        {"families": ["ba", "ba"]},
        {"repetitions": 6},
        {
            "nodes": 8,
            "sweep": {"model": "robustness", "counts": [9], "strategies": ["degree"]},
        },
        {
            "nodes": 100,
            "sweep": {
                "model": "sir",
                "counts": [2],
                "strategies": ["degree"],
                "probabilities": [0.25],
            },
        },
        {
            "nodes": 50,
            "sweep": {
                "model": "sir",
                "counts": [2, 5],
                "strategies": ["degree"],
                "probabilities": [0.25, 0.5],
            },
        },
        {
            "sweep": {
                "model": "sir",
                "counts": [2],
                "strategies": ["degree"],
                "probabilities": [0.25, 0.25],
            }
        },
    ],
)
def test_bad_design(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        design(**changes)
