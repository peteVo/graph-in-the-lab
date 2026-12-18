"""Portable, data-only node classification results."""

from typing import Literal

from pydantic import Field

from backend.graph import Graph, GraphModel
from backend.ml.baselines import Baseline, ClassificationScore
from backend.ml.datasets import DatasetRequest
from backend.ml.tensors import MLPackages


class TrainingRequest(GraphModel):
    source: DatasetRequest
    model: Literal["gcn", "sage"]
    device: Literal["cpu", "cuda"] = "cpu"
    seed: int = Field(ge=0, le=2**31 - 1)
    epochs: int = Field(ge=1, le=300)
    hidden: int = Field(ge=4, le=64)
    learning_rate: float = Field(ge=0.0001, le=0.1)


class Epoch(GraphModel):
    epoch: int
    train: float
    validation: float


class Weight(GraphModel):
    shape: list[int]
    values: list[float]


class TrainingReport(GraphModel):
    request: TrainingRequest
    graph: Graph
    input_sha256: str
    graph_sha256: str
    classes: list[str]
    measurements: list[str]
    mean: list[float]
    scale: list[float]
    baselines: list[Baseline]
    history: list[Epoch]
    best_epoch: int
    checkpoint: dict[str, Weight]
    validation: ClassificationScore
    test: ClassificationScore
    packages: MLPackages
    python_version: str
    numpy_version: str


class TrainingJob(GraphModel):
    id: str
    request: TrainingRequest
    status: Literal["running", "completed", "cancelled", "failed"]
    latest: Epoch | None = None
    issue: str | None = None
    report: TrainingReport | None = None
