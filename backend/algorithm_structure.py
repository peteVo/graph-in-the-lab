from fractions import Fraction
from heapq import heapify, heappop, heappush

from backend.algorithm_models import (
    AlgorithmError,
    AlgorithmResult,
    Recorder,
    TraceMark,
    adjacency,
    edge_mark,
    graph_arcs,
    node_mark,
)
from backend.graph import Graph


def topological_order(graph: Graph, trace: Recorder) -> AlgorithmResult:
    if not graph.settings.directed:
        raise AlgorithmError("Topological sort requires a directed graph.")
    arcs = graph_arcs(graph, use_weights=False)
    nodes = sorted(node.id for node in graph.nodes)
    adjacent = adjacency(nodes, arcs)
    incoming = dict.fromkeys(nodes, 0)
    for arc in arcs:
        incoming[arc.target] += 1
    heap = [node for node in nodes if incoming[node] == 0]
    heapify(heap)
    trace.add(
        0,
        f"Add {len(heap)} zero-indegree nodes to the queue.",
        nodes=tuple(heap),
        marks=tuple(node_mark(node, "frontier") for node in heap),
    )
    order = []
    while heap:
        node = heappop(heap)
        order.append(node)
        trace.add(
            1,
            f"Append {node} to the ordering.",
            nodes=(node,),
            marks=(node_mark(node, "visited"),),
        )
        for arc in adjacent[node]:
            incoming[arc.target] -= 1
            ready = incoming[arc.target] == 0
            if ready:
                heappush(heap, arc.target)
            trace.add(
                2,
                f"Remove one incoming arc to {arc.target}.",
                nodes=(arc.target,),
                edges=(arc.id,),
                marks=(node_mark(arc.target, "frontier"),) if ready else (),
                value=incoming[arc.target],
            )
    if len(order) != len(nodes):
        raise AlgorithmError("The graph contains a directed cycle.")
    trace.add(3, "The ordering contains every node.", nodes=tuple(order))
    return AlgorithmResult(order=order)


def spanning_forest(graph: Graph, trace: Recorder) -> AlgorithmResult:
    if graph.settings.directed:
        raise AlgorithmError("Minimum spanning forest requires an undirected graph.")
    parents = {node.id: node.id for node in graph.nodes}
    sizes = dict.fromkeys(parents, 1)

    def component(node: str) -> str:
        while parents[node] != node:
            parents[node] = parents[parents[node]]
            node = parents[node]
        return node

    unique = {arc.id: arc for arc in graph_arcs(graph)}
    ordered = sorted(unique.values(), key=lambda arc: (arc.cost, arc.id))
    chosen = []
    cost = Fraction(0)
    trace.add(0, "Start with each node in its own component.")
    for arc in ordered:
        a = component(arc.source)
        b = component(arc.target)
        if a == b:
            trace.add(
                2,
                f"Skip {arc.id} because both ends are in the same component.",
                edges=(arc.id,),
                marks=(edge_mark(arc.id, "rejected"),),
            )
            continue
        if sizes[a] < sizes[b]:
            a, b = b, a
        parents[b] = a
        sizes[a] += sizes[b]
        chosen.append(arc.id)
        cost += arc.cost
        trace.add(
            1,
            f"Add {arc.id} to join two components.",
            nodes=(arc.source, arc.target),
            edges=(arc.id,),
            marks=(edge_mark(arc.id, "selected"),),
            value=cost,
        )
    trace.add(
        3,
        "The forest has a minimum spanning tree for each component.",
        edges=tuple(chosen),
        value=cost,
    )
    return AlgorithmResult(edges=chosen, value=float(cost))


def greedy_coloring(graph: Graph, trace: Recorder) -> AlgorithmResult:
    if graph.settings.directed:
        raise AlgorithmError("Graph coloring requires an undirected graph.")
    adjacent = {node.id: set[str]() for node in graph.nodes}
    for arc in graph_arcs(graph, use_weights=False):
        if arc.source == arc.target:
            raise AlgorithmError(
                "A graph with a self-loop has no proper vertex coloring."
            )
        adjacent[arc.source].add(arc.target)
    order = sorted(adjacent, key=lambda node: (-len(adjacent[node]), node))
    colors: dict[str, int] = {}
    trace.add(0, "Order vertices by descending degree, then by ID.", nodes=tuple(order))
    for node in order:
        used = {colors[neighbor] for neighbor in adjacent[node] if neighbor in colors}
        color = 0
        while color in used:
            color += 1
        colors[node] = color
        trace.add(
            1,
            f"Assign color {color + 1} to {node}.",
            nodes=(node,),
            marks=(TraceMark(entity="node", id=node, state="color", color=color),),
        )
    count = len(set(colors.values()))
    trace.add(2, f"The greedy coloring uses {count} colors.", value=count)
    return AlgorithmResult(order=order, colors=colors, value=float(count))
