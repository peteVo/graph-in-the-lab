from dataclasses import dataclass

from backend.algorithm_flow import maximum_flow
from backend.algorithm_models import (
    MAX_EDGES,
    MAX_NODES,
    AlgorithmError,
    AlgorithmMethod,
    AlgorithmRequest,
    AlgorithmTrace,
    Recorder,
)
from backend.algorithm_paths import (
    bellman_ford,
    breadth_first,
    depth_first,
    priority_path,
)
from backend.algorithm_structure import (
    greedy_coloring,
    spanning_forest,
    topological_order,
)


@dataclass(frozen=True)
class Method:
    title: str
    complexity: str
    pseudocode: tuple[str, ...]


METHODS: dict[AlgorithmMethod, Method] = {
    "bfs": Method(
        "Breadth-first search",
        "O(V + E)",
        (
            "Mark and enqueue source",
            "Dequeue and visit the first node",
            "For each unseen neighbor, store its parent and enqueue it",
            "Return the traversal tree or the path to the target",
        ),
    ),
    "dfs": Method(
        "Depth-first search",
        "O(V + E)",
        (
            "Mark source and push its frame",
            "Store the parent of an unseen neighbor and push its frame",
            "Finish the current frame when no unseen neighbor remains",
            "Return the traversal tree or the path to the target",
        ),
    ),
    "dijkstra": Method(
        "Dijkstra",
        "O((V + E) log E)",
        (
            "Set distance[source] = 0 and enqueue source",
            "Extract the vertex with the least current distance",
            "Relax outgoing arcs and enqueue each improved distance",
            "Return the target path and distance or report it unreachable",
        ),
    ),
    "bellman_ford": Method(
        "Bellman–Ford",
        "O(VE)",
        (
            "Set distance[source] = 0 and all other distances to infinity",
            "Scan the arcs up to V − 1 times",
            "Update distances and parents when an arc improves a path",
            "Reject a negative cycle reachable from source",
            "Return the target path and distance or report it unreachable",
        ),
    ),
    "astar": Method(
        "A* search",
        "O((V + E) log E)",
        (
            "Set g[source] = 0 and compute the coordinate lower bounds h",
            "Extract the vertex with the least g + h",
            "Relax outgoing arcs and update g and the queue",
            "Return the target path and distance or report it unreachable",
        ),
    ),
    "topological": Method(
        "Topological sort",
        "O(E + V log V)",
        (
            "Count incoming arcs and enqueue all zero-indegree vertices",
            "Remove the lowest-ID ready vertex and append it to the order",
            "Remove outgoing arcs and enqueue newly ready vertices",
            "Return the order if it contains every vertex",
        ),
    ),
    "mst": Method(
        "Minimum spanning forest",
        "O(V + E log E)",
        (
            "Initialize singleton components and sort edges by cost",
            "Add edges that join different components and union the components",
            "Skip edges whose endpoints are already in one component",
            "Return the selected forest and its total cost",
        ),
    ),
    "maximum_flow": Method(
        "Maximum flow and minimum cut",
        "O(VE²)",
        (
            "Initialize zero flow and residual capacities",
            "Find a shortest residual path and determine its bottleneck",
            "Increase flow and update both directions of the residual network",
            "When the sink is unreachable, return the flow and residual cut",
        ),
    ),
    "coloring": Method(
        "Greedy graph coloring",
        "O(V log V + E)",
        (
            "Order vertices by descending degree and then by ID",
            "Assign the smallest available color to each vertex",
            "Return the color of each vertex and the number of colors used",
        ),
    ),
}


def run_algorithm(request: AlgorithmRequest) -> AlgorithmTrace:
    graph, method = request.graph, request.method
    if len(graph.nodes) > MAX_NODES or len(graph.edges) > MAX_EDGES:
        raise AlgorithmError(
            "Use a graph with at most 128 nodes and 768 edges for animation."
        )
    trace = Recorder()
    specification = METHODS[method]
    unit = None
    if method == "topological":
        result = topological_order(graph, trace)
    elif method == "mst":
        result = spanning_forest(graph, trace)
        unit = graph.settings.weight_unit if graph.settings.weighted else "edges"
    elif method == "coloring":
        result = greedy_coloring(graph, trace)
        unit = "colors"
    else:
        source, target = request.source, request.target
        nodes = {node.id for node in graph.nodes}
        if source is None or source not in nodes:
            raise AlgorithmError("Choose a source node from the graph.")
        if target is not None and target not in nodes:
            raise AlgorithmError("Choose a target node from the graph.")
        unit = graph.settings.weight_unit if graph.settings.weighted else "hops"
        if method == "bfs":
            result = breadth_first(graph, source, target, trace)
            unit = "hops"
        elif method == "dfs":
            result = depth_first(graph, source, target, trace)
            unit = "tree hops"
        else:
            if target is None:
                raise AlgorithmError("Choose a target node from the graph.")
            if method == "bellman_ford":
                result = bellman_ford(graph, source, target, trace)
            elif method == "maximum_flow":
                result = maximum_flow(graph, source, target, trace)
                unit = graph.settings.weight_unit or "units of flow"
            else:
                result = priority_path(
                    graph, source, target, trace, heuristic=method == "astar"
                )
    return AlgorithmTrace(
        method=method,
        title=specification.title,
        complexity=specification.complexity,
        pseudocode=list(specification.pseudocode),
        steps=trace.steps,
        result=result,
        unit=unit,
    )
