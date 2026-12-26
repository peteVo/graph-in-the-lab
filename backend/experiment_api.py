from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request, Response

from backend.calculation import while_connected
from backend.disruption import DisruptionDesign, DisruptionReport, compare_repairs
from backend.experiment_statistics import ExperimentReport, ReportOptions, report
from backend.experiment_store import (
    ExperimentEntry,
    ExperimentPreview,
    ExperimentRecord,
    ExperimentRequest,
    ExperimentStore,
)
from backend.experiments import ExperimentDesign
from backend.failure_analysis import FailureAnalysisError
from backend.failure_study import (
    MAX_STUDY_BYTES,
    FailureDesign,
    FailureStudy,
    evaluate_failures,
    verify_failure_study,
)
from backend.graph_api import APIError, Store
from backend.nested_experiment import NestedDesign, NestedReport, run_nested
from backend.project_api import STORAGE_UNAVAILABLE
from backend.research.export import MIME, ResearchFormat, export_results
from backend.simulation_api import Worker
from backend.simulation_store import SimulationAction

router = APIRouter(
    prefix="/api/experiments",
    tags=["experiments"],
    responses={
        **STORAGE_UNAVAILABLE,
        404: {"model": APIError, "description": "Experiment not found"},
        409: {"model": APIError, "description": "Queue or plan conflict"},
    },
)


@router.post(
    "/failures/repairs",
    operation_id="compareRepairs",
    max_body_size=65536,
    responses={400: {"model": APIError, "description": "Invalid disruption"}},
)
async def repairs(
    request: Request, design: DisruptionDesign, store: Store
) -> DisruptionReport:
    try:
        return await while_connected(
            request,
            lambda check: compare_repairs(
                store.read(design.source.id, design.source.revision).graph,
                design,
                checkpoint=check,
            ),
        )
    except FailureAnalysisError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post("/nested", operation_id="nestedRemoval", max_body_size=4096)
async def nested_removal(request: Request, design: NestedDesign) -> NestedReport:
    return await while_connected(
        request, lambda check: run_nested(design, checkpoint=check)
    )


@router.post(
    "/failures/evaluate",
    operation_id="evaluateFailureStudy",
    max_body_size=16384,
    responses={400: {"model": APIError, "description": "Unsupported comparison"}},
)
async def failure_study(
    request: Request, design: FailureDesign, store: Store
) -> FailureStudy:
    try:
        return await while_connected(
            request, lambda check: evaluate_failures(design, store, checkpoint=check)
        )
    except FailureAnalysisError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post(
    "/failures/verify",
    operation_id="verifyFailureStudy",
    max_body_size=MAX_STUDY_BYTES,
    responses={
        400: {"model": APIError, "description": "Study could not be reproduced"}
    },
)
async def verify_study(request: Request, study: FailureStudy) -> FailureStudy:
    try:
        return await while_connected(
            request, lambda check: verify_failure_study(study, checkpoint=check)
        )
    except FailureAnalysisError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post("/preview", operation_id="previewExperiment", max_body_size=16384)
def preview(design: ExperimentDesign, runner: Worker) -> ExperimentPreview:
    return ExperimentStore(runner.store).prepare(design)[0]


@router.post("", operation_id="createExperiment", status_code=201, max_body_size=16384)
def create(request: ExperimentRequest, runner: Worker) -> ExperimentRecord:
    result = ExperimentStore(runner.store).create(request)
    runner.wake()
    return result


@router.get("", operation_id="listExperiments")
def recent(
    runner: Worker,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0, le=2**31 - 1)] = 0,
) -> list[ExperimentEntry]:
    return ExperimentStore(runner.store).list_recent(limit, offset)


@router.get("/{experiment_id}", operation_id="getExperiment")
def read(experiment_id: UUID, runner: Worker) -> ExperimentRecord:
    return ExperimentStore(runner.store).read(experiment_id)


@router.post("/{experiment_id}/actions/{action}", operation_id="controlExperiment")
def control(
    experiment_id: UUID, action: SimulationAction, runner: Worker
) -> ExperimentRecord:
    result = ExperimentStore(runner.store).action(experiment_id, action)
    runner.wake()
    return result


@router.post(
    "/{experiment_id}/report",
    operation_id="experimentReport",
    max_body_size=1024,
    responses={400: {"model": APIError, "description": "Invalid comparison"}},
)
def statistics(
    experiment_id: UUID, options: ReportOptions, runner: Worker
) -> ExperimentReport:
    record = ExperimentStore(runner.store).read(experiment_id)
    try:
        return report(record, options)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post(
    "/{experiment_id}/export/{kind}",
    operation_id="exportExperiment",
    response_class=Response,
    max_body_size=1024,
    responses={
        200: {
            "content": {
                mime: {"schema": {"type": "string", "format": "binary"}}
                for mime in MIME.values()
            }
        },
        400: {"model": APIError, "description": "Invalid export"},
    },
)
def download(
    experiment_id: UUID, kind: ResearchFormat, options: ReportOptions, runner: Worker
) -> Response:
    record = ExperimentStore(runner.store).read(experiment_id)
    try:
        analysis = report(record, options)
        graphs = (
            []
            if kind in ("svg", "png", "pdf")
            else [runner.store.read(r.id).graph for r in record.results]
        )
        body = export_results(kind, record, analysis, graphs)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    name = "reproduce" if kind in ("py", "ipynb") else "experiment"
    return Response(
        content=body,
        media_type=MIME[kind],
        headers={
            "Content-Disposition": f'attachment; filename="{name}.{kind}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
