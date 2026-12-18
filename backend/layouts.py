"""Deterministic, bounded graph position previews.

Layout results contain positions only. They never mutate or return graph topology.
"""

from __future__ import annotations

from collections import defaultdict
from heapq import heappop, heappush
from importlib import import_module
from math import cos, isfinite, pi, sin, sqrt
from random import Random
from typing import Annotated, Literal

import networkx as nx
from pydantic import Field

from backend.graph import Graph, GraphModel, Position

MAX_SEED = 2**32 - 1
MAX_LAYOUT_NODES = 10_000
MAX_LAYOUT_EDGES = 50_000
MAX_FORCE_NODES = 300
MAX_FORCE_EDGES = 10_000
MAX_COMMUNITY_NODES = 1_000
MAX_COMMUNITY_EDGES = 10_000
FORCE_ITERATIONS = 40

LayoutMethod = Literal[
    "circular", "grid", "force_directed", "hierarchical", "community"
]
Seed = Annotated[int, Field(ge=0, le=MAX_SEED)]


class LayoutPreviewRequest(GraphModel):
    """Graph and deterministic method selection for an unsaved layout preview."""

    graph: Graph
    method: LayoutMethod
    seed: Seed = 0


class LayoutPreviewResponse(GraphModel):
    """A complete position map keyed by the input graph's stable node IDs."""

    method: LayoutMethod
    seed: Seed
    positions: dict[str, Position] = Field(max_length=MAX_LAYOUT_NODES)


class LayoutError(ValueError):
    """Base error for a layout method that cannot process the request."""


class LayoutLimitError(LayoutError):
    """A method-specific node or edge limit was exceeded."""

    def __init__(self, method: str, resource: str, actual: int, maximum: int) -> None:
        self.method = method
        self.resource = resource
        self.actual = actual
        self.maximum = maximum
        super().__init__(
            f"The {method.replace('_', '-')} layout supports at most {maximum} "
            f"{resource}. The graph has {actual}."
        )


Coordinate = tuple[float, float]


def preview_layout(request: LayoutPreviewRequest) -> LayoutPreviewResponse:
    """Return finite positions for every node without changing ``request.graph``."""
    graph = request.graph
    check_limits(request.method, len(graph.nodes), len(graph.edges))
    node_ids = sorted(node.id for node in graph.nodes)

    match request.method:
        case "circular":
            coordinates = _circular(node_ids)
        case "grid":
            coordinates = _grid(node_ids)
        case "force_directed":
            coordinates = _force_directed(graph, node_ids, request.seed)
        case "hierarchical":
            coordinates = _hierarchical(graph, node_ids)
        case "community":
            coordinates = _community(graph, node_ids)

    if coordinates.keys() != set(node_ids):
        raise RuntimeError("A layout method did not position every graph node.")

    positions = {
        node_id: Position(
            x=float(coordinates[node_id][0]), y=float(coordinates[node_id][1])
        )
        for node_id in node_ids
    }
    if any(
        not isfinite(position.x) or not isfinite(position.y)
        for position in positions.values()
    ):
        raise RuntimeError("A layout method returned a non-finite position.")

    return LayoutPreviewResponse(
        method=request.method,
        seed=request.seed,
        positions=positions,
    )


def check_limits(method: LayoutMethod, nodes: int, edges: int) -> None:
    if nodes > MAX_LAYOUT_NODES:
        raise LayoutLimitError(method, "nodes", nodes, MAX_LAYOUT_NODES)
    if edges > MAX_LAYOUT_EDGES:
        raise LayoutLimitError(method, "edges", edges, MAX_LAYOUT_EDGES)
    if method == "force_directed":
        if nodes > MAX_FORCE_NODES:
            raise LayoutLimitError(method, "nodes", nodes, MAX_FORCE_NODES)
        if edges > MAX_FORCE_EDGES:
            raise LayoutLimitError(method, "edges", edges, MAX_FORCE_EDGES)
    if method == "community":
        if nodes > MAX_COMMUNITY_NODES:
            raise LayoutLimitError(method, "nodes", nodes, MAX_COMMUNITY_NODES)
        if edges > MAX_COMMUNITY_EDGES:
            raise LayoutLimitError(method, "edges", edges, MAX_COMMUNITY_EDGES)


