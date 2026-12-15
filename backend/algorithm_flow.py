from collections import defaultdict, deque
from fractions import Fraction

from backend.algorithm_models import (
    AlgorithmError,
    AlgorithmResult,
    Arc,
    Recorder,
    edge_mark,
    graph_arcs,
    node_mark,
)
from backend.graph import Graph

type Pair = tuple[str, str]


def _bfs(
    source: str,
    target: str,
    neighbors: dict[str, list[str]],
    residual: dict[Pair, Fraction],
) -> dict[str, str]:
    parents: dict[str, str] = {source: source}
    queue = deque([source])
    while queue and target not in parents:
        node = queue.popleft()
        for neighbor in neighbors[node]:
            if neighbor not in parents and residual[node, neighbor] > 0:
                parents[neighbor] = node
                queue.append(neighbor)
    return parents


def maximum_flow(
    graph: Graph, source: str, target: str, trace: Recorder
) -> AlgorithmResult:
    if not graph.settings.directed:
        raise AlgorithmError("Maximum flow requires a directed graph.")
    if source == target:
        raise AlgorithmError("Choose a different source and target for maximum flow.")
    originals: dict[Pair, list[Arc]] = defaultdict(list)
    capacity: dict[Pair, Fraction] = defaultdict(Fraction)
    pairs = {node.id: set[str]() for node in graph.nodes}
    for arc in graph_arcs(graph):
        if arc.cost < 0:
            raise AlgorithmError(f"Edge {arc.id} has a negative capacity.")
        if arc.source == arc.target:
            continue
        originals[arc.source, arc.target].append(arc)
        capacity[arc.source, arc.target] += arc.cost
        pairs[arc.source].add(arc.target)
        pairs[arc.target].add(arc.source)
    neighbors = {node: sorted(adjacent) for node, adjacent in pairs.items()}
    residual = {
        (a, b): capacity.get((a, b), Fraction(0))
        for a in neighbors
        for b in neighbors[a]
    }
    total = Fraction(0)
    trace.add(
        0,
        "Start at zero flow and build the residual network.",
        nodes=(source, target),
        value=0,
    )
    while True:
        parents = _bfs(source, target, neighbors, residual)
        if target not in parents:
            break
        path = [target]
        arcs = []
        while path[-1] != source:
            node = path[-1]
            parent = parents[node]
            arcs.append((parent, node))
            path.append(parent)
        path.reverse()
        arcs.reverse()
        amount = min(residual[pair] for pair in arcs)
        edges: list[str] = []
        for a, b in arcs:
            forward = originals.get((a, b), [])
            backward = originals.get((b, a), [])
            edges.extend(arc.id for arc in forward + backward)
            residual[a, b] -= amount
            residual[b, a] += amount
        total += amount
        trace.add(
            1,
            "Augment along a shortest residual path by its bottleneck capacity.",
            nodes=tuple(path),
            edges=tuple(edges),
            value=amount,
        )
        trace.add(
            2,
            "Update forward and reverse residual capacities.",
            nodes=tuple(path),
            edges=tuple(edges),
            value=total,
        )

    cut = []
    flows = dict.fromkeys((edge.id for edge in graph.edges), 0.0)
    for (a, b), originals_for_pair in originals.items():
        remaining = max(Fraction(0), capacity[a, b] - residual[a, b])
        for arc in originals_for_pair:
            amount = min(remaining, arc.cost)
            flows[arc.id] = float(amount)
            remaining -= amount
            if a in parents and b not in parents:
                cut.append(arc.id)
    source_side = sorted(parents)
    target_side = sorted(set(neighbors) - set(parents))
    cut.sort()
    trace.add(
        3,
        "Residual reachability identifies a minimum cut.",
        nodes=tuple(source_side),
        edges=tuple(cut),
        value=total,
        marks=tuple(node_mark(node, "visited") for node in source_side)
        + tuple(edge_mark(edge, "selected") for edge in cut),
    )
    return AlgorithmResult(
        value=float(total),
        edges=cut,
        flows=flows,
        source_side=source_side,
        target_side=target_side,
    )
