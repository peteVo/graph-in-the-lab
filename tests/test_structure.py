from collections.abc import Sequence
from itertools import combinations
from math import comb

import pytest
from httpx import AsyncClient
from networkx import stochastic_block_model

from backend.graph import Edge, Graph, GraphSettings, Node
from backend.structure import (
    CommunityPartition,
    StructureError,
    StructureRequest,
    analyze_structure,
    compare_partitions,
    leiden_available,
)


def make_graph(
    nodes: str,
    edges: Sequence[tuple[str, str]],
    *,
    directed: bool = False,
) -> Graph:
    return Graph(
        name="Structure reference",
        settings=GraphSettings(directed=directed),
        nodes=[Node(id=node) for node in nodes],
        edges=[Edge(id=f"{a}-{b}", source=a, target=b) for a, b in edges],
    )


def two_cliques() -> Graph:
    return make_graph(
        "abcdefgh", [*combinations("abcd", 2), *combinations("efgh", 2), ("d", "e")]
    )


def test_path_reference_cores_bridges_articulations_bipartite_and_motifs() -> None:
    graph = make_graph("abcd", [("a", "b"), ("b", "c"), ("c", "d")])
    result = analyze_structure(StructureRequest(graph=graph))
    assert result.bipartite
    assert [node.bipartite_side for node in result.nodes] == [0, 1, 0, 1]
    assert [node.id for node in result.nodes if node.articulation] == ["b", "c"]
    assert [node.core for node in result.nodes] == [1, 1, 1, 1]
    assert [bridge.edges for bridge in result.bridges] == [["a-b"], ["b-c"], ["c-d"]]
    assert result.motifs == {
        "No edges": 0,
        "One edge": 2,
        "Open wedge": 2,
        "Triangle": 0,
    }


def test_seeded_communities_and_modularity_on_two_cliques() -> None:
    graph = two_cliques()
    snapshot = graph.model_dump_json()
    request = StructureRequest(graph=graph, seed=19)
    result = analyze_structure(request)
    assert result == analyze_structure(request)
    louvain, labels = result.partitions
    assert louvain.groups == [list("abcd"), list("efgh")]
    assert louvain.modularity == pytest.approx(12 / 13 - 0.5)
    assert sorted(node for group in labels.groups for node in group) == list("abcdefgh")
    assert result.bridges[0].edges == ["d-e"]
    assert [node.id for node in result.nodes if node.articulation] == ["d", "e"]
    assert graph.model_dump_json() == snapshot


def test_seeded_block_model_community_recovery() -> None:
    probabilities = [[0.65 if i == j else 0.025 for j in range(3)] for i in range(3)]
    truth = CommunityPartition(
        method="louvain",
        groups=[
            [str(node) for node in range(14 * group, 14 * (group + 1))]
            for group in range(3)
        ],
        modularity=None,
    )
    recovery: list[tuple[float, float]] = []
    for seed in range(6):
        topology = stochastic_block_model([14, 14, 14], probabilities, seed=seed)
        graph = Graph(
            name="Three planted groups",
            nodes=[Node(id=str(node)) for node in topology],
            edges=[
                Edge(id=f"{a}-{b}", source=str(a), target=str(b))
                for a, b in topology.edges
            ],
        )
        louvain, labels = analyze_structure(
            StructureRequest(graph=graph, seed=seed)
        ).partitions
        recovery.append(
            (
                compare_partitions(truth, louvain).adjusted_rand,
                compare_partitions(truth, labels).adjusted_rand,
            )
        )
    # The dense blocks and sparse cross-links make membership identifiable on average.
    # The tolerance leaves room for ambiguous nodes in individual seeded draws.
    assert sum(a for a, _ in recovery) / len(recovery) >= 0.92
    assert sum(b for _, b in recovery) / len(recovery) >= 0.85


def test_partition_agreement_and_permutation_invariance() -> None:
    first = CommunityPartition(
        method="louvain", groups=[list("ab"), list("cd")], modularity=None
    )
    same = CommunityPartition(
        method="label_propagation", groups=[list("cd"), list("ab")], modularity=None
    )
    crossed = CommunityPartition(
        method="label_propagation", groups=[list("ac"), list("bd")], modularity=None
    )
    agreement = compare_partitions(first, same)
    cross = compare_partitions(first, crossed)
    assert agreement.adjusted_rand == 1
    assert agreement.normalized_mutual_information == 1
    assert cross.adjusted_rand == -0.5
    assert cross.normalized_mutual_information == 0


