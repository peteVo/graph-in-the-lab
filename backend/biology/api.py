from fastapi import APIRouter, HTTPException, Request

from backend.biology.balance import BalanceQuery, BalanceReport, compare_balance
from backend.biology.circuits import CircuitQuery, CircuitReport, simulate_circuit
from backend.biology.ecology import (
    FoodWebReport,
    PredatorQuery,
    PredatorReport,
    RemovalQuery,
    predator_prey,
    removal_cascade,
)
from backend.biology.interactions import (
    InteractionAnalysis,
    InteractionRequest,
    analyze_interactions,
)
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


@router.post(
    "/interactions",
    operation_id="analyzeInteractions",
    max_body_size=4 * 1024 * 1024,
    responses={
        400: {"model": APIError, "description": "Incompatible source or filters"}
    },
)
def interactions(request: InteractionRequest) -> InteractionAnalysis:
    try:
        return analyze_interactions(request)
    except SourceError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post("/circuits", operation_id="simulateCircuit", max_body_size=2048)
def circuits(query: CircuitQuery) -> CircuitReport:
    return simulate_circuit(query)


@router.post("/balance", operation_id="compareBalance", max_body_size=2048)
def balance(query: BalanceQuery) -> BalanceReport:
    return compare_balance(query)


@router.post("/food-web", operation_id="compareRemovals", max_body_size=2048)
def cascade(query: RemovalQuery) -> FoodWebReport:
    return removal_cascade(query)


@router.post("/predator-prey", operation_id="comparePopulations", max_body_size=2048)
def populations(query: PredatorQuery) -> PredatorReport:
    return predator_prey(query)
