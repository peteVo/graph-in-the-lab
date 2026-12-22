"""Independent CSV references for the offline Iris and Wine guided projects."""

import csv
import hashlib
import random
import statistics
from collections import Counter
from pathlib import Path
from typing import Any, cast

import pytest
from httpx import AsyncClient

DATA = Path(__file__).parents[1] / "backend/ml/data"
IRIS_SHA = "36f668d1cbc29a8c2c1128c5d2f0d400fa04ed4dc62d12246f44ce9360360cc0"
WINE_SHA = "6be6b1203f3d51df0b553a70e57b8a723cd405683958204f96d23d7cd6aea659"


def table(filename: str, target_first: bool = False) -> list[tuple[list[float], str]]:
    rows: list[tuple[list[float], str]] = []
    with (DATA / filename).open(newline="", encoding="ascii") as handle:
        for fields in csv.reader(handle):
            if not fields:
                continue
            label = f"Cultivar {fields.pop(0)}" if target_first else fields.pop()
            rows.append(([float(value) for value in fields], label))
    return rows


def independent_wine_reference() -> tuple[
    list[tuple[list[float], str]], list[str], dict[str, dict[str, str]]
]:
    rows = table("wine.data", target_first=True)
    groups: dict[tuple[float, ...], list[int]] = {}
    for index, (features, _) in enumerate(rows):
        groups.setdefault(tuple(features), []).append(index)
    by_label: dict[str, list[list[int]]] = {}
    for indices in groups.values():
        label = rows[indices[0]][1]
        by_label.setdefault(label, []).append(indices)

    split = ["test"] * len(rows)
    rng = random.Random(7)
    for label in sorted(by_label):
        members = by_label[label]
        rng.shuffle(members)
        train_count = 3 * len(members) // 5
        validation_count = len(members) // 5
        for index, duplicate_group in enumerate(
            members[: train_count + validation_count]
        ):
            part = "train" if index < train_count else "validation"
            for row_index in duplicate_group:
                split[row_index] = part

    train_ids = [index for index, part in enumerate(split) if part == "train"]
    means = [
        statistics.mean(rows[index][0][feature] for index in train_ids)
        for feature in range(13)
    ]
    scales = [
        statistics.pstdev(rows[index][0][feature] for index in train_ids) or 1
        for feature in range(13)
    ]
    standardized = [
        [(value - means[feature]) / scales[feature] for feature, value in enumerate(x)]
        for x, _ in rows
    ]
    neighbor_order = list(range(len(rows)))
    random.Random(7 ^ 0xB17).shuffle(neighbor_order)
    eligible = [index for index in neighbor_order if split[index] == "train"]
    pairs: set[tuple[int, int]] = set()
    for index, features in enumerate(standardized):
        nearest = sorted(
            (other for other in eligible if other != index),
            key=lambda other: sum(
                (features[feature] - standardized[other][feature]) ** 2
                for feature in range(13)
            ),
        )
        for other in nearest[:5]:
            pairs.add((min(index, other), max(index, other)))

    labels = sorted({rows[index][1] for index in train_ids})
    majority = min(
        labels,
        key=lambda label: (-sum(rows[index][1] == label for index in train_ids), label),
    )
    centers = {
        label: [
            statistics.mean(
                standardized[index][feature]
                for index in train_ids
                if rows[index][1] == label
            )
            for feature in range(13)
        ]
        for label in labels
    }
    votes: dict[int, list[str]] = {
        index: [] for index, part in enumerate(split) if part != "train"
    }
    for left, right in pairs:
        if split[left] == "train" and split[right] != "train":
            votes[right].append(rows[left][1])
        if split[right] == "train" and split[left] != "train":
            votes[left].append(rows[right][1])

    predictions: dict[str, dict[str, str]] = {
        "majority": {},
        "centroid": {},
        "neighbor_vote": {},
    }
    for index, part in enumerate(split):
        if part == "train":
            continue
        node_id = f"n{index:03}"
        predictions["majority"][node_id] = majority
        predictions["centroid"][node_id] = min(
            labels,
            key=lambda label: sum(
                (centers[label][feature] - standardized[index][feature]) ** 2
                for feature in range(13)
            ),
        )
        if votes[index]:
            predictions["neighbor_vote"][node_id] = min(
                set(votes[index]),
                key=lambda label: (-votes[index].count(label), label),
            )
        else:
            predictions["neighbor_vote"][node_id] = majority
    return rows, split, predictions


