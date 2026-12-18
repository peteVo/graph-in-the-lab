from fastapi import APIRouter, HTTPException

from backend.ml.baselines import BaselineReport, baselines
from backend.ml.datasets import DatasetRequest
from backend.ml.tensors import MLPackages, packages

router = APIRouter(prefix="/api/ml", tags=["graph learning"])


@router.get("/packages", operation_id="getMLPackages")
def installed() -> MLPackages:
    return packages()


@router.post("/baselines", operation_id="runBaselines", max_body_size=2048)
def compare(request: DatasetRequest) -> BaselineReport:
    try:
        return baselines(request)
    except (OSError, ValueError) as error:
        raise HTTPException(
            400, "Check the installed dataset and its checksum."
        ) from error
