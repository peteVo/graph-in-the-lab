import json
from typing import Literal, cast

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.generator_api import router as generator_router
from backend.graph_api import router
from backend.graph_io_api import router as graph_io_router
from backend.graph_store import GraphNotFound, GraphStore, RevisionConflict
from backend.layout_api import router as layout_router


class Health(BaseModel):
    status: Literal["ok"] = "ok"


def health() -> Health:
    return Health()


async def graph_not_found(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(error)})


async def revision_conflict(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=409, content={"detail": str(error)})


async def invalid_request(request: Request, error: Exception) -> Response:
    # Invalid graph values can be nonfinite, malformed Unicode, or private input data.
    issues = [
        {"loc": item["loc"], "msg": item["msg"], "type": item["type"]}
        for item in cast(RequestValidationError, error).errors()
    ]
    return Response(
        json.dumps({"detail": issues}), status_code=422, media_type="application/json"
    )


def create_app() -> FastAPI:
    application = FastAPI(
        title="graph-in-the-lab",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        telemetry={
            "tracing": False,
            "metrics": False,
            "logs": False,
            "auto_configure": False,
        },
    )
    application.state.graph_store = GraphStore()
    application.add_api_route(
        "/api/health", health, methods=["GET"], operation_id="getHealth"
    )
    application.include_router(router)
    application.include_router(generator_router)
    application.include_router(graph_io_router)
    application.include_router(layout_router)
    application.add_exception_handler(GraphNotFound, graph_not_found)
    application.add_exception_handler(RevisionConflict, revision_conflict)
    application.add_exception_handler(RequestValidationError, invalid_request)
    return application


app = create_app()
