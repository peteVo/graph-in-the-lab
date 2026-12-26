from collections import Counter
from collections.abc import Iterable
from fractions import Fraction
from math import fsum, lcm
from statistics import StatisticsError, correlation
from typing import Literal, cast

import networkx as nx

from backend.graph import Graph, GraphModel
from backend.projection import ProjectionLog, projection_log

MAX_NODES = 1500
MAX_EDGES = 30_000
MAX_PATH_WORK = 4_000_000
PAGERANK_DAMPING = 0.85
PAGERANK_TOLERANCE = 1e-12
PathMode = Literal["hops", "distance"]
type Topology = nx.Graph[str] | nx.DiGraph[str]


class AnalyticsError(ValueError):
    """The request exceeds local analysis limits or uses invalid distance weights."""


class DegreeBin(GraphModel):
    degree: int
    nodes: int


class DegreeDistribution(GraphModel):
    total: list[DegreeBin]
    incoming: list[DegreeBin] | None
    outgoing: list[DegreeBin] | None


class NodeMetrics(GraphModel):
    id: str
    label: str | None
    degree: int
    in_degree: int | None
    out_degree: int | None
    component: int
    strong_component: int | None
    clustering: float
    triangles: int
    degree_centrality: float
    closeness: float
    betweenness: float
    eigenvector: float | None
    pagerank: float | None


class Distances(GraphModel):
    reachable_pairs: int
    possible_pairs: int
    mean: float | None
    longest_finite: float | None
    diameter: float | None


class Analytics(GraphModel):
    directed: bool
    input_edges: int
    projected_edges: int
    projection: ProjectionLog
    ignored_loops: int
    collapsed_edges: int
    density: float
    average_clustering: float | None
    assortativity: float | None
    triangles: int
    components: list[list[str]]
    strong_components: list[list[str]] | None
    paths: Distances
    path_mode: PathMode
    distance_unit: str | None
    degree_distribution: DegreeDistribution
    nodes: list[NodeMetrics]
    networkx_version: str
    notices: list[str]


def _projection(graph: Graph, mode: PathMode) -> tuple[Topology, int, int]:
    topology: Topology = nx.DiGraph() if graph.settings.directed else nx.Graph()
    topology.add_nodes_from(sorted(node.id for node in graph.nodes))
    if mode == "distance" and not graph.settings.weighted:
        raise AnalyticsError("Distance mode requires a weighted graph.")
    loops = 0
    distances: dict[tuple[str, str], Fraction] = {}
    for edge in sorted(graph.edges, key=lambda edge: edge.id):
        if edge.source == edge.target:
            loops += 1
            continue
        topology.add_edge(edge.source, edge.target)
        if mode == "distance":
            if edge.weight is None or not 1e-12 <= edge.weight <= 1e12:
                raise AnalyticsError(
                    f"Edge {edge.id} needs a positive distance from 1e-12 to 1e12."
                )
            pair = (edge.source, edge.target)
            if not graph.settings.directed and edge.source > edge.target:
                pair = (edge.target, edge.source)
            distance = Fraction(str(edge.weight))
            distances[pair] = min(distance, distances.get(pair, distance))
    scale = lcm(*(distance.denominator for distance in distances.values()))
    for pair, distance in distances.items():
        topology.edges[pair]["distance"] = distance.numerator * (
            scale // distance.denominator
        )
    return topology, loops, scale


def _paths(
    topology: Topology, scale: int, mode: PathMode
) -> tuple[Distances, dict[str, float]]:
    count = len(topology)
    inbound = dict.fromkeys(topology, 0)
    totals = dict.fromkeys(topology, 0)
    maximum = 0
    paths = (
        cast(
            Iterable[tuple[str, dict[str, int]]],
            nx.all_pairs_dijkstra_path_length(topology, weight="distance"),
        )
        if mode == "distance"
        else nx.all_pairs_shortest_path_length(topology)
    )
    for source, reachable in paths:
        for target, steps in reachable.items():
            if source != target:
                inbound[target] += 1
                totals[target] += steps
                maximum = max(maximum, steps)
    possible = count * (count - 1)
    reached = sum(inbound.values())
    longest = maximum / scale if reached else None
    diameter = longest if reached == possible else None
    return (
        Distances(
            possible_pairs=possible,
            reachable_pairs=reached,
            mean=sum(totals.values()) / (reached * scale) if reached else None,
            longest_finite=longest,
            diameter=0.0 if count == 1 else diameter,
        ),
        {
            node: inbound[node] ** 2 * scale / (totals[node] * (count - 1))
            if inbound[node]
            else 0.0
            for node in topology
        },
    )


def _distribution(degrees: dict[str, int]) -> list[DegreeBin]:
    return [
        DegreeBin(degree=degree, nodes=count)
        for degree, count in sorted(Counter(degrees.values()).items())
    ]


def _components(groups: list[set[str]]) -> tuple[list[list[str]], dict[str, int]]:
    members = sorted(
        (sorted(group) for group in groups), key=lambda group: (-len(group), group[0])
    )
    return members, {
        node: index for index, group in enumerate(members, start=1) for node in group
    }


