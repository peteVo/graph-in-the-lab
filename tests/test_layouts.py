from __future__ import annotations

from math import hypot, isfinite

import pytest
from pydantic import ValidationError

from backend.graph import Edge, Graph, GraphSettings, Node
from backend.layouts import (
    FORCE_ITERATIONS,
    MAX_FORCE_NODES,
    LayoutLimitError,
    LayoutPreviewRequest,
    LayoutPreviewResponse,
    preview_layout,
)

METHODS = ("circular", "grid", "force_directed", "hierarchical", "community")


def make_graph(
    node_ids: list[str],
    pairs: list[tuple[str, str]],
    *,
    directed: bool = False,
    weighted: bool = False,
    multigraph: bool = False,
    self_loops: bool = False,
    weights: list[float] | None = None,
) -> Graph:
    return Graph(
        name="Layout fixture",
        settings=GraphSettings(
            directed=directed,
            weighted=weighted,
            multigraph=multigraph,
            allow_self_loops=self_loops,
        ),
        nodes=[Node(id=node_id) for node_id in node_ids],
        edges=[
            Edge(
                id=f"e{index:04d}",
                source=source,
                target=target,
                weight=weights[index] if weights is not None else None,
            )
            for index, (source, target) in enumerate(pairs)
        ],
    )


def run(graph: Graph, method: str, seed: int = 0) -> LayoutPreviewResponse:
    return preview_layout(
        LayoutPreviewRequest(graph=graph, method=method, seed=seed)  # type: ignore[arg-type]
    )


@pytest.mark.parametrize("method", METHODS)
@pytest.mark.parametrize("node_ids", [[], ["only"]])
def test_empty_and_single_node_layouts_are_complete_and_finite(
    method: str, node_ids: list[str]
) -> None:
    result = run(make_graph(node_ids, []), method)

    assert set(result.positions) == set(node_ids)
    assert all(
        isfinite(position.x) and isfinite(position.y)
        for position in result.positions.values()
    )
    if not node_ids:
        assert result.positions == {}
    else:
        assert (result.positions["only"].x, result.positions["only"].y) == (0.0, 0.0)


@pytest.mark.parametrize("method", METHODS)
def test_methods_return_exact_node_ids_without_mutating_topology(method: str) -> None:
    graph = make_graph(
        ["n3", "n1", "n2", "isolated"],
        [("n1", "n2"), ("n2", "n3")],
        directed=True,
    )
    before = graph.model_dump_json()

    result = run(graph, method, seed=91)

    assert result.method == method
    assert result.seed == 91
    assert set(result.positions) == {node.id for node in graph.nodes}
    assert all(
        isfinite(position.x) and isfinite(position.y)
        for position in result.positions.values()
    )
    assert graph.model_dump_json() == before


@pytest.mark.parametrize("method", METHODS)
def test_layouts_are_repeatable_for_the_same_seed(method: str) -> None:
    graph = make_graph(
        ["d", "b", "a", "c"],
        [("a", "b"), ("b", "c"), ("c", "d"), ("d", "a")],
        directed=True,
    )

    assert run(graph, method, seed=23) == run(graph, method, seed=23)


def test_force_directed_uses_bounded_iteration_count_and_seed() -> None:
    graph = make_graph(
        [f"n{index:03d}" for index in range(40)],
        [(f"n{index:03d}", f"n{index + 1:03d}") for index in range(39)],
    )

    first = run(graph, "force_directed", seed=23)
    second = run(graph, "force_directed", seed=24)

    assert len(first.positions) == 40
    assert first != second
    assert FORCE_ITERATIONS == 40
    assert all(
        -1.000001 <= point <= 1.000001
        for pos in first.positions.values()
        for point in (pos.x, pos.y)
    )


def test_force_directed_treats_parallel_edges_as_parallel_springs() -> None:
    simple = make_graph(["a", "b", "c"], [("a", "b"), ("b", "c")])
    multi = make_graph(
        ["a", "b", "c"],
        [("a", "b"), ("a", "b"), ("a", "b"), ("b", "c")],
        multigraph=True,
    )

    assert run(simple, "force_directed", seed=17) != run(
        multi, "force_directed", seed=17
    )


def test_force_directed_ignores_weights_and_orientation() -> None:
    forward = make_graph(
        ["a", "b", "c"],
        [("a", "b"), ("b", "c")],
        directed=True,
        weighted=True,
        weights=[0.1, 100.0],
    )
    reversed_signed = make_graph(
        ["a", "b", "c"],
        [("c", "b"), ("b", "a")],
        directed=True,
        weighted=True,
        weights=[-100.0, -0.1],
    )

    assert run(forward, "force_directed", seed=7) == run(
        reversed_signed, "force_directed", seed=7
    )


