from fastapi import APIRouter, HTTPException

from backend.graph_api import APIError
from backend.layouts import (
    LayoutLimitError,
    LayoutPreviewRequest,
    LayoutPreviewResponse,
    preview_layout,
)

router = APIRouter(prefix="/api/layouts", tags=["layouts"])


@router.post(
    "/preview",
    operation_id="previewLayout",
    responses={400: {"model": APIError, "description": "Layout capacity exceeded"}},
)
def layout_preview(request: LayoutPreviewRequest) -> LayoutPreviewResponse:
    try:
        return preview_layout(request)
    except LayoutLimitError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
