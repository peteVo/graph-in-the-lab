import sqlite3
from contextlib import closing
from pathlib import Path
from time import monotonic, sleep
from typing import Literal
from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.ml.baselines import baselines
from backend.ml.datasets import DatasetRequest, Protocol, prepare
from backend.ml.tensors import MLPackages, packages
from backend.ml.training import messages, train
from backend.ml.training_types import Epoch, TrainingReport, TrainingRequest
from backend.project_models import graph_digest

optional = pytest.mark.skipif(
    not (packages().torch and packages().pyg), reason="Optional ML environment required"
)
url = "/api/ml/training"


def spec(
    model: Literal["sage", "gcn"] = "sage", protocol: Protocol = "inductive"
) -> TrainingRequest:
    return TrainingRequest(
        source=DatasetRequest(dataset="clustered", protocol=protocol, seed=7),
        model=model,
        epochs=80,
        hidden=16,
        learning_rate=0.01,
        seed=42,
    )


def test_protocol_directions() -> None:
    for protocol in ("inductive", "transductive"):
        data = prepare(spec(protocol=protocol).source)
        for part in ("validation", "test"):
            incoming = messages(data, part)
            assert all(i != j for i, j in incoming)
            for i, j in data.pairs:
                for u, v in [(i, j), (j, i)]:
                    allowed = protocol == "transductive" or (
                        data.split[u] == "train" and data.split[v] != "test"
                        if part == "validation"
                        else data.split[u] == "train" and data.split[v] != "validation"
                    )
                    assert ((u, v) in incoming) == allowed


def test_training_limits_and_core_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "backend.ml.api.packages", lambda: MLPackages(torch=None, pyg=None)
    )
    with TestClient(create_app()) as api:
        body = spec().model_dump()
        assert api.get(url).json() is None
        assert api.post(url, json=body).status_code == 503
        assert api.delete(f"{url}/{uuid4()}").status_code == 409
        for key, value in [
            ("epochs", 301),
            ("hidden", 3),
            ("learning_rate", 0),
            ("seed", -1),
            ("device", "tpu"),
            ("model", "custom"),
            ("weights", {}),
        ]:
            assert api.post(url, json={**body, key: value}).status_code == 422


def verify_checkpoint(report: TrainingReport) -> None:
    """Reconstruct logits using dense NumPy independently of PyG."""
    data = prepare(report.request.source)
    weights = {
        name: np.reshape(tensor.values, tensor.shape)
        for name, tensor in report.checkpoint.items()
    }
    for part in ("validation", "test"):
        ids = data.indices(part)
        x = np.array(data.standardized)
        a = np.zeros((len(data.split), len(data.split)))
        for i, j in data.pairs:
            if data.request.protocol == "transductive":
                a[i, j] = a[j, i] = 1
            else:
                if data.split[i] == "train" and data.split[j] in ("train", part):
                    a[j, i] = 1
                if data.split[j] == "train" and data.split[i] in ("train", part):
                    a[i, j] = 1
        if report.request.model == "gcn":
            np.fill_diagonal(a, 1)
            d = a.sum(axis=1)
            a /= np.sqrt(np.outer(d, d))
        else:
            a /= np.maximum(a.sum(axis=1, keepdims=True), 1)
        for layer in ("0.", "1."):
            if report.request.model == "gcn":
                x = a @ x @ weights[layer + "lin.weight"].T + weights[layer + "bias"]
            else:
                x = (
                    a @ x @ weights[layer + "lin_l.weight"].T
                    + x @ weights[layer + "lin_r.weight"].T
                    + weights[layer + "lin_l.bias"]
                )
            if layer == "0.":
                x = np.maximum(x, 0.0)
        logits = x[ids]
        probabilities = np.exp(logits - logits.max(axis=1, keepdims=True))
        probabilities /= probabilities.sum(axis=1, keepdims=True)
        matrix = np.zeros((3, 3), dtype=int)
        losses = []
        for i, row in zip(ids, probabilities, strict=True):
            actual = report.classes.index(data.data.rows[i].target)
            guess = int(row.argmax())
            matrix[actual, guess] += 1
            losses.append(-np.log(row[actual]))
            attributes = report.graph.nodes[i].attributes
            assert attributes["prediction"] == report.classes[guess]
            assert attributes["confidence"] == pytest.approx(row[guess], abs=2e-6)
        score = report.validation if part == "validation" else report.test
        assert matrix.tolist() == score.confusion
        assert score.accuracy == pytest.approx(np.trace(matrix) / len(ids))
        if part == "validation":
            assert np.mean(losses) == pytest.approx(
                report.history[report.best_epoch - 1].validation, abs=2e-6
            )


@optional
@pytest.mark.parametrize(
    ("model", "protocol"),
    [
        ("sage", "inductive"),
        ("gcn", "inductive"),
        ("gcn", "transductive"),
        ("sage", "transductive"),
    ],
)
def test_checkpoint_and_evaluation(
    model: Literal["sage", "gcn"], protocol: Protocol
) -> None:
    request = spec(model, protocol)
    epochs: list[Epoch] = []
    result = train(request, epochs.append)
    assert result.history == epochs and len(epochs) == 80
    assert result.best_epoch == min(epochs, key=lambda e: e.validation).epoch
    assert epochs[-1].train < epochs[0].train
    assert result.baselines == baselines(request.source).baselines
    assert result.graph_sha256 == graph_digest(result.graph)
    assert all(
        "prediction" not in n.attributes
        for n in result.graph.nodes
        if n.attributes["split"] == "train"
    )
    verify_checkpoint(result)
    if model == "sage" and protocol == "inductive":
        assert result.best_epoch < request.epochs
        assert train(request, lambda _: None) == result


@optional
def test_worker_cancel_restart_and_integrity(tmp_path: Path) -> None:
    db_path = tmp_path / "ml.sqlite3"
    body = spec().model_dump()
    with TestClient(create_app(db_path)) as api:
        run = api.post(url, json=body)
        assert run.status_code == 202
        assert api.post(url, json=body).status_code == 409
        assert api.delete(f"{url}/{uuid4()}").status_code == 409
        deadline = monotonic() + 90
        while (job := api.get(url).json())["status"] == "running":
            assert monotonic() < deadline
            sleep(0.1)
        assert job["status"] == "completed", job["issue"]
        assert job["latest"]["epoch"] == 80
        verify_checkpoint(TrainingReport.model_validate(job["report"]))
        another = api.post(url, json=body).json()
        cancelled = api.delete(url + "/" + another["id"]).json()
        assert cancelled["status"] == "cancelled" and cancelled["report"] is None
    with TestClient(create_app(db_path)) as api:
        assert api.get(url).json() == job
    with closing(sqlite3.connect(db_path)) as db, db:
        db.execute("UPDATE latest_training SET digest='invalid'")
    with TestClient(create_app(db_path)) as api:
        assert api.get(url).status_code == 503


@optional
def test_inductive_test_values_do_not_select_checkpoint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    request = spec("gcn").model_copy(update={"epochs": 8})
    before = train(request, lambda _: None)
    changed = prepare(request.source)
    for i in changed.indices("test"):
        changed.standardized[i] = [100.0] * len(changed.standardized[i])
        changed.data.rows[i].target = before.classes[0]
    monkeypatch.setattr("backend.ml.training.prepare", lambda _: changed)
    after = train(request, lambda _: None)
    assert before.test != after.test
    assert before.validation == after.validation
    assert before.history == after.history
    assert before.checkpoint == after.checkpoint