def test_hierarchical_directed_layout_honors_edges_and_collapses_cycles() -> None:
    graph = make_graph(
        ["a", "b", "c", "d", "e", "island"],
        [("a", "b"), ("b", "a"), ("b", "c"), ("d", "e")],
        directed=True,
    )

    positions = run(graph, "hierarchical").positions

    assert (positions["a"].y + positions["b"].y) / 2 > positions["c"].y
    assert positions["d"].y > positions["e"].y
    assert positions["island"].y > positions["c"].y


def test_hierarchical_undirected_layout_uses_breadth_first_layers() -> None:
    graph = make_graph(
        ["a", "b", "c", "d", "isolated"],
        [("a", "b"), ("b", "c"), ("c", "a"), ("c", "d")],
    )

    positions = run(graph, "hierarchical").positions

    assert positions["a"].y > positions["b"].y
    assert positions["a"].y > positions["c"].y
    assert positions["c"].y > positions["d"].y
    assert positions["isolated"].y > positions["d"].y


def test_hierarchical_multigraph_preserves_arc_direction_and_ignores_weights() -> None:
    graph = make_graph(
        ["source", "middle", "target"],
        [("source", "middle"), ("source", "middle"), ("middle", "target")],
        directed=True,
        weighted=True,
        multigraph=True,
        weights=[-2.0, 0.0, 4.0],
    )

    positions = run(graph, "hierarchical").positions

    assert positions["source"].y > positions["middle"].y > positions["target"].y


def test_community_layout_groups_two_cliques_separated_by_a_bridge() -> None:
    left = ["a", "b", "c", "d"]
    right = ["w", "x", "y", "z"]
    clique_edges = [
        (nodes[i], nodes[j])
        for nodes in (left, right)
        for i in range(len(nodes))
        for j in range(i + 1, len(nodes))
    ]
    graph = make_graph(left + right, clique_edges + [("d", "w")])

    positions = run(graph, "community").positions
    within = max(
        hypot(positions[a].x - positions[b].x, positions[a].y - positions[b].y)
        for group in (left, right)
        for index, a in enumerate(group)
        for b in group[index + 1 :]
    )
    between = min(
        hypot(positions[a].x - positions[b].x, positions[a].y - positions[b].y)
        for a in left
        for b in right
    )

    assert within < between


def test_community_layout_projects_direction_and_uses_parallel_edge_count() -> None:
    forward = make_graph(
        ["a", "b", "c", "d"],
        [("a", "b"), ("a", "b"), ("c", "d")],
        directed=True,
        weighted=True,
        multigraph=True,
        weights=[-3.0, 9.0, 2.0],
    )
    reversed_edges = make_graph(
        ["a", "b", "c", "d"],
        [("b", "a"), ("b", "a"), ("d", "c")],
        directed=True,
        weighted=True,
        multigraph=True,
        weights=[100.0, -1.0, -7.0],
    )

    assert run(forward, "community") == run(reversed_edges, "community")


def test_force_directed_limit_reports_typed_resource_details() -> None:
    graph = make_graph([f"n{index:04d}" for index in range(MAX_FORCE_NODES + 1)], [])

    with pytest.raises(LayoutLimitError) as error:
        run(graph, "force_directed")

    assert error.value.method == "force_directed"
    assert error.value.resource == "nodes"
    assert error.value.actual == MAX_FORCE_NODES + 1
    assert error.value.maximum == MAX_FORCE_NODES
    assert str(error.value) == (
        f"The force-directed layout supports at most {MAX_FORCE_NODES} nodes. "
        f"The graph has {MAX_FORCE_NODES + 1}."
    )


@pytest.mark.parametrize(
    "payload",
    [
        {"method": "unknown", "seed": 0},
        {"method": "circular", "seed": -1},
        {"method": "circular", "seed": 2**32},
    ],
)
def test_request_validation_rejects_unknown_methods_and_invalid_seeds(
    payload: dict[str, object],
) -> None:
    with pytest.raises(ValidationError):
        LayoutPreviewRequest.model_validate(
            {"graph": make_graph([], []).model_dump(), **payload}
        )


def test_optional_igraph_hierarchy_matches_networkx(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from backend import layouts

    pytest.importorskip("igraph")
    graph = make_graph(
        [f"n{i}" for i in range(1000)],
        [("n1", "n2"), ("n2", "n1"), ("n1", "n3"), ("n1", "n3"), ("n4", "n4")],
        directed=True,
        multigraph=True,
        self_loops=True,
    )
    native = run(graph, "hierarchical")

    def unavailable(name: str) -> None:
        raise ImportError(name)

    monkeypatch.setattr(layouts, "import_module", unavailable)
    assert native == run(graph, "hierarchical")


def test_sparse_layout_allocation_budget() -> None:
    import tracemalloc

    from scripts.benchmark_layouts import grid

    graph = grid(100, 100)
    assert len(graph.edges) == 19_800
    tracemalloc.start()
    try:
        result = run(graph, "hierarchical")
        peak = tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()
    assert len(result.positions) == 10_000
    assert peak < 128 * 1024**2
