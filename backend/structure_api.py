from fastapi import APIRouter, HTTPException

from backend.graph import GraphModel
from backend.graph_api import APIError
from backend.structure import (
    StructureAnalysis,
    StructureError,
    StructureRequest,
    analyze_structure,
    leiden_available,
)

router = APIRouter(prefix="/api/structure", tags=["structure"])


class StructureCapabilities(GraphModel):
    leiden: bool


@router.get("/capabilities", operation_id="getStructureCapabilities")
def capabilities() -> StructureCapabilities:
    return StructureCapabilities(leiden=leiden_available())


@router.post(
    "/preview",
    responses={
        400: {
            "model": APIError,
            "description": "The graph or analysis mode is unsupported",
        }
    },
    operation_id="computeGraphStructure",
    max_body_size=32 * 1024 * 1024,
)
def analyze(request: StructureRequest) -> StructureAnalysis:
    try:
        return analyze_structure(request)
    except StructureError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
