from fastapi import APIRouter, HTTPException

from backend.algorithm_models import AlgorithmError, AlgorithmRequest, AlgorithmTrace
from backend.algorithms import run_algorithm
from backend.graph_api import APIError

router = APIRouter(prefix="/api/algorithms", tags=["algorithms"])


@router.post(
    "/trace",
    responses={
        400: {"model": APIError, "description": "The graph or input is unsupported"}
    },
    operation_id="computeAlgorithmTrace",
    max_body_size=16 * 1024 * 1024,
)
def trace(request: AlgorithmRequest) -> AlgorithmTrace:
    try:
        return run_algorithm(request)
    except AlgorithmError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
