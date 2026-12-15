from collections import deque
from fractions import Fraction
from heapq import heappop, heappush

from backend.algorithm_models import (
    AlgorithmError,
    AlgorithmResult,
    Arc,
    Recorder,
    adjacency,
    edge_mark,
    graph_arcs,
    node_mark,
)
from backend.graph import Graph


def _finish(
    trace: Recorder,
    line: int,
    source: str,
    target: str | None,
    parents: dict[str, Arc],
    order: list[str],
    distance: Fraction | None,
) -> AlgorithmResult:
    if target is None:
        edges = [arc.id for arc in parents.values()]
        trace.add(
            line,
            f"Reached {len(order)} nodes.",
            marks=tuple(edge_mark(edge, "selected") for edge in edges),
        )
        return AlgorithmResult(order=order, edges=edges)
    if target != source and target not in parents:
        trace.add(line, f"{target} is unreachable from {source}.", nodes=(target,))
        return AlgorithmResult(order=order, reachable=False)
    path = [target]
    edges = []
    while path[-1] != source:
        arc = parents[path[-1]]
        edges.append(arc.id)
        path.append(arc.source)
    path.reverse()
    edges.reverse()
    value = distance if distance is not None else Fraction(len(edges))
    trace.add(
        line,
        f"Path found from {source} to {target}.",
        nodes=tuple(path),
        edges=tuple(edges),
        value=value,
        marks=tuple(node_mark(node, "selected") for node in path)
        + tuple(edge_mark(edge, "selected") for edge in edges),
    )
    return AlgorithmResult(
        order=order, path=path, edges=edges, reachable=True, value=float(value)
    )


def breadth_first(
    graph: Graph, source: str, target: str | None, trace: Recorder
) -> AlgorithmResult:
    adjacent = adjacency(
        [node.id for node in graph.nodes], graph_arcs(graph, use_weights=False)
    )
    queue = deque([source])
    seen = {source}
    parents: dict[str, Arc] = {}
    order = []
    trace.add(
        0, f"Enqueue {source}.", nodes=(source,), marks=(node_mark(source, "frontier"),)
    )
    while queue:
        node = queue.popleft()
        order.append(node)
        trace.add(
            1,
            f"Visit {node} at the head of the queue.",
            nodes=(node,),
            marks=(node_mark(node, "visited"),),
        )
        for arc in adjacent[node]:
            if arc.target in seen:
                continue
            seen.add(arc.target)
            parents[arc.target] = arc
            queue.append(arc.target)
            trace.add(
                2,
                f"Discover and enqueue {arc.target}.",
                nodes=(arc.target,),
                edges=(arc.id,),
                marks=(
                    node_mark(arc.target, "frontier"),
                    edge_mark(arc.id, "frontier"),
                ),
            )
    return _finish(trace, 3, source, target, parents, order, None)


def depth_first(
    graph: Graph, source: str, target: str | None, trace: Recorder
) -> AlgorithmResult:
    adjacent = adjacency(
        [node.id for node in graph.nodes], graph_arcs(graph, use_weights=False)
    )
    stack = [(source, iter(adjacent[source]))]
    seen = {source}
    parents: dict[str, Arc] = {}
    order = [source]
    trace.add(
        0,
        f"Enter {source} and push its frame.",
        nodes=(source,),
        marks=(node_mark(source, "frontier"),),
    )
    while stack:
        node, neighbors = stack[-1]
        arc = next(neighbors, None)
        if arc is None:
            stack.pop()
            trace.add(
                2,
                f"Finish {node} and backtrack.",
                nodes=(node,),
                marks=(node_mark(node, "visited"),),
            )
        elif arc.target not in seen:
            seen.add(arc.target)
            parents[arc.target] = arc
            order.append(arc.target)
            stack.append((arc.target, iter(adjacent[arc.target])))
            trace.add(
                1,
                f"Follow {arc.id} and enter {arc.target}.",
                nodes=(node, arc.target),
                edges=(arc.id,),
                marks=(
                    node_mark(arc.target, "frontier"),
                    edge_mark(arc.id, "frontier"),
                ),
            )
    return _finish(trace, 3, source, target, parents, order, None)


