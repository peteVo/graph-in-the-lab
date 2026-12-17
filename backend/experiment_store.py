"""Atomic batches over the simulation queue and its existing job leases."""

from hashlib import sha256
from sqlite3 import Connection
from uuid import UUID, uuid4

from pydantic import Field

from backend.experiments import DESIGN_VERSION, ExperimentDesign, Trial, trials
from backend.graph import GraphModel
from backend.graph_store import GraphNotFound, RevisionConflict
from backend.project_store import StorageError
from backend.simulation_store import (
    PreparedRun,
    SimulationAction,
    SimulationManifest,
    SimulationStore,
    Status,
    _decode_frame,
    _get,
    _now,
    _summary,
)


class ExperimentRequest(GraphModel):
    design: ExperimentDesign
    start_paused: bool = False
    expected_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


class PlannedRun(Trial):
    manifest: SimulationManifest


class ExperimentPlan(GraphModel):
    design: ExperimentDesign
    design_version: str
    runs: list[PlannedRun]
    transitions: int
    node_snapshots: int

    def digest(self) -> str:
        return sha256(self.model_dump_json().encode()).hexdigest()


class ExperimentPreview(GraphModel):
    plan: ExperimentPlan
    plan_sha256: str


class TrialResult(GraphModel):
    id: UUID
    status: Status
    completed_steps: int
    endpoint: float | None
    output_sha256: str
    issue: str | None


class ExperimentRecord(ExperimentPreview):
    id: UUID
    created_at: str
    results: list[TrialResult]


class ExperimentEntry(GraphModel):
    id: UUID
    name: str
    created_at: str
    total: int
    completed: int
    active: int
    paused: int


class ExperimentStore:
    def __init__(self, simulations: SimulationStore) -> None:
        self.simulations = simulations

    def prepare(
        self, design: ExperimentDesign, paused: bool = False
    ) -> tuple[ExperimentPreview, list[PreparedRun]]:
        jobs = []
        runs = []
        for trial in trials(design):
            job = self.simulations.prepare(trial.request(design.nodes, paused))
            jobs.append(job)
            runs.append(PlannedRun(**trial.model_dump(), manifest=job.manifest))
        transitions = sum(r.manifest.settings.transitions for r in runs)
        plan = ExperimentPlan(
            design=design,
            design_version=DESIGN_VERSION,
            runs=runs,
            transitions=transitions,
            node_snapshots=(transitions + len(runs)) * design.nodes,
        )
        return ExperimentPreview(plan=plan, plan_sha256=plan.digest()), jobs

    def create(self, request: ExperimentRequest) -> ExperimentRecord:
        preview, jobs = self.prepare(request.design, request.start_paused)
        if preview.plan_sha256 != request.expected_sha256:
            raise RevisionConflict(
                "The experiment inputs or runtime changed. Preview the design again."
            )
        experiment_id = uuid4()
        with self.simulations.projects._transaction(write=True) as db:
            db.execute(
                "INSERT INTO experiments (id, created_at, name, plan_json, plan_sha256)"
                " VALUES (?, ?, ?, ?, ?)",
                (
                    str(experiment_id),
                    _now(),
                    request.design.name,
                    preview.plan.model_dump_json(),
                    preview.plan_sha256,
                ),
            )
            for ordinal, job in enumerate(jobs):
                run = self.simulations.insert(db, job)
                db.execute(
                    "INSERT INTO experiment_runs (experiment_id, ordinal, run_id)"
                    " VALUES (?, ?, ?)",
                    (str(experiment_id), ordinal, str(run.id)),
                )
            return self._record(db, experiment_id)

    def list_recent(self, limit: int, offset: int) -> list[ExperimentEntry]:
        with self.simulations.projects._transaction() as db:
            rows = db.execute(
                """SELECT e.id,e.name,e.created_at,count(*) AS total,
                          sum(s.status='completed') AS completed,
                          sum(s.status IN ('queued','running')) AS active,
                          sum(s.status='paused') AS paused
                   FROM (SELECT id,name,created_at FROM experiments
                         ORDER BY created_at DESC,id LIMIT ? OFFSET ?) e
                   JOIN experiment_runs r ON r.experiment_id=e.id
                   JOIN simulation_runs s ON s.id=r.run_id
                   GROUP BY e.id ORDER BY e.created_at DESC,e.id""",
                (limit, offset),
            )
            return [
                ExperimentEntry(
                    id=UUID(row["id"]),
                    name=row["name"],
                    created_at=row["created_at"],
                    total=row["total"],
                    completed=row["completed"],
                    active=row["active"],
                    paused=row["paused"],
                )
                for row in rows
            ]

    def read(self, experiment_id: UUID) -> ExperimentRecord:
        with self.simulations.projects._transaction() as db:
            return self._record(db, experiment_id)

    def action(self, experiment_id: UUID, action: SimulationAction) -> ExperimentRecord:
        with self.simulations.projects._transaction(write=True) as db:
            current = self._record(db, experiment_id)
            for run in current.results:
                if run.status in ("paused", "running", "queued"):
                    self.simulations.control(db, run.id, action)
            return self._record(db, experiment_id)

    @staticmethod
    def _record(db: Connection, experiment_id: UUID) -> ExperimentRecord:
        row = db.execute(
            "SELECT * FROM experiments WHERE id=?", (str(experiment_id),)
        ).fetchone()
        if row is None:
            raise GraphNotFound(f"Experiment {experiment_id} does not exist.")
        raw = row["plan_json"]
        if sha256(raw.encode()).hexdigest() != row["plan_sha256"]:
            raise StorageError("Saved experiment failed its integrity check.")
        plan = ExperimentPlan.model_validate_json(raw)
        members = db.execute(
            "SELECT ordinal, run_id FROM experiment_runs WHERE experiment_id=?"
            " ORDER BY ordinal",
            (str(experiment_id),),
        ).fetchall()
        if len(members) != len(plan.runs):
            raise StorageError("Incomplete saved experiment.")
        results = []
        for ordinal, member in enumerate(members):
            run = _summary(_get(db, UUID(member["run_id"])))
            if (
                member["ordinal"] != ordinal
                or run.manifest != plan.runs[ordinal].manifest
            ):
                raise StorageError("A run no longer matches the experiment plan.")
            endpoint = None
            if run.status == "completed":
                last = db.execute(
                    "SELECT step, payload, digest FROM simulation_frames "
                    "WHERE run_id=? AND step=?",
                    (str(run.id), run.manifest.settings.transitions),
                ).fetchone()
                if last is None:
                    raise StorageError("Missing experiment endpoint.")
                metrics = _decode_frame(last).metrics
                endpoint = (
                    metrics["largest_original"]
                    if plan.design.sweep.model == "robustness"
                    else (metrics["I"] + metrics["R"]) / plan.design.nodes
                )
            results.append(
                TrialResult(
                    id=run.id,
                    status=run.status,
                    completed_steps=run.completed_steps,
                    endpoint=endpoint,
                    output_sha256=run.output_sha256,
                    issue=run.issue,
                )
            )
        return ExperimentRecord(
            id=experiment_id,
            created_at=row["created_at"],
            plan=plan,
            plan_sha256=row["plan_sha256"],
            results=results,
        )
