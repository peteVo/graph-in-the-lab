"""Portable inputs and scored examples for graph-level and edge-level learning."""

from typing import Literal, Self

from pydantic import Field, model_validator

from backend.graph import Graph, GraphModel
from backend.ml.baselines import ClassificationScore
from backend.ml.graph_tasks import GraphClass, Ranking
from backend.ml.tensors import MLPackages
from backend.ml.training_types import Epoch, Weight


class TaskRequest(GraphModel):
    model: Literal["autoencoder", "graph_classifier"]
    dataset: Literal["clustered", "cross_group"] | None
    split_seed: int = Field(ge=0, le=2**31 - 1)
    seed: int = Field(ge=0, le=2**31 - 1)
    epochs: int = Field(ge=1, le=150)

    @model_validator(mode="after")
    def check_dataset(self) -> Self:
        if (self.model == "autoencoder") != (self.dataset is not None):
            raise ValueError("Select a block graph only for the link task.")
        return self


class Candidate(GraphModel):
    source: str
    target: str
    present: bool
    score: float
    common: int
    jaccard: float


class LinkScores(GraphModel):
    autoencoder: Ranking
    common: Ranking
    jaccard: Ranking
    candidates: list[Candidate]


class LinkReport(GraphModel):
    method: Literal["gcn-autoencoder-1"] = "gcn-autoencoder-1"
    graph: Graph
    validation: LinkScores
    test: LinkScores
    training_negatives: list[tuple[str, str]]


class Prediction(GraphModel):
    graph: Graph
    actual: GraphClass
    predicted: GraphClass
    confidence: float


class GraphScores(GraphModel):
    pooled: ClassificationScore
    majority: ClassificationScore
    degree: ClassificationScore
    predictions: list[Prediction]


class PooledReport(GraphModel):
    method: Literal["pooled-gcn-1"] = "pooled-gcn-1"
    training_ids: list[str]
    validation: GraphScores
    test: GraphScores


class TaskReport(GraphModel):
    request: TaskRequest
    input_sha256: str
    history: list[Epoch]
    best_epoch: int
    checkpoint: dict[str, Weight]
    result: LinkReport | PooledReport
    packages: MLPackages
    python_version: str
    networkx_version: str
