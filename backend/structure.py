from collections import Counter, defaultdict
from collections.abc import Iterator
from importlib import import_module
from importlib.metadata import version
from importlib.util import find_spec
from itertools import combinations
from math import comb, fsum, log
from typing import Literal, cast

import networkx as nx
from pydantic import Field

from backend.graph import Graph, GraphModel
from backend.projection import ProjectionLog, projection_log

CommunityMethod = Literal["louvain", "label_propagation", "leiden"]
WeightMode = Literal["topology", "strength"]
MAX_NODES = 1500
MAX_EDGES = 20_000
MAX_NEIGHBOR_WORK = 6_000_000


class StructureError(ValueError):
    """The graph or parameters are outside a supported analysis domain."""


class StructureRequest(GraphModel):
    graph: Graph
    seed: int = Field(default=1, ge=0, le=2**31 - 1)
    resolution: float = Field(default=1, ge=0.01, le=10)
    weights: WeightMode = "topology"
    leiden: bool = False


class StructureNode(GraphModel):
    id: str
    label: str | None
    core: int
    articulation: bool
    bipartite_side: Literal[0, 1] | None


class ProjectedBridge(GraphModel):
    source: str
    target: str
    edges: list[str]


class CommunityPartition(GraphModel):
    method: CommunityMethod
    groups: list[list[str]]
    modularity: float | None


class PartitionComparison(GraphModel):
    first: CommunityMethod
    second: CommunityMethod
    adjusted_rand: float
    normalized_mutual_information: float


class StructureAnalysis(GraphModel):
    nodes: list[StructureNode]
    bipartite: bool
    bridges: list[ProjectedBridge]
    input_edges: int
    projected_edges: int
    projection: ProjectionLog
    loops_removed: int
    motifs: dict[str, int]
    directed_motifs: bool
    partitions: list[CommunityPartition]
    comparisons: list[PartitionComparison]
    seed: int
    resolution: float
    weights: WeightMode
    networkx_version: str
    leiden_version: str | None


def leiden_available() -> bool:
    return find_spec("igraph") is not None and find_spec("leidenalg") is not None


def _projection(
    graph: Graph,
    mode: WeightMode,
) -> tuple[nx.Graph[str], dict[tuple[str, str], list[str]], set[tuple[str, str]], int]:
    simple: nx.Graph[str] = nx.Graph()
    simple.add_nodes_from(sorted(node.id for node in graph.nodes))
    represented: dict[tuple[str, str], list[str]] = defaultdict(list)
    strengths: dict[tuple[str, str], list[float]] = defaultdict(list)
    arcs: set[tuple[str, str]] = set()
    loops = 0
    if mode == "strength" and not graph.settings.weighted:
        raise StructureError("Strength mode requires a weighted graph.")
    for edge in sorted(graph.edges, key=lambda edge: edge.id):
        if edge.source == edge.target:
            loops += 1
            continue
        pair = (min(edge.source, edge.target), max(edge.source, edge.target))
        represented[pair].append(edge.id)
        arcs.add((edge.source, edge.target))
        if mode == "strength":
            if edge.weight is None or not 1e-12 <= edge.weight <= 1e12:
                raise StructureError(
                    f"Edge {edge.id} needs a positive strength from 1e-12 to 1e12."
                )
            strengths[pair].append(edge.weight)
    for a, b in sorted(represented):
        simple.add_edge(
            a, b, strength=fsum(strengths[a, b]) if mode == "strength" else 1.0
        )
    return simple, represented, arcs, loops


def _partition(
    topology: nx.Graph[str],
    method: CommunityMethod,
    groups: list[set[str]],
    resolution: float,
) -> CommunityPartition:
    ordered = sorted(
        (sorted(group) for group in groups), key=lambda group: (-len(group), group[0])
    )
    modularity = (
        nx.community.modularity(
            topology,
            groups,
            weight="strength",
            resolution=resolution,
        )
        if topology.number_of_edges()
        else None
    )
    return CommunityPartition(method=method, groups=ordered, modularity=modularity)


def compare_partitions(
    first: CommunityPartition, second: CommunityPartition
) -> PartitionComparison:
    adjusted, normalized = partition_scores(first.groups, second.groups)
    return PartitionComparison(
        first=first.method,
        second=second.method,
        adjusted_rand=adjusted,
        normalized_mutual_information=normalized,
    )


def partition_scores(
    first: list[list[str]], second: list[list[str]]
) -> tuple[float, float]:
    """Adjusted Rand index and arithmetic NMI on the same node universe."""
    left = {node: i for i, group in enumerate(first) for node in group}
    right = {node: i for i, group in enumerate(second) for node in group}
    if left.keys() != right.keys():
        raise StructureError("Both partitions must cover the same nodes.")
    count = len(left)
    cells = Counter((i, right[node]) for node, i in left.items())
    row_sizes = [len(group) for group in first]
    column_sizes = [len(group) for group in second]
    all_pairs = comb(count, 2)
    left_pairs = sum(comb(size, 2) for size in row_sizes)
    right_pairs = sum(comb(size, 2) for size in column_sizes)
    common_pairs = sum(comb(size, 2) for size in cells.values())
    maximum = (left_pairs + right_pairs) * all_pairs - 2 * left_pairs * right_pairs
    adjusted = (
        2 * (common_pairs * all_pairs - left_pairs * right_pairs) / maximum
        if maximum
        else 1.0
    )
    entropy = -fsum(
        (size / count) * log(size / count) for size in row_sizes + column_sizes
    )
    mutual_information = fsum(
        (size / count) * log(size * count / (row_sizes[i] * column_sizes[j]))
        for (i, j), size in cells.items()
    )
    normalized = (
        min(1.0, max(0.0, 2 * mutual_information / entropy)) if entropy else 1.0
    )
    return adjusted, normalized


