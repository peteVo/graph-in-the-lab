from pathlib import Path
from tempfile import gettempdir
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from backend.graph_api import NOT_FOUND, APIError, Store
from backend.graph_store import GraphRevision
from backend.project_models import DraftRecord, DraftUpdate, ProjectBundle, SavedView
from backend.project_store import (
    ProjectDetails,
    ProjectMetadata,
    SQLiteGraphStore,
    StorageError,
)

STORAGE_UNAVAILABLE: dict[int | str, dict[str, Any]] = {
    503: {"model": APIError, "description": "Project database is unavailable"},
}
router = APIRouter(
    prefix="/api/projects", tags=["projects"], responses=STORAGE_UNAVAILABLE
)


def project_store(store: Store) -> SQLiteGraphStore:
    if not isinstance(store, SQLiteGraphStore):
        raise StorageError("Persistent project storage is unavailable.")
    return store


Projects = Annotated[SQLiteGraphStore, Depends(project_store)]


@router.get("", operation_id="listProjects")
def recent_projects(store: Projects) -> list[ProjectDetails]:
    return store.recent()


@router.post("/import", status_code=201, operation_id="importProjectBundle")
def import_bundle(bundle: ProjectBundle, store: Projects) -> GraphRevision:
    return store.import_bundle(bundle)


@router.get(
    "/backup",
    response_class=FileResponse,
    responses={200: {"content": {"application/vnd.sqlite3": {}}}},
    operation_id="downloadProjectBackup",
)
def backup(store: Projects) -> FileResponse:
    path = store.backup(Path(gettempdir()))
    return FileResponse(
        path,
        media_type="application/vnd.sqlite3",
        filename="graph-in-the-lab-backup.sqlite3",
        headers={"Cache-Control": "no-store"},
        background=BackgroundTask(path.unlink, missing_ok=True),
    )


@router.get("/workspace/drafts/{draft_id}", operation_id="getWorkspaceDraft")
def read_draft(draft_id: UUID, store: Projects) -> DraftRecord:
    return store.draft(draft_id)


@router.put(
    "/workspace/drafts/{draft_id}",
    responses={409: {"model": APIError, "description": "Draft version has changed"}},
    operation_id="updateWorkspaceDraft",
)
def update_draft(draft_id: UUID, draft: DraftUpdate, store: Projects) -> DraftRecord:
    return store.update_draft(draft_id, draft)


@router.get("/{graph_id}", responses=NOT_FOUND, operation_id="getProject")
def project_details(graph_id: UUID, store: Projects) -> ProjectDetails:
    return store.details(graph_id)


@router.put("/{graph_id}", responses=NOT_FOUND, operation_id="updateProject")
def update_metadata(
    graph_id: UUID, metadata: ProjectMetadata, store: Projects
) -> ProjectDetails:
    return store.update_metadata(graph_id, metadata)


@router.get("/{graph_id}/views", responses=NOT_FOUND, operation_id="listProjectViews")
def list_views(graph_id: UUID, store: Projects) -> list[SavedView]:
    return store.views(graph_id)


@router.put("/{graph_id}/views", responses=NOT_FOUND, operation_id="saveProjectView")
def save_view(graph_id: UUID, view: SavedView, store: Projects) -> SavedView:
    return store.save_view(graph_id, view)


@router.delete(
    "/{graph_id}/views",
    status_code=204,
    responses=NOT_FOUND,
    operation_id="deleteProjectView",
)
def delete_view(
    graph_id: UUID,
    name: Annotated[str, Query(min_length=1, max_length=80)],
    store: Projects,
) -> Response:
    store.delete_view(graph_id, name)
    return Response(status_code=204)


@router.get(
    "/{graph_id}/bundle", responses=NOT_FOUND, operation_id="exportProjectBundle"
)
def export_bundle(graph_id: UUID, store: Projects) -> ProjectBundle:
    return store.export_bundle(graph_id)