def _lower_bound(graph: Graph, arcs: list[Arc], target: str) -> dict[str, Fraction]:
    positions = {
        node: (Fraction(str(p.x)), Fraction(str(p.y)))
        for node, p in graph.positions.items()
    }
    if len(positions) != len(graph.nodes):
        return dict.fromkeys((node.id for node in graph.nodes), Fraction(0))

    def span(a: str, b: str) -> Fraction:
        ax, ay = positions[a]
        bx, by = positions[b]
        return abs(ax - bx) + abs(ay - by)

    factors = [
        arc.cost / length
        for arc in arcs
        if (length := span(arc.source, arc.target)) > 0
    ]
    factor = min(factors, default=Fraction(0))
    return {node: factor * span(node, target) for node in positions}


def priority_path(
    graph: Graph,
    source: str,
    target: str,
    trace: Recorder,
    *,
    heuristic: bool,
) -> AlgorithmResult:
    arcs = graph_arcs(graph)
    for arc in arcs:
        if arc.cost < 0:
            raise AlgorithmError(f"Edge {arc.id} has a negative weight.")
    nodes = [node.id for node in graph.nodes]
    adjacent = adjacency(nodes, arcs)
    estimate = (
        _lower_bound(graph, arcs, target)
        if heuristic
        else dict.fromkeys(nodes, Fraction(0))
    )
    costs = {source: Fraction(0)}
    parents: dict[str, Arc] = {}
    heap = [(estimate[source], Fraction(0), source)]
    order = []
    trace.add(
        0,
        f"Set the starting distance of {source} to zero.",
        nodes=(source,),
        marks=(node_mark(source, "frontier"),),
        value=0,
    )
    while heap:
        _, cost, node = heappop(heap)
        if costs[node] != cost:
            continue
        order.append(node)
        trace.add(
            1,
            f"Expand {node} from the priority queue.",
            nodes=(node,),
            marks=(node_mark(node, "visited"),),
            value=cost,
        )
        if node == target:
            break
        for arc in adjacent[node]:
            candidate = cost + arc.cost
            if arc.target in costs and candidate >= costs[arc.target]:
                continue
            costs[arc.target] = candidate
            parents[arc.target] = arc
            heappush(heap, (candidate + estimate[arc.target], candidate, arc.target))
            trace.add(
                2,
                f"Improve the distance to {arc.target} through {arc.id}.",
                nodes=(node, arc.target),
                edges=(arc.id,),
                marks=(node_mark(arc.target, "frontier"),),
                value=candidate,
            )
    return _finish(trace, 3, source, target, parents, order, costs.get(target))


def bellman_ford(
    graph: Graph, source: str, target: str, trace: Recorder
) -> AlgorithmResult:
    arcs = graph_arcs(graph)
    costs = {source: Fraction(0)}
    parents: dict[str, Arc] = {}
    trace.add(
        0,
        f"Set the starting distance of {source} to zero.",
        nodes=(source,),
        marks=(node_mark(source, "visited"),),
        value=0,
    )
    for step in range(1, len(graph.nodes)):
        changed = False
        trace.add(1, f"Scan the arcs for improvements in pass {step}.")
        for arc in arcs:
            if arc.source not in costs:
                continue
            candidate = costs[arc.source] + arc.cost
            if arc.target in costs and candidate >= costs[arc.target]:
                continue
            costs[arc.target] = candidate
            parents[arc.target] = arc
            changed = True
            trace.add(
                2,
                f"Improve the distance to {arc.target} through {arc.id}.",
                nodes=(arc.source, arc.target),
                edges=(arc.id,),
                marks=(node_mark(arc.target, "visited"),),
                value=candidate,
            )
        if not changed:
            break
    for arc in arcs:
        if arc.source in costs and (
            arc.target not in costs or costs[arc.source] + arc.cost < costs[arc.target]
        ):
            raise AlgorithmError("A negative cycle is reachable from the source.")
    trace.add(3, "No reachable negative cycle can decrease these distances.")
    return _finish(trace, 4, source, target, parents, list(costs), costs.get(target))