def _leiden(
    topology: nx.Graph[str], seed: int, resolution: float
) -> tuple[list[set[str]], str]:
    try:
        igraph = import_module("igraph")
        leidenalg = import_module("leidenalg")
    except ImportError as error:
        raise StructureError(
            "Leiden requires the optional pinned dependencies. "
            "Run uv sync --locked --extra leiden."
        ) from error
    package_version = version("leidenalg")
    if not topology.number_of_edges():
        return [{node} for node in topology], package_version
    nodes = list(topology)
    indices = {node: index for index, node in enumerate(nodes)}
    weighted_edges = [
        (indices[a], indices[b], data["strength"])
        for a, b, data in topology.edges(data=True)
    ]
    graph = igraph.Graph(n=len(nodes), edges=[(a, b) for a, b, _ in weighted_edges])
    partition = leidenalg.find_partition(
        graph,
        leidenalg.RBConfigurationVertexPartition,
        weights=[strength for _, _, strength in weighted_edges],
        seed=seed,
        resolution_parameter=resolution,
        n_iterations=2,
    )
    groups = [
        {nodes[index] for index in group} for group in cast(list[list[int]], partition)
    ]
    return groups, package_version


def _motifs(
    topology: nx.Graph[str],
    directed: bool,
    arcs: set[tuple[str, str]],
) -> dict[str, int]:
    if directed:
        orientation: nx.DiGraph[str] = nx.DiGraph()
        orientation.add_nodes_from(topology)
        orientation.add_edges_from(sorted(arcs))
        return dict(nx.triadic_census(orientation))
    triangles = sum(cast(dict[str, int], nx.triangles(topology)).values()) // 3
    wedges = sum(comb(degree, 2) for _, degree in topology.degree) - 3 * triangles
    one_edge = (
        topology.number_of_edges() * (len(topology) - 2) - 2 * wedges - 3 * triangles
    )
    return {
        "No edges": comb(len(topology), 3) - one_edge - wedges - triangles,
        "One edge": one_edge,
        "Open wedge": wedges,
        "Triangle": triangles,
    }


def analyze_structure(request: StructureRequest) -> StructureAnalysis:
    graph, resolution, seed = request.graph, request.resolution, request.seed
    if len(graph.nodes) > MAX_NODES or len(graph.edges) > MAX_EDGES:
        raise StructureError("Use a graph with at most 1,500 nodes and 20,000 edges.")
    topology, edge_ids, arcs, loops = _projection(graph, request.weights)
    if sum(degree**2 for _, degree in topology.degree) > MAX_NEIGHBOR_WORK:
        raise StructureError(
            "The projected graph exceeds the neighborhood analysis budget."
        )

    if topology.number_of_edges():
        louvain = nx.community.louvain_communities(
            topology,
            weight="strength",
            resolution=resolution,
            max_level=32,
            seed=seed,
        )
        labels = list(
            nx.community.asyn_lpa_communities(topology, weight="strength", seed=seed)
        )
    else:
        louvain = labels = [{node} for node in topology]
    partitions = [
        _partition(topology, "louvain", louvain, resolution),
        _partition(topology, "label_propagation", labels, resolution),
    ]
    leiden_version = None
    if request.leiden:
        groups, leiden_version = _leiden(topology, seed, resolution)
        partitions.append(_partition(topology, "leiden", groups, resolution))

    core = nx.core_number(topology)
    articulations = set(nx.articulation_points(topology))
    bipartite = True
    sides: dict[str, Literal[0, 1]] = {}
    try:
        colors = nx.bipartite.color(topology)
        for group in nx.connected_components(topology):
            first = colors[min(group)]
            sides.update({node: 0 if colors[node] == first else 1 for node in group})
    except nx.NetworkXError:
        bipartite = False

    bridge_pairs = cast(Iterator[tuple[str, str]], nx.bridges(topology))
    bridges = sorted((min(a, b), max(a, b)) for a, b in bridge_pairs)
    return StructureAnalysis(
        nodes=[
            StructureNode(
                id=node.id,
                label=node.label,
                core=core[node.id],
                articulation=node.id in articulations,
                bipartite_side=sides.get(node.id),
            )
            for node in sorted(graph.nodes, key=lambda node: node.id)
        ],
        bipartite=bipartite,
        bridges=[
            ProjectedBridge(source=a, target=b, edges=edge_ids[a, b])
            for a, b in bridges
        ],
        projected_edges=topology.number_of_edges(),
        input_edges=len(graph.edges),
        projection=projection_log(
            graph, request.weights, False, lambda pair: topology.edges[pair]["strength"]
        ),
        loops_removed=loops,
        motifs=_motifs(topology, graph.settings.directed, arcs),
        directed_motifs=graph.settings.directed,
        partitions=partitions,
        comparisons=[
            compare_partitions(first, second)
            for first, second in combinations(partitions, 2)
        ],
        seed=seed,
        resolution=resolution,
        weights=request.weights,
        networkx_version=nx.__version__,
        leiden_version=leiden_version,
    )