def test_directed_triads_and_undirected_projection() -> None:
    graph = make_graph("abcd", [("a", "b"), ("b", "c"), ("c", "a")], directed=True)
    result = analyze_structure(StructureRequest(graph=graph))
    assert result.directed_motifs
    assert not result.bipartite
    assert result.motifs["030C"] == 1
    assert result.motifs["012"] == 3
    assert len(result.motifs) == 16
    assert sum(result.motifs.values()) == comb(len(graph.nodes), 3)
    assert [node.core for node in result.nodes] == [2, 2, 2, 0]
    assert all(node.bipartite_side is None for node in result.nodes)


def test_projection_weight_strength_and_parallel_edge_membership() -> None:
    graph = Graph(
        name="Reciprocal strengths",
        settings=GraphSettings(
            directed=True, multigraph=True, weighted=True, allow_self_loops=True
        ),
        nodes=[Node(id="a"), Node(id="b"), Node(id="c")],
        edges=[
            Edge(id="ab1", source="a", target="b", weight=2),
            Edge(id="ab2", source="a", target="b", weight=4),
            Edge(id="ba", source="b", target="a", weight=1),
            Edge(id="bc", source="b", target="c", weight=3),
            Edge(id="loop", source="c", target="c", weight=-1),
        ],
    )
    result = analyze_structure(StructureRequest(graph=graph, weights="strength"))
    assert result.projected_edges == 2
    assert result.loops_removed == 1
    assert not result.projection.directed
    assert [edge.id for edge in result.projection.removed_loops] == ["loop"]
    assert [edge.id for edge in result.projection.merged[0].inputs] == [
        "ab1",
        "ab2",
        "ba",
    ]
    assert result.projection.merged[0].effective_weight == 7
    assert result.bridges[0].edges == ["ab1", "ab2", "ba"]
    graph.edges[0].weight = 0
    with pytest.raises(StructureError, match="positive strength"):
        analyze_structure(StructureRequest(graph=graph, weights="strength"))


@pytest.mark.parametrize("nodes", ["", "a", "ab"])
def test_edgeless_modularity_and_comparisons(nodes: str) -> None:
    result = analyze_structure(StructureRequest(graph=make_graph(nodes, [])))
    assert all(partition.modularity is None for partition in result.partitions)
    assert all(
        partition.groups == [[node] for node in nodes]
        for partition in result.partitions
    )
    assert result.comparisons[0].adjusted_rand == 1
    assert result.comparisons[0].normalized_mutual_information == 1


@pytest.mark.skipif(
    not leiden_available(), reason="Optional Leiden packages are not installed"
)
def test_optional_leiden_is_repeatable_and_agrees_on_two_cliques() -> None:
    request = StructureRequest(graph=two_cliques(), seed=19, leiden=True)
    result = analyze_structure(request)
    assert result == analyze_structure(request)
    assert result.leiden_version == "0.12.0"
    assert result.partitions[-1].method == "leiden"
    assert result.partitions[-1].groups == [list("abcd"), list("efgh")]
    assert len(result.comparisons) == 3


@pytest.mark.anyio
async def test_structure_api_reports_capability_and_typed_projection(
    api_client: AsyncClient,
) -> None:
    capabilities = await api_client.get("/api/structure/capabilities")
    assert capabilities.status_code == 200
    assert capabilities.json() == {"leiden": leiden_available()}
    graph = two_cliques().model_dump(mode="json")
    result = await api_client.post(
        "/api/structure/preview", json={"graph": graph, "seed": 19}
    )
    assert result.status_code == 200
    assert result.json()["motifs"]["Triangle"] == 8
    assert result.json()["partitions"][0]["groups"] == [list("abcd"), list("efgh")]
    invalid = await api_client.post(
        "/api/structure/preview", json={"graph": graph, "weights": "strength"}
    )
    assert invalid.status_code == 400
