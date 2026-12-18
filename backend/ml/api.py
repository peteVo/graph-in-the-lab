from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request

from backend.ml.baselines import BaselineReport, baselines
from backend.ml.causal import CausalReport, CausalRequest, analyze
from backend.ml.datasets import DatasetRequest
from backend.ml.embeddings import EmbeddingReport, EmbeddingRequest, embed
from backend.ml.jobs import JobRequest, TrainingJob
from backend.ml.navigation import NavigationReport, NavigationRequest, navigate
from backend.ml.tensors import MLPackages, packages
from backend.ml.worker import Busy, TrainingWorker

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


@router.post("/embeddings", operation_id="compareEmbeddings", max_body_size=2048)
def embeddings(request: EmbeddingRequest) -> EmbeddingReport:
    try:
        return embed(request)
    except (OSError, ValueError) as error:
        raise HTTPException(
            400, "Check the dataset, cluster count and seed."
        ) from error


def training_worker(request: Request) -> TrainingWorker:
    worker: TrainingWorker = request.app.state.training
    return worker


Worker = Annotated[TrainingWorker, Depends(training_worker)]


@router.get("/training", operation_id="getTraining")
def current(worker: Worker) -> TrainingJob | None:
    return worker.current()


@router.post(
    "/training", operation_id="startTraining", status_code=202, max_body_size=2048
)
def start(body: JobRequest, worker: Worker) -> TrainingJob:
    installed = packages()
    if not installed.torch or not installed.pyg:
        raise HTTPException(
            503, "Install the optional ML packages to train a classifier."
        )
    try:
        return worker.start(body)
    except Busy as error:
        raise HTTPException(409, str(error)) from error
    except OSError as error:
        raise HTTPException(503, "Could not start the training process.") from error


@router.delete("/training/{job_id}", operation_id="cancelTraining")
def cancel(job_id: UUID, worker: Worker) -> TrainingJob:
    try:
        return worker.cancel(str(job_id))
    except Busy as error:
        raise HTTPException(409, str(error)) from error


@router.post("/navigation", operation_id="learnNavigation", max_body_size=2048)
def navigation(body: NavigationRequest) -> NavigationReport:
    return navigate(body)


@router.post("/causal", operation_id="studyCausalGraph", max_body_size=8192)
def causal(body: CausalRequest) -> CausalReport:
    return analyze(body)