def _assortativity(topology: Topology) -> float | None:
    if isinstance(topology, nx.DiGraph):
        pairs = [
            (topology.out_degree(a), topology.in_degree(b)) for a, b in topology.edges
        ]
    else:
        degrees = dict(topology.degree)
        pairs = [(degrees[a], degrees[b]) for a in topology for b in topology[a]]
    if len(pairs) < 2:
        return None
    left, right = zip(*pairs, strict=True)
    try:
        return correlation(left, right)
    except StatisticsError:
        return None


def _pagerank(topology: Topology) -> dict[str, float]:
    count = len(topology)
    if not count:
        return {}
    neighbors = {node: tuple(topology[node]) for node in topology}
    dangling = [node for node, outgoing in neighbors.items() if not outgoing]
    ranks = dict.fromkeys(topology, 1.0 / count)
    for _ in range(250):
        common = (
            1
            - PAGERANK_DAMPING
            + PAGERANK_DAMPING * fsum(ranks[node] for node in dangling)
        ) / count
        next_ranks = dict.fromkeys(topology, common)
        for source, outgoing in neighbors.items():
            if outgoing:
                share = PAGERANK_DAMPING * ranks[source] / len(outgoing)
                for target in outgoing:
                    next_ranks[target] += share
        if (
            fsum(abs(next_ranks[node] - ranks[node]) for node in topology)
            <= count * PAGERANK_TOLERANCE
        ):
            return next_ranks
        ranks = next_ranks
    return {}


def analyze_graph(graph: Graph, mode: PathMode = "hops") -> Analytics:
    count, input_edges = len(graph.nodes), len(graph.edges)
    if (
        count > MAX_NODES
        or input_edges > MAX_EDGES
        or count * (count + input_edges) > MAX_PATH_WORK
    ):
        raise AnalyticsError(
            "This graph exceeds the exact analysis budget. Analyze a smaller graph."
        )

    topology, loops, scale = _projection(graph, mode)
    paths, closeness = _paths(topology, scale, mode)
    degrees = dict(topology.degree)
    clustering = cast(dict[str, float], nx.clustering(topology))
    undirected = (
        topology.to_undirected() if isinstance(topology, nx.DiGraph) else topology
    )
    triangles = cast(dict[str, int], nx.triangles(undirected))
    components, component_index = _components(list(nx.connected_components(undirected)))
    incoming: dict[str, int] = {}
    outgoing: dict[str, int] = {}
    strong: list[list[str]] | None = None
    strong_index: dict[str, int] = {}
    if isinstance(topology, nx.DiGraph):
        strong, strong_index = _components(
            list(nx.strongly_connected_components(topology))
        )
        incoming, outgoing = dict(topology.in_degree), dict(topology.out_degree)

    betweenness = nx.betweenness_centrality(
        topology, weight="distance" if mode == "distance" else None
    )
    eigenvector: dict[str, float] = {}
    notices = []
    if len(components if strong is None else strong) == 1:
        try:
            eigenvector = nx.eigenvector_centrality(topology, max_iter=1000, tol=1e-10)
        except nx.PowerIterationFailedConvergence:
            notices.append(
                "Eigenvector centrality did not converge within 1,000 iterations."
            )
    elif count:
        notices.append(
            "Eigenvector centrality requires connectivity or strong connectivity."
        )
    pagerank = _pagerank(topology)
    if count and not pagerank:
        notices.append("PageRank did not converge within 250 iterations.")

    projected_edges = topology.number_of_edges()
    return Analytics(
        directed=graph.settings.directed,
        input_edges=input_edges,
        projected_edges=projected_edges,
        projection=projection_log(
            graph,
            mode,
            graph.settings.directed,
            lambda pair: (
                topology.edges[pair]["distance"] / scale if mode == "distance" else 1.0
            ),
        ),
        ignored_loops=loops,
        collapsed_edges=input_edges - loops - projected_edges,
        density=nx.density(topology),
        average_clustering=fsum(clustering.values()) / count if count else None,
        assortativity=_assortativity(topology),
        triangles=sum(triangles.values()) // 3,
        components=components,
        strong_components=strong,
        paths=paths,
        path_mode=mode,
        distance_unit="hops" if mode == "hops" else graph.settings.weight_unit,
        degree_distribution=DegreeDistribution(
            total=_distribution(degrees),
            incoming=_distribution(incoming) if strong is not None else None,
            outgoing=_distribution(outgoing) if strong is not None else None,
        ),
        nodes=[
            NodeMetrics(
                id=node.id,
                label=node.label,
                degree=degrees[node.id],
                in_degree=incoming.get(node.id),
                out_degree=outgoing.get(node.id),
                component=component_index[node.id],
                strong_component=strong_index.get(node.id),
                clustering=clustering[node.id],
                triangles=triangles[node.id],
                degree_centrality=degrees[node.id] / (count - 1) if count > 1 else 0.0,
                closeness=closeness[node.id],
                betweenness=betweenness[node.id],
                eigenvector=eigenvector.get(node.id),
                pagerank=pagerank.get(node.id),
            )
            for node in sorted(graph.nodes, key=lambda entry: entry.id)
        ],
        networkx_version=nx.__version__,
        notices=notices,
    )
