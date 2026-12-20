import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal, cast

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.algorithm_api import router as algorithm_router
from backend.analytics_api import router as analytics_router
from backend.biology.api import router as biology_router
from backend.biology.service import BiologyService
from backend.experiment_api import router as experiment_router
from backend.generator_api import router as generator_router
from backend.graph_api import router
from backend.graph_io_api import router as graph_io_router
from backend.graph_store import GraphNotFound, GraphStore, RevisionConflict
from backend.layout_api import LayoutWorker
from backend.layout_api import router as layout_router
from backend.local_security import LocalSecurity
from backend.ml.api import router as ml_router
from backend.ml.worker import TrainingWorker
from backend.project_api import router as project_router
from backend.project_store import SQLiteGraphStore, StorageError, default_database_path
from backend.simulation_api import router as simulation_router
from backend.simulation_store import SimulationStore
from backend.simulation_worker import SimulationWorker
from backend.structure_api import router as structure_router


class Health(BaseModel):
    status: Literal["ok"] = "ok"


def health() -> Health:
    return Health()


async def graph_not_found(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(error)})


async def revision_conflict(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=409, content={"detail": str(error)})


async def unavailable_storage(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(error)})


async def invalid_request(request: Request, error: Exception) -> Response:
    # Invalid graph values can be nonfinite, malformed Unicode, or private input data.
    issues = [
        {"loc": item["loc"], "msg": item["msg"], "type": item["type"]}
        for item in cast(RequestValidationError, error).errors()
    ]
    return Response(
        json.dumps({"detail": issues}), status_code=422, media_type="application/json"
    )


def create_app(database_path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        projects = SQLiteGraphStore(database_path) if database_path else None
        training = TrainingWorker(projects)
        application.state.training = training
        if projects is None:
            try:
                yield
            finally:
                training.stop()
            return
        application.state.graph_store = projects
        runner = SimulationWorker(SimulationStore(projects))
        application.state.simulations = runner
        with projects.keep_open():
            runner.start()
            try:
                yield
            finally:
                training.stop()
                runner.stop()

    application = FastAPI(
        title="graph-in-the-lab",
        version="1.0.0",
        max_body_size=32 * 1024 * 1024,
        docs_url=None,
        redoc_url=None,
        lifespan=lifespan,
        telemetry={
            "tracing": False,
            "metrics": False,
            "logs": False,
            "auto_configure": False,
        },
    )
    application.add_middleware(LocalSecurity)
    if database_path is None:
        application.state.graph_store = GraphStore()
    application.add_api_route(
        "/api/health", health, methods=["GET"], operation_id="getHealth"
    )
    application.include_router(router)
    application.state.biology = BiologyService()
    application.include_router(biology_router)
    application.include_router(generator_router)
    application.include_router(graph_io_router)
    application.state.layouts = LayoutWorker()
    application.include_router(layout_router)
    application.include_router(ml_router)
    application.include_router(project_router)
    application.include_router(analytics_router)
    application.include_router(algorithm_router)
    application.include_router(structure_router)
    application.include_router(simulation_router)
    application.include_router(experiment_router)
    application.add_exception_handler(GraphNotFound, graph_not_found)
    application.add_exception_handler(RevisionConflict, revision_conflict)
    application.add_exception_handler(StorageError, unavailable_storage)
    application.add_exception_handler(RequestValidationError, invalid_request)
    return application


app = create_app(default_database_path())
