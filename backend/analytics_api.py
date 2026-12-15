from fastapi import APIRouter, HTTPException

from backend.analytics import Analytics, AnalyticsError, PathMode, analyze_graph
from backend.graph import Graph, GraphModel
from backend.graph_api import APIError

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


class AnalyticsRequest(GraphModel):
    graph: Graph
    path_mode: PathMode = "hops"


@router.post(
    "/preview",
    responses={400: {"model": APIError, "description": "Analysis is unsupported"}},
    operation_id="computeGraphAnalytics",
    max_body_size=32 * 1024 * 1024,
)
def preview(request: AnalyticsRequest) -> Analytics:
    try:
        return analyze_graph(request.graph, request.path_mode)
    except AnalyticsError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
