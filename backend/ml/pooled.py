"""Whole-graph classification with disjoint batches and global mean pooling."""

import json
from collections import Counter
from collections.abc import Callable
from dataclasses import asdict
from hashlib import sha256
from importlib import import_module
from typing import Any, Literal

from backend.graph import Edge, Graph, Node
from backend.ml.baselines import evaluate
from backend.ml.datasets import Split
from backend.ml.graph_tasks import GraphClass, GraphExample, graph_examples
from backend.ml.task_training import optimize
from backend.ml.task_types import (
    GraphScores,
    PooledReport,
    Prediction,
    TaskReport,
    TaskRequest,
)
from backend.ml.training_types import Epoch


def _graph(
    example: GraphExample, guess: GraphClass, confidence: float, request: TaskRequest
) -> Graph:
    return Graph(
        name=example.id + " · " + example.family,
        nodes=[Node(id=f"n{i}") for i in range(16)],
        edges=[
            Edge(id=f"e{i}.{j}", source=f"n{i}", target=f"n{j}")
            for i, j in example.pairs
        ],
        attributes={
            "model": "pooled-gcn-1",
            "settings": request.model_dump_json(),
            "split": example.split,
            "actual": example.family,
            "prediction": guess,
            "confidence": confidence,
        },
    ).canonical_copy()


def fit_graphs(request: TaskRequest, progress: Callable[[Epoch], None]) -> TaskReport:
    torch = import_module("torch")
    nn = import_module("torch_geometric.nn")
    torch.set_num_threads(1)
    torch.manual_seed(request.seed)
    data = graph_examples(request.split_seed)
    digest = sha256(
        json.dumps([asdict(g) for g in data], sort_keys=True).encode()
    ).hexdigest()
    model = torch.nn.ModuleList(
        [nn.GCNConv(1, 16), nn.GCNConv(16, 16), torch.nn.Linear(16, 2)]
    )
    classes: list[GraphClass] = ["hub", "matching"]
    groups: dict[Split, list[GraphExample]] = {
        "train": [],
        "validation": [],
        "test": [],
    }
    for graph in data:
        groups[graph.split].append(graph)

    def batch(part: Split) -> tuple[Any, Any, Any, Any]:
        examples = groups[part]
        edges = [
            (index * 16 + u, index * 16 + v)
            for index, g in enumerate(examples)
            for i, j in g.pairs
            for u, v in ((i, j), (j, i))
        ]
        edge_index = torch.tensor(edges, dtype=torch.long).t().contiguous()
        x = (
            torch.bincount(edge_index[0], minlength=16 * len(examples))
            .float()
            .reshape(-1, 1)
            / 15
        )
        membership = torch.arange(len(examples)).repeat_interleave(16)
        target = torch.tensor(
            [classes.index(g.family) for g in examples], dtype=torch.long
        )
        return x, edge_index, membership, target

    def forward(tensors: tuple[Any, Any, Any, Any]) -> Any:
        x, edges, membership, _ = tensors
        h = model[1](model[0](x, edges).relu(), edges).relu()
        return model[2](nn.global_mean_pool(h, membership))

    batches = {"train": batch("train"), "validation": batch("validation")}

    def loss(part: Literal["train", "validation"]) -> Any:
        return torch.nn.functional.cross_entropy(
            forward(batches[part]), batches[part][3]
        )

    def score(part: Literal["validation", "test"]) -> GraphScores:
        probabilities = forward(batch(part)).softmax(dim=1)
        values, indices = probabilities.max(dim=1)
        predictions = []
        actual: list[str] = []
        guesses: list[str] = []
        degree = []
        for g, index, confidence in zip(
            groups[part], indices.tolist(), values.tolist(), strict=True
        ):
            guess = classes[index]
            actual.append(g.family)
            guesses.append(guess)
            counts = Counter(i for pair in g.pairs for i in pair)
            degree.append("hub" if max(counts.values()) > 3 else "matching")
            predictions.append(
                Prediction(
                    graph=_graph(g, guess, confidence, request),
                    actual=g.family,
                    predicted=guess,
                    confidence=confidence,
                )
            )
        return GraphScores(
            pooled=evaluate(actual, guesses, list(classes)),
            majority=evaluate(actual, ["hub"] * len(actual), list(classes)),
            degree=evaluate(actual, degree, list(classes)),
            predictions=predictions,
        )

    def results() -> PooledReport:
        return PooledReport(
            training_ids=[g.id for g in groups["train"]],
            validation=score("validation"),
            test=score("test"),
        )

    return optimize(request, progress, digest, model, loss, results)
