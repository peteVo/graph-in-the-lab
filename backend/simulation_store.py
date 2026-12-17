from dataclasses import dataclass
from datetime import UTC, datetime
from hashlib import sha256
from platform import python_version
from sqlite3 import Connection, Row
from time import time
from typing import Literal, cast
from uuid import UUID, uuid4

import networkx as nx

from backend.graph import Graph, GraphModel
from backend.graph_store import GraphNotFound, RevisionConflict
from backend.project_models import graph_digest
from backend.project_store import SQLiteGraphStore, StorageError
from backend.simulation import (
    ENGINE_VERSION,
    RNG_VERSION,
    SimulationGraphRef,
    SimulationRequest,
    SimulationSettings,
    build_simulation,
)
from backend.simulation_types import SimulationFrame

Status = Literal["queued", "running", "paused", "completed", "cancelled", "failed"]
SimulationAction = Literal["pause", "resume", "cancel"]
LEASE_SECONDS = 15
MAX_PENDING = 32
SUMMARY_COLUMNS = (
    "id, manifest_json, status, completed_steps, time, created_at, updated_at, "
    "issue, output_sha256, claim_id"
)


class SimulationManifest(GraphModel):
    graph_name: str
    graph_sha256: str
    project: SimulationGraphRef | None
    settings: SimulationSettings
    parameters_sha256: str
    engine_version: str
    rng_version: str
    python_version: str
    networkx_version: str | None = None


class SimulationSummary(GraphModel):
    id: UUID
    manifest: SimulationManifest
    status: Status
    output_sha256: str
    completed_steps: int
    time: float
    created_at: str
    updated_at: str
    issue: str | None


class SimulationRun(SimulationSummary):
    graph: Graph


@dataclass(frozen=True)
class PreparedRun:
    graph: Graph
    manifest: SimulationManifest
    frame: SimulationFrame
    status: Status


@dataclass(frozen=True)
class Claim:
    id: UUID
    token: str
    graph: Graph
    manifest: SimulationManifest
    frame: SimulationFrame


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="microseconds")


