from typing import get_args

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.graph import Graph
from backend.ml.datasets import DatasetName, DatasetRequest, Protocol, prepare
from backend.ml.embedding_math import (
    cluster,
    contexts,
    project,
    spectral,
    walk_embedding,
)
from backend.ml.embeddings import EmbeddingRequest, embed
from backend.project_models import graph_digest


def test_disjoint_cliques_and_isolate() -> None:
    adjacency = np.kron(np.eye(3), np.ones((4, 4)) - np.eye(4))
    padded = np.pad(adjacency, (0, 1)).astype(np.float64)
    counts = contexts(padded, 1, 1, 7)
    np.testing.assert_array_equal(counts, counts.T)
    assert counts.sum() == 12 * 8 * 2 * (15 + 14)
    assert not counts[:4, 4:].any() and not counts[:8, 8:].any()
    assert not counts[-1].any()
    assert not np.array_equal(counts, contexts(padded, 1, 1, 8))
    assert not np.array_equal(counts, contexts(padded, 4, 1, 7))
    for vectors in [spectral(padded, 3), walk_embedding(counts, 3)]:
        assert not vectors[-1].any()
        membership, inertia = cluster(vectors[:-1], 3, 7)
        np.testing.assert_array_equal(membership, np.repeat([1, 2, 3], 4))
        centers = vectors[:-1].reshape(3, 4, 3).mean(axis=1)
        assert inertia == pytest.approx(
            np.sum((vectors[:-1] - centers[membership - 1]) ** 2)
        )
    basis = spectral(padded, 3)[::4][:3]
    np.testing.assert_allclose(basis @ basis.T, np.eye(3), atol=1e-12)


def test_projection_variance_walk_bias_and_degeneracy() -> None:
    path = np.diag(np.ones(6), 1) + np.diag(np.ones(6), -1)
    assert np.trace(contexts(path, 1, 4, 7)) > np.trace(contexts(path, 1, 0.25, 7))
    axes = np.diag([3.0, 2.0, 1.0])
    points, retained = project(np.vstack((axes, -axes)) + 5)
    assert retained == pytest.approx(13 / 14)
    np.testing.assert_allclose(points.mean(axis=0), 0, atol=1e-12)
    np.testing.assert_allclose(np.sum(points**2, axis=1), [9, 4, 0] * 2, atol=1e-12)
    flat = np.ones((5, 3))
    assert project(flat)[1] is None
    with pytest.raises(ValueError, match="distinct"):
        cluster(flat, 2, 7)


@pytest.mark.parametrize("name", get_args(DatasetName))
@pytest.mark.parametrize("protocol", get_args(Protocol))
def test_embedding_graph_scope_and_export(
    name: DatasetName, protocol: Protocol
) -> None:
    source = DatasetRequest(dataset=name, protocol=protocol, seed=7)
    data = prepare(source)
    indices, pairs = data.training_graph()
    expected = {data.data.rows[i].id for i in indices}
    request = EmbeddingRequest(source=source, dimensions=4, clusters=3, p=1, q=1)
    report = embed(request)
    assert (
        -1 <= report.adjusted_rand <= 1
        and 0 <= report.normalized_mutual_information <= 1
    )
    assert len(report.input_sha256) == 64
    for result in [report.spectral, report.walk]:
        graph = Graph.model_validate_json(result.graph.model_dump_json())
        assert set(graph.positions) == {node.id for node in graph.nodes} == expected
        assert {(edge.source, edge.target) for edge in graph.edges} == {
            (data.data.rows[i].id, data.data.rows[j].id) for i, j in pairs
        }
        assert len(result.groups) == 3 and all(result.groups)
        assert sum(map(len, result.groups)) == len(indices)
        assert graph_digest(graph) == result.graph_sha256
        assert result.retained is not None and 0 < result.retained <= 1
        for node in graph.nodes:
            assert sum(k.startswith("component_") for k in node.attributes) == 4
            group = node.attributes["cluster"]
            assert isinstance(group, float) and node.id in result.groups[int(group) - 1]
            if protocol == "inductive":
                assert node.attributes["split"] == "train"


def test_api_seed_replay_and_bounds() -> None:
    body = dict(
        source=dict(dataset="clustered", protocol="inductive", seed=0),
        dimensions=3,
        clusters=3,
        p=0.25,
        q=4,
    )
    url = "/api/ml/embeddings"
    with TestClient(create_app()) as client:
        response = client.post(url, json=body)
        assert response.status_code == 200
        assert response.json() == client.post(url, json=body).json()
        for key, value in [
            ("p", 0),
            ("q", 5),
            ("clusters", 1),
            ("dimensions", 9),
            ("graph", {}),
        ]:
            assert client.post(url, json={**body, key: value}).status_code == 422
