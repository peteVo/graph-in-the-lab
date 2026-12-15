from collections.abc import Sequence

import networkx as nx
import pytest
from httpx import AsyncClient

from backend.algorithm_models import (
    AlgorithmError,
    AlgorithmMethod,
    AlgorithmRequest,
    AlgorithmTrace,
    TraceMark,
    TraceStep,
)
from backend.algorithms import METHODS, run_algorithm
from backend.graph import Edge, Graph, GraphSettings, Node, Position


def build(
    node_ids: str,
    edges: Sequence[tuple[str, str, str, float | None]],
    *,
    directed: bool = True,
    weighted: bool = False,
    multigraph: bool = False,
    loops: bool = False,
) -> Graph:
    return Graph(
        name="Algorithm reference graph",
        nodes=[Node(id=node) for node in node_ids],
        settings=GraphSettings(
            directed=directed,
            weighted=weighted,
            multigraph=multigraph,
            allow_self_loops=loops,
        ),
        edges=[
            Edge(id=edge, source=a, target=b, weight=weight)
            for edge, a, b, weight in edges
        ],
        positions={node: Position(x=index, y=0) for index, node in enumerate(node_ids)},
    )


def run(
    graph: Graph,
    method: AlgorithmMethod,
    source: str | None = None,
    target: str | None = None,
) -> AlgorithmTrace:
    return run_algorithm(
        AlgorithmRequest(graph=graph, method=method, source=source, target=target)
    )


def replay(steps: list[TraceStep], marks: dict[tuple[str, str], TraceMark]) -> None:
    for step in steps:
        for mark in step.marks:
            marks[mark.entity, mark.id] = mark


def assert_replay(trace: AlgorithmTrace, graph: Graph) -> None:
    nodes = {node.id for node in graph.nodes}
    edges = {edge.id for edge in graph.edges}
    for step in trace.steps:
        assert 0 <= step.line < len(trace.pseudocode)
        assert set(step.nodes) <= nodes
        assert set(step.edges) <= edges
        for mark in step.marks:
            assert mark.id in (nodes if mark.entity == "node" else edges)
    mid = len(trace.steps) // 2
    partial: dict[tuple[str, str], TraceMark] = {}
    replay(trace.steps[:mid], partial)
    replay(trace.steps[mid:], partial)
    final: dict[tuple[str, str], TraceMark] = {}
    replay(trace.steps, final)
    assert partial == final
    if trace.method == "topological":
        assert set(trace.result.order) == {
            node
            for (entity, node), mark in final.items()
            if entity == "node" and mark.state == "visited"
        }
    for node in trace.result.path:
        assert final["node", node].state == "selected"
    for edge in trace.result.edges:
        assert final["edge", edge].state == "selected"
    for node, color in trace.result.colors.items():
        assert final["node", node].color == color


@pytest.mark.parametrize(
    ("method", "path", "cost"),
    [
        ("bfs", ["a", "c", "d"], 2),
        ("dfs", ["a", "b", "c", "d"], 3),
        ("dijkstra", ["a", "b", "c", "d"], 4),
        ("bellman_ford", ["a", "b", "c", "d"], 4),
        ("astar", ["a", "b", "c", "d"], 4),
    ],
)
def test_paths_and_replay(method: AlgorithmMethod, path: list[str], cost: int) -> None:
    graph = build(
        "abcde",
        [
            ("ab", "a", "b", 1),
            ("ac", "a", "c", 4),
            ("bc", "b", "c", 2),
            ("cd", "c", "d", 1),
        ],
        weighted=True,
    )
    snapshot = graph.model_dump_json()
    trace = run(graph, method, "a", "d")
    assert trace.result.path == path
    assert trace.result.value == cost
    assert trace == run(graph, method, "a", "d")
    assert graph.model_dump_json() == snapshot
    assert_replay(trace, graph)
    reverse = run(graph, method, "d", "a")
    assert reverse.result.reachable is False
    assert reverse.result.value is None


def test_bellman_ford_handles_signed_cost_and_rejects_reachable_cycle() -> None:
    data = [("ab", "a", "b", 1.0), ("bc", "b", "c", -2.0), ("ac", "a", "c", 5.0)]
    graph = build("abc", data, weighted=True)
    result = run(graph, "bellman_ford", "a", "c").result
    assert result.path == ["a", "b", "c"]
    assert result.value == -1
    for method in ("dijkstra", "astar"):
        with pytest.raises(AlgorithmError, match="negative weight"):
            run(graph, method, "a", "c")
    cyclic = build("abc", [*data, ("ca", "c", "a", 0.0)], weighted=True)
    with pytest.raises(AlgorithmError, match="negative cycle"):
        run(cyclic, "bellman_ford", "a", "c")


