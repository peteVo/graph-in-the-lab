from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from backend.graph_api import APIError
from backend.project_api import STORAGE_UNAVAILABLE
from backend.project_store import StorageError
from backend.simulation import SimulationRequest
from backend.simulation_store import SimulationAction, SimulationRun, SimulationSummary
from backend.simulation_types import SimulationError, SimulationFrame
from backend.simulation_worker import SimulationWorker

router = APIRouter(
    prefix="/api/simulations",
    tags=["simulations"],
    responses={
        **STORAGE_UNAVAILABLE,
        404: {"model": APIError, "description": "Run or graph revision not found"},
        409: {"model": APIError, "description": "Queue or run state conflict"},
    },
)


def worker(request: Request) -> SimulationWorker:
    instance = getattr(request.app.state, "simulations", None)
    if not isinstance(instance, SimulationWorker):
        raise StorageError("Simulations require the local project database.")
    return instance


Worker = Annotated[SimulationWorker, Depends(worker)]


@router.post(
    "",
    status_code=201,
    operation_id="createSimulation",
    max_body_size=32 * 1024 * 1024,
    responses={400: {"model": APIError, "description": "Unsupported simulation"}},
)
def create(request: SimulationRequest, runner: Worker) -> SimulationRun:
    try:
        run = runner.store.create(request)
    except SimulationError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    runner.wake()
    return run


@router.get("", operation_id="listSimulations")
def recent(
    runner: Worker,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0, le=2**31 - 1)] = 0,
) -> list[SimulationSummary]:
    return runner.store.list_runs(limit, offset)


@router.get("/{run_id}", operation_id="getSimulation")
def get_run(run_id: UUID, runner: Worker) -> SimulationRun:
    return runner.store.read(run_id)


@router.get("/{run_id}/status", operation_id="getSimulationStatus")
def progress(run_id: UUID, runner: Worker) -> SimulationSummary:
    return runner.store.summary(run_id)


@router.get("/{run_id}/frames", operation_id="getSimulationFrames")
def frames(
    run_id: UUID,
    runner: Worker,
    start: Annotated[int, Query(ge=0, le=1_000)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[SimulationFrame]:
    return runner.store.frames(run_id, start, limit)


@router.post("/{run_id}/actions/{action}", operation_id="controlSimulation")
def control(
    run_id: UUID, action: SimulationAction, runner: Worker
) -> SimulationSummary:
    summary = runner.store.action(run_id, action)
    runner.wake()
    return summary