@pytest.mark.anyio
async def test_iris_report_preserves_source_and_descriptive_references(
    api_client: AsyncClient,
) -> None:
    raw = (DATA / "bezdekIris.data").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == IRIS_SHA
    response = await api_client.post(
        "/api/ml/baselines",
        json={"dataset": "iris", "protocol": "inductive", "seed": 7},
    )
    assert response.status_code == 200
    report = cast(dict[str, Any], response.json())
    graph = report["graph"]
    attributes = graph["attributes"]
    assert attributes["source_hash"] == IRIS_SHA
    assert attributes["license"].startswith("CC BY 4.0")
    assert "Fisher" in attributes["credit"] and "UCI" in attributes["credit"]
    names = report["measurements"]
    assert names == ["sepal_length", "sepal_width", "petal_length", "petal_width"]
    rows = table("bezdekIris.data")
    nodes = graph["nodes"]
    assert Counter(node["attributes"]["target"] for node in nodes) == {
        "Iris-setosa": 50,
        "Iris-versicolor": 50,
        "Iris-virginica": 50,
    }
    expected = {
        "Iris-setosa": (
            [5.006, 3.428, 1.462, 0.246],
            [(4.3, 5.8), (2.3, 4.4), (1.0, 1.9), (0.1, 0.6)],
        ),
        "Iris-versicolor": (
            [5.936, 2.770, 4.260, 1.326],
            [(4.9, 7.0), (2.0, 3.4), (3.0, 5.1), (1.0, 1.8)],
        ),
        "Iris-virginica": (
            [6.588, 2.974, 5.552, 2.026],
            [(4.9, 7.9), (2.2, 3.8), (4.5, 6.9), (1.4, 2.5)],
        ),
    }
    for species, (means, ranges) in expected.items():
        source_rows = [features for features, label in rows if label == species]
        exported = [node for node in nodes if node["attributes"]["target"] == species]
        for feature, name in enumerate(names):
            values = [features[feature] for features in source_rows]
            assert round(statistics.mean(values), 3) == means[feature]
            assert (min(values), max(values)) == ranges[feature]
            assert (
                round(statistics.mean(node["attributes"][name] for node in exported), 3)
                == means[feature]
            )

    petal = [
        (node["attributes"]["target"], node["attributes"]["petal_length"])
        for node in nodes
    ]
    expected_petal = {
        "Iris-setosa": (50, 1.462, 1.0, 1.9),
        "Iris-versicolor": (50, 4.26, 3.0, 5.1),
        "Iris-virginica": (50, 5.552, 4.5, 6.9),
    }
    for species, (count, mean, minimum, maximum) in expected_petal.items():
        values = [value for label, value in petal if label == species]
        assert len(values) == count
        assert statistics.mean(values) == pytest.approx(mean)
        assert min(values) == minimum
        assert max(values) == maximum


@pytest.mark.anyio
async def test_wine_report_matches_independent_split_predictions_and_scores(
    api_client: AsyncClient,
) -> None:
    raw = (DATA / "wine.data").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == WINE_SHA
    rows, split, predictions = independent_wine_reference()
    response = await api_client.post(
        "/api/ml/baselines",
        json={"dataset": "wine", "protocol": "inductive", "seed": 7},
    )
    assert response.status_code == 200
    report = cast(dict[str, Any], response.json())
    graph = report["graph"]
    attributes = graph["attributes"]
    assert attributes["source_hash"] == WINE_SHA
    assert attributes["license"].startswith("CC BY 4.0")
    assert "Aeberhard" in attributes["credit"] and "UCI" in attributes["credit"]
    assert report["counts"] == {"train": 105, "validation": 34, "test": 39}
    assert report["fit_nodes"] == 105 and report["fit_edges"] == 379
    assert [node["attributes"]["split"] for node in graph["nodes"]] == split
    by_method = {baseline["method"]: baseline for baseline in report["baselines"]}
    for method in ("majority", "centroid", "neighbor_vote"):
        assert by_method[method]["predictions"] == predictions[method]

    expected = {
        "majority": (
            (0.4118, 0.1944, [[0, 11, 0], [0, 14, 0], [0, 9, 0]]),
            (0.3846, 0.1852, [[0, 13, 0], [0, 15, 0], [0, 11, 0]]),
        ),
        "centroid": (
            (0.9412, 0.9428, [[10, 1, 0], [0, 13, 1], [0, 0, 9]]),
            (1.0, 1.0, [[13, 0, 0], [0, 15, 0], [0, 0, 11]]),
        ),
        "neighbor_vote": (
            (0.9706, 0.9701, [[11, 0, 0], [0, 13, 1], [0, 0, 9]]),
            (1.0, 1.0, [[13, 0, 0], [0, 15, 0], [0, 0, 11]]),
        ),
    }
    for method, (validation, test) in expected.items():
        for part, (accuracy, macro_f1, confusion) in zip(
            ("validation", "test"), (validation, test), strict=True
        ):
            score = by_method[method][part]
            expected_count = 34 if part == "validation" else 39
            assert score["count"] == expected_count
            assert score["accuracy"] == pytest.approx(accuracy, abs=0.00005)
            assert score["macro_f1"] == pytest.approx(macro_f1, abs=0.00005)
            assert score["confusion"] == confusion


def test_vermont_export_reference_distances() -> None:
    import json
    from collections import deque

    from scripts.prepare_counties import SOURCE

    raw = (Path(__file__).parents[1] / "apps/web/src/editor/vermont.json").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == (
        "26d24b4605ffb2880488ba2e9da54fe132fdbd3b76fb2d80c5a7d662e89a4622"
    )
    data = json.loads(raw)
    assert data["source_hash"] == SOURCE
    neighbors: dict[str, set[str]] = {k: set() for k in data["counties"]}
    assert len(neighbors) == 14 and len(data["edges"]) == 27
    for a, b in data["edges"]:
        assert a < b and b not in neighbors[a]
        neighbors[a].add(b)
        neighbors[b].add(a)
    totals: Counter[int] = Counter()
    for start in neighbors:
        distances = {start: 0}
        queue = deque([start])
        while queue:
            node = queue.popleft()
            for other in neighbors[node] - distances.keys():
                distances[other] = distances[node] + 1
                queue.append(other)
        if start == "50003":
            assert distances["50009"] == 4
        totals.update(distance for distance in distances.values() if distance)
    assert totals == {1: 54, 2: 60, 3: 44, 4: 24}
    assert sum(length * count for length, count in totals.items()) == 402