def _summary(row: Row) -> SimulationSummary:
    return SimulationSummary(
        id=UUID(row["id"]),
        manifest=SimulationManifest.model_validate_json(row["manifest_json"]),
        status=row["status"],
        output_sha256=row["output_sha256"],
        completed_steps=row["completed_steps"],
        time=row["time"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        issue=row["issue"],
    )


def _get(db: Connection, run_id: UUID, *, graph: bool = False) -> Row:
    columns = "*" if graph else SUMMARY_COLUMNS
    row = db.execute(
        f"SELECT {columns} FROM simulation_runs WHERE id = ?", (str(run_id),)
    ).fetchone()
    if row is None:
        raise GraphNotFound(f"Simulation {run_id} does not exist.")
    return cast(Row, row)


def _save_frame(
    db: Connection, run_id: UUID, frame: SimulationFrame, previous: str = ""
) -> str:
    payload = frame.model_dump_json()
    digest = sha256(payload.encode()).hexdigest()
    db.execute(
        "INSERT INTO simulation_frames (run_id, step, payload, digest) "
        "VALUES (?, ?, ?, ?)",
        (str(run_id), frame.step, payload, digest),
    )
    return sha256((previous + digest).encode()).hexdigest()


def _decode_frame(row: Row) -> SimulationFrame:
    if sha256(row["payload"].encode()).hexdigest() != row["digest"]:
        raise StorageError("Saved simulation frame failed its integrity check.")
    try:
        frame = SimulationFrame.model_validate_json(row["payload"])
    except ValueError as error:
        raise StorageError("Invalid simulation frame.") from error
    if row["step"] != frame.step:
        raise StorageError("Saved simulation frame is out of order.")
    return frame


class SimulationStore:
    """Store graph snapshots, run state, and replay frames in the project database."""

    def __init__(self, projects: SQLiteGraphStore) -> None:
        self.projects = projects

    def prepare(self, request: SimulationRequest) -> PreparedRun:
        if request.project is not None:
            graph = self.projects.read(
                request.project.id, revision=request.project.revision
            ).graph
        elif request.graph is not None:
            graph = request.graph.canonical_copy()
        else:
            raise StorageError("The simulation is missing its graph snapshot.")
        engine = build_simulation(graph, request.settings)
        frame = engine.initial()
        manifest = SimulationManifest(
            graph_name=graph.name,
            graph_sha256=graph_digest(graph),
            project=request.project,
            settings=request.settings,
            parameters_sha256=sha256(
                request.settings.model_dump_json().encode()
            ).hexdigest(),
            engine_version=ENGINE_VERSION,
            rng_version=RNG_VERSION,
            python_version=python_version(),
            networkx_version=nx.__version__,
        )
        status: Status = "paused" if request.start_paused else "queued"
        if engine.complete(frame):
            status = "completed"
        return PreparedRun(graph, manifest, frame, status)

    def create(self, request: SimulationRequest) -> SimulationRun:
        prepared = self.prepare(request)
        with self.projects._transaction(write=True) as db:
            return self.insert(db, prepared)

    def insert(self, db: Connection, prepared: PreparedRun) -> SimulationRun:
        graph, manifest = prepared.graph, prepared.manifest
        frame, status = prepared.frame, prepared.status
        run_id = uuid4()
        now = _now()
        if status == "queued":
            self._require_capacity(db)
        db.execute(
            """INSERT INTO simulation_runs
                (id, graph_json, manifest_json, status,
                 created_at, updated_at, output_sha256)
                VALUES (?, ?, ?, ?, ?, ?, '')""",
            (
                str(run_id),
                graph.model_dump_json(),
                manifest.model_dump_json(),
                status,
                now,
                now,
            ),
        )
        digest = _save_frame(db, run_id, frame)
        db.execute(
            "UPDATE simulation_runs SET output_sha256 = ? WHERE id = ?",
            (digest, str(run_id)),
        )
        summary = _summary(_get(db, run_id))
        return SimulationRun(**summary.model_dump(), graph=graph)

    @staticmethod
    def _require_capacity(db: Connection) -> None:
        waiting = db.execute(
            "SELECT count(*) FROM simulation_runs WHERE status IN ('queued', 'running')"
        ).fetchone()[0]
        if waiting >= MAX_PENDING:
            raise RevisionConflict(
                "The simulation queue is full. Wait for a run to finish or cancel one."
            )

    def list_runs(self, limit: int, offset: int) -> list[SimulationSummary]:
        with self.projects._transaction() as db:
            return [
                _summary(row)
                for row in db.execute(
                    f"SELECT {SUMMARY_COLUMNS} FROM simulation_runs "
                    "ORDER BY created_at DESC, id "
                    "LIMIT ? OFFSET ?",
                    (limit, offset),
                )
            ]

    def summary(self, run_id: UUID) -> SimulationSummary:
        with self.projects._transaction() as db:
            return _summary(_get(db, run_id))

    def read(self, run_id: UUID) -> SimulationRun:
        with self.projects._transaction() as db:
            row = _get(db, run_id, graph=True)
            summary = _summary(row)
            try:
                snapshot = Graph.model_validate_json(row["graph_json"])
            except ValueError as error:
                raise StorageError("Invalid simulation graph.") from error
            if graph_digest(snapshot) != summary.manifest.graph_sha256:
                raise StorageError("The simulation graph failed its integrity check.")
            return SimulationRun(**summary.model_dump(), graph=snapshot)

    def frames(self, run_id: UUID, start: int, limit: int) -> list[SimulationFrame]:
        with self.projects._transaction() as db:
            _get(db, run_id)
            return [
                _decode_frame(row)
                for row in db.execute(
                    "SELECT step, payload, digest FROM simulation_frames "
                    "WHERE run_id = ? "
                    "AND step >= ? ORDER BY step LIMIT ?",
                    (str(run_id), start, limit),
                )
            ]

    def action(self, run_id: UUID, action: SimulationAction) -> SimulationSummary:
        with self.projects._transaction(write=True) as db:
            return self.control(db, run_id, action)

    def control(
        self, db: Connection, run_id: UUID, action: SimulationAction
    ) -> SimulationSummary:
        row = _get(db, run_id)
        status = row["status"]
        if action == "resume" and status in ("queued", "running"):
            return _summary(row)
        target = {"pause": "paused", "resume": "queued", "cancel": "cancelled"}[action]
        if status == target:
            return _summary(row)
        allowed = ("paused",) if action == "resume" else ("queued", "running", "paused")
        if status not in allowed:
            raise RevisionConflict(
                f"Cannot {action} a simulation with status {status}."
            )
        if action == "resume":
            self._require_capacity(db)
        db.execute(
            """UPDATE simulation_runs SET status = ?, updated_at = ?,
                claim_id = NULL, lease_until = NULL WHERE id = ?""",
            (target, _now(), str(run_id)),
        )
        return _summary(_get(db, run_id))

    def claim(self) -> Claim | None:
        with self.projects._transaction(write=True) as db:
            epoch = time()
            db.execute(
                """UPDATE simulation_runs SET status = 'queued', updated_at = ?,
                    claim_id = NULL, lease_until = NULL
                    WHERE status = 'running' AND lease_until <= ?""",
                (_now(), epoch),
            )
            if db.execute(
                "SELECT 1 FROM simulation_runs WHERE status = 'running' LIMIT 1"
            ).fetchone():
                return None
            row = db.execute(
                "SELECT * FROM simulation_runs WHERE status = 'queued' "
                "ORDER BY created_at, id LIMIT 1"
            ).fetchone()
            if row is None:
                return None
            run_id, token = UUID(row["id"]), str(uuid4())
            checkpoint = db.execute(
                "SELECT step, payload, digest FROM simulation_frames "
                "WHERE run_id = ? AND step = ?",
                (str(run_id), row["completed_steps"]),
            ).fetchone()
            try:
                if checkpoint is None:
                    raise StorageError("Missing simulation checkpoint.")
                frame = _decode_frame(checkpoint)
                manifest = SimulationManifest.model_validate_json(row["manifest_json"])
                graph = Graph.model_validate_json(row["graph_json"])
            except StorageError, ValueError:
                db.execute(
                    """UPDATE simulation_runs SET status='failed', updated_at=?,
                        issue='Invalid simulation checkpoint.' WHERE id=?""",
                    (_now(), str(run_id)),
                )
                return None
            db.execute(
                """UPDATE simulation_runs SET status = 'running', updated_at = ?,
                    claim_id = ?, lease_until = ? WHERE id = ?""",
                (_now(), token, epoch + LEASE_SECONDS, str(run_id)),
            )
            return Claim(
                run_id,
                token,
                graph,
                manifest,
                frame,
            )

    def append(
        self, claim: Claim, frames: list[SimulationFrame], *, complete: bool
    ) -> bool:
        if not frames:
            raise ValueError("A checkpoint needs at least one frame.")
        with self.projects._transaction(write=True) as db:
            row = _get(db, claim.id)
            if row["claim_id"] != claim.token:
                return False
            step, model_time = row["completed_steps"], row["time"]
            digest = row["output_sha256"]
            for frame in frames:
                if frame.step != step + 1 or frame.time < model_time:
                    raise StorageError(
                        f"Simulation {claim.id} produced an out-of-order frame."
                    )
                digest = _save_frame(db, claim.id, frame, digest)
                step, model_time = frame.step, frame.time
            db.execute(
                """UPDATE simulation_runs SET status = ?, updated_at = ?,
                    completed_steps = ?, time = ?, output_sha256 = ?,
                    claim_id = ?, lease_until = ?
                    WHERE id = ?""",
                (
                    "completed" if complete else "running",
                    _now(),
                    step,
                    model_time,
                    digest,
                    None if complete else claim.token,
                    None if complete else time() + LEASE_SECONDS,
                    str(claim.id),
                ),
            )
            return True

    def release(self, claim: Claim, *, issue: str | None = None) -> None:
        with self.projects._transaction(write=True) as db:
            db.execute(
                """UPDATE simulation_runs SET status = ?, updated_at = ?, issue = ?,
                    claim_id = NULL, lease_until = NULL
                    WHERE id = ? AND claim_id = ?""",
                (
                    "failed" if issue else "queued",
                    _now(),
                    issue,
                    str(claim.id),
                    claim.token,
                ),
            )