def test_astar_without_positions_and_dijkstra_with_zero_cost_edges() -> None:
    graph = build(
        "abc",
        [("ab", "a", "b", 0), ("bc", "b", "c", 2), ("ac", "a", "c", 4)],
        weighted=True,
    )
    graph.positions.clear()
    assert (
        run(graph, "astar", "a", "c").result == run(graph, "dijkstra", "a", "c").result
    )
    assert run(graph, "dijkstra", "a", "a").result.value == 0


def test_topological_order_and_cycle_rejection() -> None:
    graph = build(
        "abcd", [("ab", "a", "b", None), ("db", "d", "b", None), ("bc", "b", "c", None)]
    )
    trace = run(graph, "topological")
    assert trace.result.order == ["a", "d", "b", "c"]
    assert all(
        trace.result.order.index(edge.source) < trace.result.order.index(edge.target)
        for edge in graph.edges
    )
    assert_replay(trace, graph)
    graph.edges.append(Edge(id="ca", source="c", target="a"))
    with pytest.raises(AlgorithmError, match="directed cycle"):
        run(graph, "topological")


def test_spanning_forest_and_coloring() -> None:
    graph = build(
        "abcde",
        [
            ("ab", "a", "b", 2),
            ("bc", "b", "c", 1),
            ("ac", "a", "c", 3),
            ("de", "d", "e", -2),
        ],
        directed=False,
        weighted=True,
    )
    tree = run(graph, "mst")
    coloring = run(graph, "coloring")
    assert tree.result.edges == ["de", "bc", "ab"]
    assert tree.result.value == 1
    assert coloring.result.value == 3
    assert all(
        coloring.result.colors[edge.source] != coloring.result.colors[edge.target]
        for edge in graph.edges
    )
    assert_replay(tree, graph)
    assert_replay(coloring, graph)
    graph.settings.allow_self_loops = True
    graph.edges.append(Edge(id="loop", source="e", target="e", weight=-10))
    assert run(graph, "mst").result.value == 1
    with pytest.raises(AlgorithmError, match="self-loop"):
        run(graph, "coloring")


def test_flow_reroutes_through_reverse_residual_arc() -> None:
    graph = build(
        "sabxyt",
        [
            ("sa", "s", "a", None),
            ("sb", "s", "b", None),
            ("ax", "a", "x", None),
            ("ay", "a", "y", None),
            ("bx", "b", "x", None),
            ("xt", "x", "t", None),
            ("yt", "y", "t", None),
        ],
    )
    trace = run(graph, "maximum_flow", "s", "t")
    assert trace.result.value == 2
    assert trace.result.flows["ax"] == 0
    assert trace.result.flows["ay"] == trace.result.flows["bx"] == 1
    assert trace.result.edges == ["sa", "sb"]
    assert_replay(trace, graph)


def test_flow_capacity_and_cut_match_networkx_on_parallel_and_reciprocal_arcs() -> None:
    graph = build(
        "suvt",
        [
            ("su1", "s", "u", 3),
            ("su2", "s", "u", 1),
            ("sv", "s", "v", 2),
            ("uv", "u", "v", 1),
            ("ut", "u", "t", 3),
            ("vt", "v", "t", 3),
            ("vu", "v", "u", 1),
        ],
        weighted=True,
        multigraph=True,
    )
    topology: nx.DiGraph[str] = nx.DiGraph()
    for edge in graph.edges:
        old = topology.get_edge_data(edge.source, edge.target, default={})
        topology.add_edge(
            edge.source,
            edge.target,
            capacity=old.get("capacity", 0) + (edge.weight or 0),
        )
    result = run(graph, "maximum_flow", "s", "t").result
    assert result.value == nx.maximum_flow_value(topology, "s", "t") == 6
    assert (
        sum(edge.weight or 0 for edge in graph.edges if edge.id in result.edges)
        == result.value
    )
    assert set(result.source_side) | set(result.target_side) == {
        node.id for node in graph.nodes
    }
    for node in ["u", "v"]:
        incoming = sum(
            result.flows[edge.id] for edge in graph.edges if edge.target == node
        )
        outgoing = sum(
            result.flows[edge.id] for edge in graph.edges if edge.source == node
        )
        assert incoming == outgoing


@pytest.mark.anyio
async def test_algorithm_trace_api(api_client: AsyncClient) -> None:
    graph = build("ab", [("ab", "a", "b", None)])
    result = await api_client.post(
        "/api/algorithms/trace",
        json={
            "graph": graph.model_dump(mode="json"),
            "source": "a",
            "target": "b",
            "method": "bfs",
        },
    )
    assert result.status_code == 200
    trace = AlgorithmTrace.model_validate_json(result.content)
    assert trace.result.path == ["a", "b"]
    assert trace.title == METHODS["bfs"].title
    invalid = await api_client.post(
        "/api/algorithms/trace",
        json={
            "graph": graph.model_dump(mode="json"),
            "method": "dijkstra",
            "source": "a",
        },
    )
    assert invalid.status_code == 400
    assert "target node" in invalid.json()["detail"]
