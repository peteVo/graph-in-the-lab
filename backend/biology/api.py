from fastapi import APIRouter, HTTPException, Request

from backend.biology.models import BiologyPreview, BiologyQuery, RateLimit, SourceError
from backend.biology.service import BiologyService
from backend.graph_api import APIError

router = APIRouter(prefix="/api/biology", tags=["biology"])


@router.post(
    "/preview",
    operation_id="previewBiology",
    max_body_size=8192,
    responses={
        400: {"model": APIError, "description": "No usable records"},
        429: {"model": APIError, "description": "Provider rate limit"},
    },
)
def preview(query: BiologyQuery, request: Request) -> BiologyPreview:
    service: BiologyService = request.app.state.biology
    try:
        return service.preview(query)
    except RateLimit as error:
        raise HTTPException(status_code=429, detail=str(error)) from error
    except SourceError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
