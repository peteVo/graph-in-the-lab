"""Portable, non-executable comparisons of independently failed graph elements."""

from hashlib import sha256
from typing import Literal

from pydantic import Field, TypeAdapter

from backend.calculation import Checkpoint, uninterrupted
from backend.failure_analysis import (
    FailureAnalysisError,
    FailureReport,
    FailureTarget,
    compute_failure_report,
)
from backend.graph import Graph, GraphModel
from backend.graph_store import GraphStore
from backend.project_models import graph_digest
from backend.simulation import SimulationGraphRef

MAX_STUDY_BYTES = 16 * 1024 * 1024


class FailureDesign(GraphModel):
    sources: list[SimulationGraphRef] = Field(min_length=1, max_length=2)
    target: FailureTarget
    note: str = Field(max_length=2000)


class FailureSnapshot(GraphModel):
    graph: Graph
    report: FailureReport


class StudyContent(GraphModel):
    format: Literal["failure-study-1"]
    snapshots: list[FailureSnapshot] = Field(min_length=1, max_length=2)
    note: str = Field(max_length=2000)

    def digest(self) -> str:
        # Bind the display order and study notes to the individual result hashes.
        # Each result already covers the canonical graph, revision and target.
        ids = "".join(entry.report.result_sha256 for entry in self.snapshots)
        return sha256((self.format + "/" + ids + "/" + self.note).encode()).hexdigest()


class FailureStudy(StudyContent):
    study_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


_snapshot_json = TypeAdapter(FailureSnapshot)


def _check_size(study: FailureStudy) -> None:
    # Count the compact envelope and one snapshot at a time. Avoid allocating
    # a second combined study just to reject an oversized pair of revisions.
    size = len(study.model_dump_json(exclude={"snapshots"}).encode())
    size += len(b',"snapshots":[]') + len(study.snapshots) - 1
    for entry in study.snapshots:
        size += len(_snapshot_json.dump_json(entry))
        if size > MAX_STUDY_BYTES:
            raise FailureAnalysisError("This study exceeds 16 MiB. Use smaller graphs.")


def evaluate_failures(
    design: FailureDesign, store: GraphStore, *, checkpoint: Checkpoint = uninterrupted
) -> FailureStudy:
    if len(design.sources) == 2 and design.sources[0] == design.sources[1]:
        raise FailureAnalysisError("Choose two different saved revisions.")
    snapshots = []
    for source in design.sources:
        checkpoint()
        graph = store.read(source.id, source.revision).graph
        report = compute_failure_report(
            graph, source.id, source.revision, design.target, checkpoint=checkpoint
        )
        snapshots.append(FailureSnapshot(graph=graph, report=report))
    content = StudyContent(
        format="failure-study-1", snapshots=snapshots, note=design.note
    )
    study = FailureStudy(
        format=content.format,
        snapshots=content.snapshots,
        note=content.note,
        study_sha256=content.digest(),
    )
    _check_size(study)
    return study


def verify_failure_study(
    study: FailureStudy, *, checkpoint: Checkpoint = uninterrupted
) -> FailureStudy:
    """Recompute every result in isolation, even for revisions absent locally."""
    _check_size(study)
    refs = set()
    for entry in study.snapshots:
        checkpoint()
        report = entry.report
        ref = (report.graph_id, report.revision)
        if ref in refs or report.target != study.snapshots[0].report.target:
            raise FailureAnalysisError(
                "The study has inconsistent source revisions or targets."
            )
        refs.add(ref)
        if graph_digest(entry.graph) != report.graph_sha256:
            raise FailureAnalysisError(
                "Graph contents differ from the saved graph digest."
            )
        expected = compute_failure_report(
            entry.graph,
            report.graph_id,
            report.revision,
            report.target,
            checkpoint=checkpoint,
        )
        if expected.baseline != report.baseline:
            raise FailureAnalysisError("The original network metrics do not match.")
        if expected.cases != report.cases:
            raise FailureAnalysisError("The individual removal results do not match.")
        if expected != report:
            raise FailureAnalysisError(
                "The failure summary or result digest does not match."
            )
    if study.digest() != study.study_sha256:
        raise FailureAnalysisError(
            "The study notes, graph order or study digest changed."
        )
    return study
