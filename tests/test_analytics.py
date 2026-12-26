import networkx as nx
import pytest

from backend.analytics import AnalyticsError, analyze_graph
from backend.graph import Edge, Graph, GraphSettings, Node


def test_empty_and_singleton() -> None:
    empty = analyze_graph(Graph(name="Empty"))
    assert empty.nodes == []
    assert empty.components == []
    assert empty.density == 0
    assert empty.average_clustering is None
    assert empty.paths.diameter is None
    assert empty.paths.reachable_pairs == 0

    single = analyze_graph(Graph(name="Single", nodes=[Node(id="a")]))
    assert single.density == 0
    assert single.paths.diameter == 0
    assert single.paths.mean is None
    assert single.nodes[0].closeness == single.nodes[0].degree_centrality == 0
    assert single.nodes[0].eigenvector == single.nodes[0].pagerank == 1
    assert [
        (group.degree, group.nodes) for group in single.degree_distribution.total
    ] == [(0, 1)]


def test_path_reference_values_and_networkx_centrality_parity() -> None:
    topology = nx.path_graph(["a", "b", "c", "d"])
    graph = Graph(
        name="Four-node path",
        nodes=[Node(id=node) for node in topology],
        edges=[
            Edge(id=f"{left}{right}", source=left, target=right)
            for left, right in topology.edges
        ],
    )
    metrics = analyze_graph(graph)
    assert metrics.density == 0.5
    assert metrics.triangles == 0
    assert metrics.assortativity == pytest.approx(-0.5)
    assert metrics.paths.mean == pytest.approx(5 / 3)
    assert metrics.paths.reachable_pairs == metrics.paths.possible_pairs == 12
    assert metrics.paths.diameter == metrics.paths.longest_finite == 3
    assert metrics.components == [["a", "b", "c", "d"]]
    degrees = nx.degree_centrality(topology)
    closeness = nx.closeness_centrality(topology)
    betweenness = nx.betweenness_centrality(topology)
    eigenvector = nx.eigenvector_centrality(topology, max_iter=1000, tol=1e-10)
    for node in metrics.nodes:
        assert node.degree_centrality == degrees[node.id]
        assert node.closeness == pytest.approx(closeness[node.id])
        assert node.betweenness == pytest.approx(betweenness[node.id])
        assert node.eigenvector == pytest.approx(eigenvector[node.id])


def test_directed_components_clustering_and_finite_distances() -> None:
    edges = [("a", "b"), ("b", "c"), ("a", "c"), ("c", "a")]
    topology: nx.DiGraph[str] = nx.DiGraph(edges)
    topology.add_node("d")
    graph = Graph(
        name="Directed component with isolate",
        settings=GraphSettings(directed=True),
        nodes=[Node(id=node) for node in topology],
        edges=[Edge(id=f"{a}{b}", source=a, target=b) for a, b in edges],
    )
    metrics = analyze_graph(graph)
    assert metrics.paths.diameter is None
    assert metrics.paths.longest_finite == 2
    assert metrics.paths.mean == pytest.approx(4 / 3)
    assert metrics.paths.reachable_pairs == 6
    assert metrics.paths.possible_pairs == 12
    assert metrics.components == metrics.strong_components == [["a", "b", "c"], ["d"]]
    assert metrics.triangles == 1
    assert metrics.degree_distribution.incoming is not None
    assert metrics.degree_distribution.incoming[0].degree == 0
    assert metrics.degree_distribution.outgoing is not None
    assert metrics.degree_distribution.outgoing[0].nodes == 1
    closeness = nx.closeness_centrality(topology)
    for node in metrics.nodes:
        assert node.closeness == pytest.approx(closeness[node.id])
        assert node.clustering == nx.clustering(topology, node.id)
        assert node.eigenvector is None
    assert metrics.nodes[-1].strong_component == 2


def test_weighted_projection_uses_minimum_distance_and_exact_decimal_ties() -> None:
    graph = Graph(
        name="Weighted triangle",
        settings=GraphSettings(
            weighted=True, weight_unit="km", multigraph=True, allow_self_loops=True
        ),
        nodes=[Node(id=node) for node in "abc"],
        edges=[
            Edge(id="l", source="a", target="a", weight=-1),
            Edge(id="e1", source="a", target="b", weight=0.1),
            Edge(id="e2", source="b", target="a", weight=0.8),
            Edge(id="e3", source="b", target="c", weight=0.2),
            Edge(id="e4", source="a", target="c", weight=0.3),
        ],
    )
    weighted = analyze_graph(graph, "distance")
    unweighted = analyze_graph(graph)
    assert weighted.ignored_loops == weighted.collapsed_edges == 1
    assert [edge.id for edge in weighted.projection.removed_loops] == ["l"]
    assert [edge.id for edge in weighted.projection.merged[0].inputs] == ["e1", "e2"]
    assert weighted.projection.merged[0].effective_weight == 0.1
    assert unweighted.projection.merged[0].effective_weight == 1
    assert weighted.input_edges == 5
    assert weighted.projected_edges == 3
    assert weighted.paths.mean == pytest.approx(0.2)
    assert weighted.paths.diameter == pytest.approx(0.3)
    assert weighted.distance_unit == "km"
    assert weighted.nodes[1].betweenness == 0.5
    assert weighted.nodes[1].closeness == pytest.approx(2 / 0.3)
    assert unweighted.nodes[1].betweenness == 0
    assert weighted.nodes[1].pagerank == unweighted.nodes[1].pagerank
    assert graph.edges[0].weight == -1


def test_outward_and_inward_paths_remain_distinct_and_pagerank_has_unit_mass() -> None:
    graph = Graph(
        name="Two-node directed path",
        settings=GraphSettings(directed=True),
        nodes=[Node(id="a"), Node(id="b")],
        edges=[Edge(id="ab", source="a", target="b")],
    )
    metrics = analyze_graph(graph)
    source, sink = metrics.nodes
    assert metrics.components == [["a", "b"]]
    assert metrics.strong_components == [["a"], ["b"]]
    assert source.closeness == 0
    assert sink.closeness == 1
    # p(a) receives teleportation and half of the dangling node's share.
    assert source.pagerank == pytest.approx(1 / (2 + 0.85))
    assert sink.pagerank == pytest.approx(1 - 1 / (2 + 0.85))


@pytest.mark.parametrize("weight", [-1, 0, 1e-13, 1e13])
def test_reject_unsupported_distance_weights(weight: float) -> None:
    graph = Graph(
        name="Weighted edge",
        settings=GraphSettings(weighted=True),
        nodes=[Node(id="a"), Node(id="b")],
        edges=[Edge(id="test", source="a", target="b", weight=weight)],
    )
    with pytest.raises(AnalyticsError, match="positive distance"):
        analyze_graph(graph, "distance")
    assert analyze_graph(graph).paths.diameter == 1


def test_reject_unweighted_distance_mode_and_over_budget_graph() -> None:
    with pytest.raises(AnalyticsError, match="requires a weighted graph"):
        analyze_graph(Graph(name="Unweighted"), "distance")
    with pytest.raises(AnalyticsError, match="analysis budget"):
        analyze_graph(
            Graph(name="Too large", nodes=[Node(id=str(i)) for i in range(1501)])
        )
