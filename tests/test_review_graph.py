"""Independent arithmetic fixtures for the M34 graph-method review.

Expected values below are derived by hand from edge lists and definitions; the
fixtures deliberately do not use NetworkX to calculate expected results.
"""

from math import comb

import pytest

from backend.algorithm_models import AlgorithmRequest
from backend.algorithms import run_algorithm
from backend.analytics import analyze_graph
from backend.generators import Complete, Grid, Tree, generate_graph
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.layouts import LayoutPreviewRequest, preview_layout
from backend.structure import StructureRequest, analyze_structure


def graph(
    nodes: str,
    edges: list[tuple[str, str, float | None]],
    *,
    directed: bool = False,
    weighted: bool = False,
) -> Graph:
    return Graph(
        name="Independent fixture",
        settings=GraphSettings(directed=directed, weighted=weighted),
        nodes=[Node(id=node) for node in nodes],
        edges=[
            Edge(id=f"e{i}", source=a, target=b, weight=w)
            for i, (a, b, w) in enumerate(edges)
        ],
    )


def test_review_path_metrics_and_weighted_distance_denominators() -> None:
    # On a four-vertex path, the six unordered distances sum to 10. The app
    # reports ordered pairs, hence 20/12 = 5/3 and diameter 3.
    path = graph("abcd", [("a", "b", None), ("b", "c", None), ("c", "d", None)])
    result = analyze_graph(path)
    assert (result.paths.reachable_pairs, result.paths.possible_pairs) == (12, 12)
    assert result.paths.mean == pytest.approx(5 / 3)
    assert result.paths.diameter == result.paths.longest_finite == 3
    assert {node.id: node.closeness for node in result.nodes} == pytest.approx(
        {"a": 0.5, "b": 0.75, "c": 0.75, "d": 0.5}
    )

    # Weighted path costs are 2, 3, 5: unordered total is 2+3+5+5+8+10=33.
    # The mean therefore remains 33/6. All 12 ordered pairs are reachable.
    weighted = graph(
        "abcd", [("a", "b", 2.0), ("b", "c", 3.0), ("c", "d", 5.0)], weighted=True
    )
    costs = analyze_graph(weighted, mode="distance")
    assert costs.paths.mean == pytest.approx(5.5)
    assert costs.paths.longest_finite == 10
    assert costs.paths.diameter == 10
    assert costs.distance_unit is None


def test_review_directed_reachability_and_costs() -> None:
    directed = graph(
        "abcx", [("a", "b", 2.0), ("b", "c", 3.0)], directed=True, weighted=True
    )
    result = analyze_graph(directed, mode="distance")
    # Reachable ordered pairs are a->b, a->c and b->c: costs 2, 5, 3.
    assert (result.paths.reachable_pairs, result.paths.possible_pairs) == (3, 12)
    assert result.paths.mean == pytest.approx(10 / 3)
    assert result.paths.longest_finite == 5
    assert result.paths.diameter is None
    assert {node.id: node.closeness for node in result.nodes} == pytest.approx(
        {"a": 0.0, "b": 1 / 6, "c": 1 / 6, "x": 0.0}
    )


def test_review_dijkstra_trace_returns_minimum_cost_not_minimum_hops() -> None:
    fixture = graph(
        "abcd",
        [("a", "d", 9.0), ("a", "b", 2.0), ("b", "c", 3.0), ("c", "d", 1.0)],
        weighted=True,
    )
    trace = run_algorithm(
        # Source/target are the two endpoints; the three-edge route costs six.
        AlgorithmRequest(graph=fixture, method="dijkstra", source="a", target="d")
    )
    assert trace.result.path == ["a", "b", "c", "d"]
    assert trace.result.value == 6
    assert trace.steps[-1].value == 6


def test_review_remaining_path_traces_on_hand_solvable_fixtures() -> None:
    # BFS minimizes edge count; the direct route is one hop even though its
    # cost is larger. DFS order is deterministic from sorted adjacency IDs.
    weighted = graph(
        "abcd",
        [("a", "d", 9.0), ("a", "b", 2.0), ("b", "c", 3.0), ("c", "d", 1.0)],
        weighted=True,
    )
    bfs = run_algorithm(
        AlgorithmRequest(graph=weighted, method="bfs", source="a", target="d")
    )
    assert bfs.result.path == ["a", "d"] and bfs.result.value == 1
    dfs = run_algorithm(
        AlgorithmRequest(graph=weighted, method="dfs", source="a", target="d")
    )
    assert dfs.result.path == ["a", "b", "c", "d"]

    # Bellman–Ford allows a negative edge; all candidate paths still have no
    # negative cycle. The minimum a->c cost is 2 + (-5) = -3.
    signed = graph(
        "abc",
        [("a", "b", 2.0), ("b", "c", -5.0), ("a", "c", 1.0)],
        directed=True,
        weighted=True,
    )
    bellman = run_algorithm(
        AlgorithmRequest(graph=signed, method="bellman_ford", source="a", target="c")
    )
    assert bellman.result.path == ["a", "b", "c"] and bellman.result.value == -3
    astar = run_algorithm(
        AlgorithmRequest(graph=weighted, method="astar", source="a", target="d")
    )
    assert astar.result.path == ["a", "b", "c", "d"] and astar.result.value == 6


