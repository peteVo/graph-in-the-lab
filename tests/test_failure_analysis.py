from __future__ import annotations

from itertools import combinations, islice
from uuid import UUID

import pytest
from httpx import AsyncClient

from backend.failure_analysis import (
    FailureAnalysisError,
    FailureTarget,
    compute_failure_report,
)
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.project_models import graph_digest

pytestmark = pytest.mark.anyio


def bridge_graph() -> Graph:
    return Graph(
        name="Bridge",
        nodes=[Node(id="c"), Node(id="a"), Node(id="b"), Node(id="island")],
        edges=[
            Edge(id="right", source="b", target="c"),
            Edge(id="left", source="b", target="a"),
        ],
    )


def test_edge_failures_are_independent_sorted_and_exact() -> None:
    graph_id = UUID("00000000-0000-0000-0000-000000000041")
    report = compute_failure_report(bridge_graph(), graph_id, 3, "edge")

    assert report.version == "single-failure-1"
    assert report.graph_id == graph_id
    assert report.revision == 3
    assert report.graph_sha256 == graph_digest(bridge_graph())
    assert report.baseline.model_dump() == {
        "nodes": 4,
        "edges": 2,
        "components": 2,
        "largest": 3,
        "reachable_pairs": 3,
    }
    assert [case.id for case in report.cases] == ["left", "right"]
    assert [case.metrics.model_dump() for case in report.cases] == [
        {"nodes": 4, "edges": 1, "components": 3, "largest": 2, "reachable_pairs": 1},
        {"nodes": 4, "edges": 1, "components": 3, "largest": 2, "reachable_pairs": 1},
    ]
    assert report.splits == 2


def test_node_failures_keep_isolates_and_count_unordered_reachable_pairs() -> None:
    report = compute_failure_report(
        bridge_graph(), UUID("00000000-0000-0000-0000-000000000041"), 1, "node"
    )

    assert [case.id for case in report.cases] == ["a", "b", "c", "island"]
    assert [case.metrics.model_dump() for case in report.cases] == [
        {"nodes": 3, "edges": 1, "components": 2, "largest": 2, "reachable_pairs": 1},
        {"nodes": 3, "edges": 0, "components": 3, "largest": 1, "reachable_pairs": 0},
        {"nodes": 3, "edges": 1, "components": 2, "largest": 2, "reachable_pairs": 1},
        {"nodes": 3, "edges": 2, "components": 1, "largest": 3, "reachable_pairs": 3},
    ]
    assert report.splits == 1


def test_empty_and_disconnected_graphs_have_defined_integer_metrics() -> None:
    empty = Graph(name="Empty")
    report = compute_failure_report(
        empty, UUID("00000000-0000-0000-0000-000000000042"), 1, "edge"
    )
    assert report.baseline.model_dump() == {
        "nodes": 0,
        "edges": 0,
        "components": 0,
        "largest": 0,
        "reachable_pairs": 0,
    }
    assert report.cases == []
    assert report.splits == 0

    disconnected = Graph(
        name="Disconnected",
        nodes=[Node(id="a"), Node(id="b"), Node(id="c")],
        edges=[Edge(id="ab", source="a", target="b")],
    )
    case = compute_failure_report(
        disconnected,
        UUID("00000000-0000-0000-0000-000000000043"),
        1,
        "edge",
    ).cases[0]
    assert case.metrics.model_dump() == {
        "nodes": 3,
        "edges": 0,
        "components": 3,
        "largest": 1,
        "reachable_pairs": 0,
    }


def test_canonical_result_hash_ignores_input_order() -> None:
    first = bridge_graph()
    second = Graph(
        name="Bridge",
        nodes=list(reversed(first.nodes)),
        edges=list(reversed(first.edges)),
    )
    graph_id = UUID("00000000-0000-0000-0000-000000000041")

    a = compute_failure_report(first, graph_id, 1, "edge")
    b = compute_failure_report(second, graph_id, 1, "edge")
    assert a.graph_sha256 == b.graph_sha256
    assert a.result_sha256 == b.result_sha256


