from typing import Literal

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.ml.datasets import load_dataset
from backend.ml.jobs import reports
from backend.ml.links import fit_links
from backend.ml.pooled import fit_graphs
from backend.ml.task_types import LinkReport, PooledReport, TaskRequest
from backend.ml.tensors import packages

optional = pytest.mark.skipif(
    not (packages().torch and packages().pyg), reason="Optional ML environment required"
)


def test_graph_task_contract() -> None:
    with TestClient(create_app()) as api:
        body = dict(
            model="autoencoder", dataset="iris", split_seed=7, seed=42, epochs=80
        )
        invalid: list[dict[str, object]] = [
            {},
            {"dataset": None},
            {"model": "graph_classifier", "dataset": "clustered"},
            {"dataset": "clustered", "epochs": 151},
        ]
        for override in invalid:
            assert (
                api.post("/api/ml/training", json={**body, **override}).status_code
                == 422
            )


@optional
@pytest.mark.parametrize("dataset", ["clustered", "cross_group"])
def test_train_edges_only(dataset: Literal["clustered", "cross_group"]) -> None:
    spec = TaskRequest(
        model="autoencoder", dataset=dataset, split_seed=7, seed=42, epochs=25
    )
    report = fit_links(spec, lambda _: None)
    assert report == fit_links(spec, lambda _: None)
    assert reports.validate_json(report.model_dump_json()) == report
    result = report.result
    assert isinstance(result, LinkReport)
    assert result.graph == result.graph.canonical_copy()
    data = load_dataset(dataset)
    assert data.pairs
    assert report.input_sha256 == data.source_hash
    ids = {row.id: i for i, row in enumerate(data.rows)}
    training = {(ids[e.source], ids[e.target]) for e in result.graph.edges}
    assert len(training) == len(result.graph.edges)
    positives = set(training)
    negatives = {(ids[i], ids[j]) for i, j in result.training_negatives}
    assert len(negatives) == len(training)
    # Independent dense reconstruction using only the reported train adjacency.
    a = np.eye(len(ids))
    for i, j in training:
        a[i, j] = a[j, i] = 1.0
    degree = a.sum(axis=1)
    a /= np.sqrt(np.outer(degree, degree))
    z = np.array([row.features for row in data.rows])
    weights = {
        name: np.reshape(t.values, t.shape) for name, t in report.checkpoint.items()
    }
    for layer in ("0.", "1."):
        z = a @ z @ weights[layer + "lin.weight"].T + weights[layer + "bias"]
        if layer == "0.":
            z = np.maximum(z, 0)
    np.testing.assert_allclose(
        z,
        np.asarray(
            [
                [n.attributes[f"latent_{k}"] for k in range(1, 9)]
                for n in result.graph.nodes
            ],
            dtype=np.float64,
        ),
        atol=2e-6,
    )
    for split in [result.validation, result.test]:
        for row in split.candidates:
            i, j = ids[row.source], ids[row.target]
            assert i < j and (i, j) not in positives | negatives
            (positives if row.present else negatives).add((i, j))
            assert row.score == pytest.approx(1 / (1 + np.exp(-z[i] @ z[j])), abs=2e-6)
            assert row.common == sum(
                a[i, k] > 0 and a[j, k] > 0 for k in range(len(ids))
            )
    assert positives == set(data.pairs)
    assert len(negatives) == len(positives)


@optional
def test_graph_classifier_and_baselines() -> None:
    spec = TaskRequest(
        model="graph_classifier", dataset=None, split_seed=7, seed=42, epochs=80
    )
    report = fit_graphs(spec, lambda _: None)
    assert reports.validate_json(report.model_dump_json()) == report
    assert report == fit_graphs(spec, lambda _: None)
    result = report.result
    assert isinstance(result, PooledReport)
    assert report.best_epoch == min(report.history, key=lambda r: r.validation).epoch
    assert report.history[-1].train < report.history[0].train
    assert len(result.training_ids) == 36
    for name, part in [("validation", result.validation), ("test", result.test)]:
        assert part.majority.accuracy == 0.5
        assert part.degree.accuracy == 1.0
        assert part.pooled.count == len(part.predictions) == 12
        assert (
            part.pooled.accuracy
            == sum(p.actual == p.predicted for p in part.predictions) / 12
        )
        for row in part.predictions:
            assert 0.5 <= row.confidence <= 1
            assert row.graph == row.graph.canonical_copy()
            assert row.graph.attributes["split"] == name
            assert row.graph.name.split(" ")[0] not in result.training_ids