def test_review_topological_mst_flow_and_coloring_traces() -> None:
    dag = graph(
        "abcd", [("a", "c", None), ("b", "c", None), ("c", "d", None)], directed=True
    )
    order = run_algorithm(AlgorithmRequest(graph=dag, method="topological"))
    assert order.result.order == ["a", "b", "c", "d"]

    network = graph(
        "abcd",
        [("a", "b", 1.0), ("b", "c", 2.0), ("c", "d", 3.0), ("a", "d", 10.0)],
        weighted=True,
    )
    forest = run_algorithm(AlgorithmRequest(graph=network, method="mst"))
    assert forest.result.edges == ["e0", "e1", "e2"]
    assert forest.result.value == 6

    flow_graph = graph(
        "abcd",
        [
            ("a", "b", 3.0),
            ("a", "c", 2.0),
            ("b", "d", 2.0),
            ("c", "d", 4.0),
            ("b", "c", 1.0),
        ],
        directed=True,
        weighted=True,
    )
    flow = run_algorithm(
        AlgorithmRequest(
            graph=flow_graph, method="maximum_flow", source="a", target="d"
        )
    )
    assert flow.result.value == 5
    assert sum(flow.result.flows[edge] for edge in ("e0", "e1")) == 5
    assert sum(flow.result.flows[edge] for edge in ("e2", "e3")) == 5
    assert len(flow.result.source_side) + len(flow.result.target_side) == 4

    triangle = graph("abc", [("a", "b", None), ("b", "c", None), ("a", "c", None)])
    coloring = run_algorithm(AlgorithmRequest(graph=triangle, method="coloring"))
    assert coloring.result.value == 3
    assert len(set(coloring.result.colors.values())) == 3


def test_review_exact_generators_and_seeded_invariants() -> None:
    complete = generate_graph(Complete(kind="complete", n=5))
    assert (len(complete.nodes), len(complete.edges)) == (5, comb(5, 2))
    grid = generate_graph(Grid(kind="grid", rows=2, columns=3))
    assert len(grid.nodes) == 6 and len(grid.edges) == 7
    assert {
        node.id: (p.x, p.y)
        for node, p in ((n, grid.positions[n.id]) for n in grid.nodes)
    } == {
        "n0001": (0, 0),
        "n0002": (1, 0),
        "n0003": (2, 0),
        "n0004": (0, -1),
        "n0005": (1, -1),
        "n0006": (2, -1),
    }
    tree = generate_graph(Tree(kind="tree", branching=2, depth=3))
    assert (len(tree.nodes), len(tree.edges)) == (15, 14)


def test_review_structure_bridge_and_motif_counts() -> None:
    # Triangle attached to a two-edge tail: 5 nodes, 5 edges, 1 triangle,
    # 2 bridges, articulation vertices c and d. Triad census for undirected
    # motifs is independent of the community partition heuristic.
    fixture = graph(
        "abcde",
        [
            ("a", "b", None),
            ("b", "c", None),
            ("c", "a", None),
            ("c", "d", None),
            ("d", "e", None),
        ],
    )
    result = analyze_structure(StructureRequest(graph=fixture, seed=3))
    assert result.projected_edges == 5
    assert result.motifs == {
        "No edges": 0,
        "One edge": 6,
        "Open wedge": 3,
        "Triangle": 1,
    }
    assert {(bridge.source, bridge.target) for bridge in result.bridges} == {
        ("c", "d"),
        ("d", "e"),
    }
    assert {node.id for node in result.nodes if node.articulation} == {"c", "d"}


def test_review_layouts_are_position_only_and_deterministic() -> None:
    fixture = graph("abc", [("a", "b", None), ("b", "c", None)])
    before = fixture.model_dump(mode="json")
    first = preview_layout(LayoutPreviewRequest(graph=fixture, method="hierarchical"))
    again = preview_layout(LayoutPreviewRequest(graph=fixture, method="hierarchical"))
    assert first.positions == again.positions
    assert set(first.positions) == {"a", "b", "c"}
    assert fixture.model_dump(mode="json") == before