def test_computation_rejects_graphs_outside_type_and_size_limits() -> None:
    graph_id = UUID("00000000-0000-0000-0000-000000000044")
    unsupported = Graph(
        name="Directed",
        settings=GraphSettings(directed=True),
        nodes=[Node(id="a")],
    )
    with pytest.raises(FailureAnalysisError, match="simple, loop-free"):
        compute_failure_report(unsupported, graph_id, 1, "node")

    too_large = Graph(name="Too large", nodes=[Node(id=f"n{i}") for i in range(151)])
    with pytest.raises(FailureAnalysisError, match="150 nodes and 500 edges"):
        compute_failure_report(too_large, graph_id, 1, "node")


async def test_saved_revision_failures_survive_graph_edit(
    api_client: AsyncClient,
) -> None:
    created = await api_client.post(
        "/api/graphs", json=bridge_graph().model_dump(mode="json")
    )
    assert created.status_code == 201
    saved = created.json()
    url = f"/api/graphs/{saved['id']}/revisions/1/failures?target=edge"

    before = await api_client.get(url)
    assert before.status_code == 200
    assert before.json()["graph_sha256"] == graph_digest(bridge_graph())
    changed = Graph(name="Edited", nodes=[Node(id="x")])
    replaced = await api_client.put(
        f"/api/graphs/{saved['id']}",
        json={"expected_revision": 1, "graph": changed.model_dump(mode="json")},
    )
    assert replaced.status_code == 200

    after = await api_client.get(url)
    assert after.status_code == 200
    assert after.json() == before.json()


async def test_failure_endpoint_errors_are_explicit(api_client: AsyncClient) -> None:
    missing_id = "00000000-0000-0000-0000-000000000099"
    missing = await api_client.get(
        f"/api/graphs/{missing_id}/revisions/1/failures?target=edge"
    )
    assert missing.status_code == 404
    assert missing.json()["detail"] == f"Graph {missing_id} does not exist."

    created = await api_client.post(
        "/api/graphs", json=bridge_graph().model_dump(mode="json")
    )
    graph_id = created.json()["id"]
    stale = await api_client.get(
        f"/api/graphs/{graph_id}/revisions/2/failures?target=edge"
    )
    assert stale.status_code == 404
    assert "Revision 2 does not exist" in stale.json()["detail"]
    invalid = await api_client.get(
        f"/api/graphs/{graph_id}/revisions/1/failures?target=vertex"
    )
    assert invalid.status_code == 422
    assert "node" in invalid.json()["detail"][0]["msg"]
    assert "edge" in invalid.json()["detail"][0]["msg"]


async def test_failure_endpoint_rejects_unsupported_and_over_limit(
    api_client: AsyncClient,
) -> None:
    unsupported = Graph(
        name="Directed",
        settings=GraphSettings(directed=True),
        nodes=[Node(id="a"), Node(id="b")],
        edges=[Edge(id="ab", source="a", target="b")],
    )
    created = await api_client.post(
        "/api/graphs", json=unsupported.model_dump(mode="json")
    )
    response = await api_client.get(
        f"/api/graphs/{created.json()['id']}/revisions/1/failures?target=edge"
    )
    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Failure analysis requires a simple, loop-free, undirected, unweighted graph."
    )

    too_large = Graph(name="Too large", nodes=[Node(id=f"n{i}") for i in range(151)])
    created = await api_client.post(
        "/api/graphs", json=too_large.model_dump(mode="json")
    )
    response = await api_client.get(
        f"/api/graphs/{created.json()['id']}/revisions/1/failures?target=node"
    )
    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Failure analysis is limited to 150 nodes and 500 edges."
    )


@pytest.mark.parametrize("target", ["edge", "node"])
def test_failure_limits_inclusive(target: FailureTarget) -> None:
    nodes = [Node(id=str(i)) for i in range(150)]
    edges = [
        Edge(id=str(i), source=a.id, target=b.id)
        for i, (a, b) in enumerate(islice(combinations(nodes, 2), 501))
    ]
    graph_id = UUID(int=1)
    report = compute_failure_report(
        Graph(name="Boundary", nodes=nodes, edges=edges[:500]), graph_id, 1, target
    )
    assert len(report.cases) == (500 if target == "edge" else 150)
    for graph in (
        Graph(name="Boundary", nodes=nodes, edges=edges),
        Graph(name="Boundary", nodes=[*nodes, Node(id="extra")]),
    ):
        with pytest.raises(FailureAnalysisError, match="150 nodes and 500 edges"):
            compute_failure_report(graph, graph_id, 1, target)