def _circular(node_ids: list[str]) -> dict[str, Coordinate]:
    count = len(node_ids)
    if count == 0:
        return {}
    if count == 1:
        return {node_ids[0]: (0.0, 0.0)}
    return {
        node_id: (
            cos(2 * pi * index / count),
            sin(2 * pi * index / count),
        )
        for index, node_id in enumerate(node_ids)
    }


def _grid(node_ids: list[str]) -> dict[str, Coordinate]:
    count = len(node_ids)
    if count == 0:
        return {}
    columns = max(1, int(sqrt(count)))
    while columns * columns < count:
        columns += 1
    raw = {
        node_id: (float(index % columns), float(index // columns))
        for index, node_id in enumerate(node_ids)
    }
    return _rescale(raw)


def _force_directed(
    graph: Graph, node_ids: list[str], seed: int
) -> dict[str, Coordinate]:
    """Fruchterman–Reingold forces in pure Python, with fixed work and seed."""
    count = len(node_ids)
    if count == 0:
        return {}
    if count == 1:
        return {node_ids[0]: (0.0, 0.0)}

    index = {node_id: offset for offset, node_id in enumerate(node_ids)}
    links: list[tuple[int, int]] = []
    # Each edge is one spring; direction and signed/valued edge weights are not
    # used by this geometric method. Parallel edges add parallel springs.
    for edge in graph.edges:
        left, right = index[edge.source], index[edge.target]
        if left != right:
            links.append((min(left, right), max(left, right)))
    links.sort()

    random = Random(seed)
    xs = [random.uniform(-1.0, 1.0) for _ in node_ids]
    ys = [random.uniform(-1.0, 1.0) for _ in node_ids]
    displacement_x = [0.0] * count
    displacement_y = [0.0] * count
    ideal_distance = sqrt(4.0 / count)
    temperature = 0.2
    cooling = temperature / FORCE_ITERATIONS

    for iteration in range(FORCE_ITERATIONS):
        for node in range(count):
            displacement_x[node] = 0.0
            displacement_y[node] = 0.0

        # Repulsion acts between every pair, including nodes in disconnected
        # components, so isolated components do not collapse onto one another.
        for left in range(count):
            for right in range(left + 1, count):
                delta_x = xs[left] - xs[right]
                delta_y = ys[left] - ys[right]
                distance = sqrt(delta_x * delta_x + delta_y * delta_y)
                if distance < 1e-9:
                    delta_x, delta_y, distance = 1e-9, 0.0, 1e-9
                magnitude = ideal_distance * ideal_distance / distance
                force_x = delta_x / distance * magnitude
                force_y = delta_y / distance * magnitude
                displacement_x[left] += force_x
                displacement_y[left] += force_y
                displacement_x[right] -= force_x
                displacement_y[right] -= force_y

        # Attraction is symmetric; directed arcs are displayed elsewhere.
        for left, right in links:
            delta_x = xs[left] - xs[right]
            delta_y = ys[left] - ys[right]
            distance = max(sqrt(delta_x * delta_x + delta_y * delta_y), 1e-9)
            magnitude = distance * distance / ideal_distance
            force_x = delta_x / distance * magnitude
            force_y = delta_y / distance * magnitude
            displacement_x[left] -= force_x
            displacement_y[left] -= force_y
            displacement_x[right] += force_x
            displacement_y[right] += force_y

        remaining = temperature - iteration * cooling
        for node in range(count):
            distance = sqrt(
                displacement_x[node] * displacement_x[node]
                + displacement_y[node] * displacement_y[node]
            )
            if distance > 0:
                step = min(distance, remaining) / distance
                xs[node] += displacement_x[node] * step
                ys[node] += displacement_y[node] * step

    return _rescale(dict(zip(node_ids, zip(xs, ys), strict=True)))


def _hierarchical(graph: Graph, node_ids: list[str]) -> dict[str, Coordinate]:
    if not node_ids:
        return {}
    if graph.settings.directed:
        components = _directed_components(graph, node_ids)
    else:
        components = _undirected_layers(graph, node_ids)
    return _place_components(components)


def _strong_components(graph: Graph, node_ids: list[str]) -> list[tuple[str, ...]]:
    if len(node_ids) >= 1_000:
        try:
            igraph = import_module("igraph")
        except ImportError, OSError:
            pass
        else:
            indices = {node: i for i, node in enumerate(node_ids)}
            edges = [
                (indices[e.source], indices[e.target])
                for e in graph.edges
                if e.source != e.target
            ]
            native = igraph.Graph(n=len(node_ids), edges=edges, directed=True)
            return [
                tuple(sorted(node_ids[i] for i in component))
                for component in native.connected_components(mode="strong")
            ]
    topology: nx.DiGraph[str] = nx.DiGraph()
    topology.add_nodes_from(node_ids)
    topology.add_edges_from(
        (edge.source, edge.target) for edge in graph.edges if edge.source != edge.target
    )
    return [
        tuple(sorted(component))
        for component in nx.strongly_connected_components(topology)
    ]


def _directed_components(
    graph: Graph, node_ids: list[str]
) -> list[tuple[int, tuple[str, ...]]]:
    components = _strong_components(graph, node_ids)
    components.sort(key=lambda component: component[0])
    component_index = {
        node_id: component_id
        for component_id, component in enumerate(components)
        for node_id in component
    }

    dag: nx.DiGraph[int] = nx.DiGraph()
    dag.add_nodes_from(range(len(components)))
    dag.add_edges_from(
        (component_index[edge.source], component_index[edge.target])
        for edge in graph.edges
        if edge.source != edge.target
        and component_index[edge.source] != component_index[edge.target]
    )
    indegrees = dict(dag.in_degree())
    ready: list[tuple[str, int]] = []
    for component_id, indegree in indegrees.items():
        if indegree == 0:
            heappush(ready, (components[component_id][0], component_id))

    levels = [0] * len(components)
    visited = 0
    while ready:
        layer: list[int] = []
        while ready:
            _, component_id = heappop(ready)
            layer.append(component_id)
        visited += len(layer)
        for component_id in layer:
            for target in sorted(
                dag.successors(component_id), key=lambda i: components[i][0]
            ):
                levels[target] = max(levels[target], levels[component_id] + 1)
                indegrees[target] -= 1
                if indegrees[target] == 0:
                    heappush(ready, (components[target][0], target))
    if visited != len(components):
        raise RuntimeError("Strongly connected component condensation was not acyclic.")

    grouped: dict[int, list[tuple[str, ...]]] = defaultdict(list)
    for component_id, component in enumerate(components):
        grouped[levels[component_id]].append(component)
    return [
        (level, component)
        for level in sorted(grouped)
        for component in sorted(grouped[level], key=lambda part: part[0])
    ]


def _undirected_layers(
    graph: Graph, node_ids: list[str]
) -> list[tuple[int, tuple[str, ...]]]:
    topology: nx.Graph[str] = nx.Graph()
    topology.add_nodes_from(node_ids)
    topology.add_edges_from(
        (edge.source, edge.target) for edge in graph.edges if edge.source != edge.target
    )
    layers: dict[int, list[str]] = defaultdict(list)
    depth: dict[str, int] = {}
    for root in node_ids:
        if root in depth:
            continue
        depth[root] = 0
        queue = [root]
        cursor = 0
        while cursor < len(queue):
            node_id = queue[cursor]
            cursor += 1
            for neighbor in sorted(topology.neighbors(node_id)):
                if neighbor not in depth:
                    depth[neighbor] = depth[node_id] + 1
                    queue.append(neighbor)
        for node_id in queue:
            layers[depth[node_id]].append(node_id)
    return [
        (level, (node_id,))
        for level in sorted(layers)
        for node_id in sorted(layers[level])
    ]


def _place_components(
    components: list[tuple[int, tuple[str, ...]]],
) -> dict[str, Coordinate]:
    by_layer: dict[int, list[tuple[str, ...]]] = defaultdict(list)
    for level, component in components:
        by_layer[level].append(component)

    positions: dict[str, Coordinate] = {}
    for level in sorted(by_layer):
        layer = sorted(by_layer[level], key=lambda component: component[0])
        radii = [min(0.45, 0.08 * sqrt(len(component))) for component in layer]
        widths = [2 * radius + 0.4 for radius in radii]
        total_width = sum(widths)
        left = -total_width / 2
        for component, radius, width in zip(layer, radii, widths, strict=True):
            center_x = left + width / 2
            center_y = -float(level)
            if len(component) == 1:
                positions[component[0]] = (center_x, center_y)
            else:
                for index, node_id in enumerate(component):
                    angle = 2 * pi * index / len(component)
                    positions[node_id] = (
                        center_x + radius * cos(angle),
                        center_y + radius * sin(angle),
                    )
            left += width
    return _rescale(positions, preserve_aspect=False)


def _community(graph: Graph, node_ids: list[str]) -> dict[str, Coordinate]:
    if not node_ids:
        return {}
    # Community detection uses an undirected, unweighted projection. Parallel
    # edges and reciprocal directed arcs contribute their multiplicity; loops
    # and signed/numeric edge weights are excluded from community strength.
    topology: nx.Graph[str] = nx.Graph()
    topology.add_nodes_from(node_ids)
    multiplicity: dict[tuple[str, str], int] = defaultdict(int)
    for edge in graph.edges:
        if edge.source == edge.target:
            continue
        source, target = sorted((edge.source, edge.target))
        pair = (source, target)
        multiplicity[pair] += 1
    topology.add_edges_from(
        (source, target, {"multiplicity": count})
        for (source, target), count in sorted(multiplicity.items())
    )

    if topology.number_of_edges() == 0:
        communities = [(node_id,) for node_id in node_ids]
    else:
        detected = nx.community.greedy_modularity_communities(
            topology, weight="multiplicity"
        )
        communities = [tuple(sorted(group)) for group in detected]
        communities.sort(key=lambda group: group[0])

    raw: dict[str, Coordinate] = {}
    count = len(communities)
    for community_index, community in enumerate(communities):
        if count == 1:
            center_x = center_y = 0.0
        else:
            angle = 2 * pi * community_index / count
            center_x, center_y = cos(angle), sin(angle)
        radius = min(0.24, 0.06 * sqrt(len(community)))
        if len(community) == 1:
            raw[community[0]] = (center_x, center_y)
        else:
            for node_index, node_id in enumerate(community):
                angle = 2 * pi * node_index / len(community)
                raw[node_id] = (
                    center_x + radius * cos(angle),
                    center_y + radius * sin(angle),
                )
    return _rescale(raw)


def _rescale(
    coordinates: dict[str, Coordinate], *, preserve_aspect: bool = True
) -> dict[str, Coordinate]:
    if not coordinates:
        return {}
    xs = [point[0] for point in coordinates.values()]
    ys = [point[1] for point in coordinates.values()]
    center_x = (min(xs) + max(xs)) / 2
    center_y = (min(ys) + max(ys)) / 2
    span_x = max(xs) - min(xs)
    span_y = max(ys) - min(ys)
    if preserve_aspect:
        scale = 2.0 / max(span_x, span_y, 1e-12)
        scale_x = scale_y = scale
    else:
        scale_x = 2.0 / max(span_x, 1e-12)
        scale_y = 2.0 / max(span_y, 1e-12)
    return {
        node_id: ((x - center_x) * scale_x, (y - center_y) * scale_y)
        for node_id, (x, y) in coordinates.items()
    }
