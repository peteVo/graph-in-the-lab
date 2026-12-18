"""Fit on training labels only, then score each holdout independently."""

from collections import Counter
from platform import python_version
from typing import Literal

import numpy as np

from backend.graph import Graph, GraphModel
from backend.ml.datasets import DatasetRequest, PreparedData, Split, prepare
from backend.project_models import graph_digest

Method = Literal["majority", "neighbor_vote", "centroid"]


class ClassificationScore(GraphModel):
    count: int
    accuracy: float
    macro_f1: float
    confusion: list[list[int]]


class Baseline(GraphModel):
    method: Method
    validation: ClassificationScore
    test: ClassificationScore
    predictions: dict[str, str]


class BaselineReport(GraphModel):
    graph: Graph
    graph_sha256: str
    request: DatasetRequest
    classes: list[str]
    counts: dict[Split, int]
    fit_nodes: int
    fit_edges: int
    measurements: list[str]
    mean: list[float]
    scale: list[float]
    baselines: list[Baseline]
    python_version: str
    numpy_version: str


def evaluate(
    actual: list[str], predicted: list[str], classes: list[str]
) -> ClassificationScore:
    if not actual or not classes or len(classes) != len(set(classes)):
        raise ValueError("Expected observations and distinct class names.")
    matrix = [[0] * len(classes) for _ in classes]
    for truth, guess in zip(actual, predicted, strict=True):
        matrix[classes.index(truth)][classes.index(guess)] += 1
    f1 = []
    for i, row in enumerate(matrix):
        denominator = sum(row) + sum(r[i] for r in matrix)
        f1.append(2 * row[i] / denominator if denominator else 0.0)
    return ClassificationScore(
        count=len(actual),
        accuracy=sum(row[i] for i, row in enumerate(matrix)) / len(actual),
        macro_f1=sum(f1) / len(classes),
        confusion=matrix,
    )


def _vote(labels: list[str]) -> str:
    counts = Counter(labels)
    return min(counts, key=lambda label: (-counts[label], label))


def predict(data: PreparedData) -> dict[Method, dict[int, str]]:
    labels = {i: data.data.rows[i].target for i in data.indices("train")}
    majority = _vote(list(labels.values()))
    x = np.array(data.standardized)
    centers = {
        label: x[[i for i, y in labels.items() if y == label]].mean(axis=0)
        for label in sorted(set(labels.values()))
    }
    votes: list[list[str]] = [[] for _ in data.split]
    for i, j in data.pairs:
        if i in labels:
            votes[j].append(labels[i])
        if j in labels:
            votes[i].append(labels[j])
    predictions: dict[Method, dict[int, str]] = {
        "majority": {},
        "neighbor_vote": {},
        "centroid": {},
    }
    for i, part in enumerate(data.split):
        if part == "train":
            continue
        predictions["majority"][i] = majority
        predictions["neighbor_vote"][i] = _vote(votes[i]) if votes[i] else majority
        predictions["centroid"][i] = min(
            centers, key=lambda c: float(np.sum((centers[c] - x[i]) ** 2))
        )
    return predictions


def baselines(request: DatasetRequest) -> BaselineReport:
    data = prepare(request)
    graph = data.graph()
    nodes, edges = data.training_graph()
    rows = data.data.rows
    classes = sorted({rows[i].target for i in data.indices("train")})
    methods = []
    for method, guesses in predict(data).items():
        scores = {}
        for part in ("validation", "test"):
            idx = [i for i, s in enumerate(data.split) if s == part]
            scores[part] = evaluate(
                [rows[i].target for i in idx], [guesses[i] for i in idx], classes
            )
        methods.append(
            Baseline(
                method=method,
                validation=scores["validation"],
                test=scores["test"],
                predictions={rows[i].id: y for i, y in guesses.items()},
            )
        )
    return BaselineReport(
        graph=graph,
        graph_sha256=graph_digest(graph),
        request=request,
        classes=classes,
        counts=dict(Counter(data.split)),
        fit_nodes=len(nodes),
        fit_edges=len(edges),
        measurements=data.data.measurements,
        mean=data.mean,
        scale=data.scale,
        baselines=methods,
        python_version=python_version(),
        numpy_version=np.__version__,
    )
