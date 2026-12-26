from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response
from pydantic import Field

from backend.failure_analysis import (
    FailureAnalysisError,
    FailureReport,
    FailureTarget,
    compute_failure_report,
)
from backend.graph import Graph, GraphModel
from backend.graph_store import GraphRevision, GraphStore, GraphSummary

router = APIRouter(prefix="/api/graphs", tags=["graphs"])


class APIError(GraphModel):
    detail: str


class ReplaceGraph(GraphModel):
    expected_revision: int = Field(ge=1)
    graph: Graph


def graph_store(request: Request) -> GraphStore:
    return cast(GraphStore, request.app.state.graph_store)


Store = Annotated[GraphStore, Depends(graph_store)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": APIError, "description": "Graph or revision not found"}
}
WRITE_ERRORS: dict[int | str, dict[str, Any]] = {
    **NOT_FOUND,
    409: {
        "model": APIError,
        "description": "The current revision differs from the request",
    },
}


@router.get("", operation_id="listGraphs")
def list_graphs(store: Store) -> list[GraphSummary]:
    return store.list_current()


@router.post("", status_code=201, operation_id="createGraph")
def create_graph(graph: Graph, response: Response, store: Store) -> GraphRevision:
    snapshot = store.create(graph)
    response.headers["Location"] = f"/api/graphs/{snapshot.id}"
    return snapshot


@router.get("/{graph_id}", responses=NOT_FOUND, operation_id="getGraph")
def get_graph(graph_id: UUID, store: Store) -> GraphRevision:
    return store.read(graph_id)


@router.put("/{graph_id}", responses=WRITE_ERRORS, operation_id="replaceGraph")
def replace_graph(graph_id: UUID, change: ReplaceGraph, store: Store) -> GraphRevision:
    return store.replace(graph_id, change.expected_revision, change.graph)


@router.delete(
    "/{graph_id}", status_code=204, responses=WRITE_ERRORS, operation_id="deleteGraph"
)
def delete_graph(
    graph_id: UUID, expected_revision: Annotated[int, Query(ge=1)], store: Store
) -> Response:
    store.delete(graph_id, expected_revision)
    return Response(status_code=204)


@router.get(
    "/{graph_id}/revisions", responses=NOT_FOUND, operation_id="listGraphRevisions"
)
def list_graph_revisions(graph_id: UUID, store: Store) -> list[GraphSummary]:
    return store.history(graph_id)


@router.get(
    "/{graph_id}/revisions/{revision}",
    responses=NOT_FOUND,
    operation_id="getGraphRevision",
)
def get_graph_revision(
    graph_id: UUID, revision: Annotated[int, Path(ge=1)], store: Store
) -> GraphRevision:
    return store.read(graph_id, revision)


@router.get(
    "/{graph_id}/revisions/{revision}/failures",
    responses={
        400: {"model": APIError, "description": "Failure analysis is unsupported"},
        404: NOT_FOUND[404],
    },
    operation_id="compareFailures",
    response_model=FailureReport,
)
def compare_failures(
    graph_id: UUID,
    revision: Annotated[int, Path(ge=1)],
    target: FailureTarget,
    store: Store,
) -> FailureReport:
    snapshot = store.read(graph_id, revision)
    try:
        return compute_failure_report(
            snapshot.graph, snapshot.id, snapshot.revision, target
        )
    except FailureAnalysisError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
