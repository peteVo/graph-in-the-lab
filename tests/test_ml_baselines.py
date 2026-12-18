from importlib.metadata import PackageNotFoundError
from typing import get_args

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app import create_app
from backend.ml.baselines import baselines, evaluate, predict
from backend.ml.datasets import (
    Dataset,
    DatasetName,
    DatasetRequest,
    Observation,
    Protocol,
    assign_splits,
    load_dataset,
    prepare,
)
from backend.ml.tensors import MLUnavailable, packages, training_tensors
from backend.project_models import graph_digest


def spec(
    name: DatasetName = "clustered", protocol: Protocol = "inductive", seed: int = 7
) -> DatasetRequest:
    return DatasetRequest(dataset=name, protocol=protocol, seed=seed)


@pytest.mark.parametrize("name", get_args(DatasetName))
@pytest.mark.parametrize("protocol", get_args(Protocol))
def test_split_boundaries_and_masked_predictions(
    name: DatasetName, protocol: Protocol
) -> None:
    request = spec(name, protocol)
    data = prepare(request)
    assert prepare(request) == data
    assert prepare(spec(name, protocol, 8)).split != data.split
    labels = {r.target for r in data.data.rows}
    assert len(labels) == 3
    seen: dict[tuple[float, ...], str] = {}
    for i, row in enumerate(data.data.rows):
        assert seen.setdefault(tuple(row.features), data.split[i]) == data.split[i]
    for part in ("train", "validation", "test"):
        assert {
            r.target
            for r, s in zip(data.data.rows, data.split, strict=True)
            if s == part
        } == labels
    fit, edges = data.training_graph()
    train = set(data.indices("train"))
    if protocol == "inductive":
        assert set(fit) == train
        assert all(u in train and v in train for u, v in edges)
        assert all(u in train or v in train for u, v in data.pairs)
    else:
        assert len(fit) == len(data.split) and data.pairs == edges
    learned = np.array(data.standardized)[sorted(train)]
    assert np.allclose(learned.mean(axis=0), 0, atol=1e-12)
    assert np.allclose(learned.std(axis=0), 1, atol=1e-12)
    guesses = predict(data)
    for i, row in enumerate(data.data.rows):
        if i not in train:
            row.target = "unknown"
    assert predict(data) == guesses
    assert all(set(m) == set(range(len(data.split))) - train for m in guesses.values())


def test_inductive_holdout_cannot_change_training_fit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    query = spec("wine")
    before = prepare(query)
    changed = load_dataset("wine")
    for idx in before.indices("test"):
        changed.rows[idx].features[0] += 1000
    monkeypatch.setattr("backend.ml.datasets.load_dataset", lambda _: changed)
    after = prepare(query)
    assert before.split == after.split
    assert before.training_graph() == after.training_graph()
    assert before.mean == after.mean and before.scale == after.scale
    assert before.pairs != after.pairs
    for i in before.indices("validation"):
        assert predict(before)["neighbor_vote"][i] == predict(after)["neighbor_vote"][i]


def test_constant_feature_and_duplicate_validation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    data = load_dataset("iris")
    assert (
        len(data.rows) == 150 and len(set(tuple(r.features) for r in data.rows)) < 150
    )
    for row in data.rows:
        row.features.append(5.0)
    data.measurements.append("constant")
    monkeypatch.setattr("backend.ml.datasets.load_dataset", lambda _: data)
    result = prepare(spec("iris"))
    assert result.scale[-1] == 1 and all(r[-1] == 0 for r in result.standardized)
    data.rows[-1].features = data.rows[0].features.copy()
    with pytest.raises(ValueError, match="Conflicting"):
        assign_splits(data.rows, 1)
    with pytest.raises(ValueError, match="five"):
        assign_splits(data.rows[:4], 1)
    with pytest.raises(ValidationError):
        Observation(id="a", features=[float("nan")], target="class")
    raw = data.model_dump()
    raw["rows"][0]["features"].pop()
    with pytest.raises(ValidationError, match="measurement"):
        Dataset.model_validate(raw)


def test_ties_fallback_scores_and_baseline_contrast() -> None:
    data = prepare(spec())
    data.pairs = []
    methods = predict(data)
    assert set(methods["majority"].values()) == {"Group 1"}
    assert methods["majority"] == methods["neighbor_vote"]
    score = evaluate(["a", "a", "b", "b"], ["a", "b", "b", "b"], ["a", "b", "c"])
    assert score.confusion == [[1, 1, 0], [0, 2, 0], [0, 0, 0]]
    assert score.accuracy == 0.75
    assert score.macro_f1 == pytest.approx((2 / 3 + 4 / 5) / 3)
    clustered = baselines(spec())
    cross = baselines(spec("cross_group"))
    assert clustered.baselines[2] == cross.baselines[2]
    assert (
        clustered.baselines[1].validation.accuracy
        > cross.baselines[1].validation.accuracy
    )
    assert clustered.graph_sha256 == graph_digest(clustered.graph)


def test_missing_packages_still_allow_local_baselines(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def missing(name: str) -> None:
        raise PackageNotFoundError(name)

    monkeypatch.setattr("backend.ml.tensors.version", missing)
    monkeypatch.setattr("backend.ml.tensors.import_module", missing)
    assert packages().torch is None
    with pytest.raises(MLUnavailable):
        training_tensors(prepare(spec()))
    with TestClient(create_app()) as client:
        assert client.get("/api/ml/packages").json() == {"torch": None, "pyg": None}
        request = spec("wine").model_dump()
        result = client.post("/api/ml/baselines", json=request)
        assert result.status_code == 200
        report = result.json()
        assert report["fit_nodes"] == report["counts"]["train"] == 105
        assert (
            len(report["graph"]["nodes"]) == 178 and len(report["measurements"]) == 13
        )
        assert "CC BY 4.0" in report["graph"]["attributes"]["license"]
        for key, value in [
            ("seed", -1),
            ("dataset", "../bad"),
            ("protocol", "invalid"),
            ("url", "x"),
        ]:
            assert (
                client.post(
                    "/api/ml/baselines", json={**request, key: value}
                ).status_code
                == 422
            )
