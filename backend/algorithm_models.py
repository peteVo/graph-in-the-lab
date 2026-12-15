from dataclasses import dataclass
from fractions import Fraction
from typing import Literal

from pydantic import Field

from backend.graph import EntityId, Graph, GraphModel

AlgorithmMethod = Literal[
    "bfs",
    "dfs",
    "dijkstra",
    "bellman_ford",
    "astar",
    "topological",
    "mst",
    "maximum_flow",
    "coloring",
]
MarkState = Literal["frontier", "visited", "selected", "rejected", "color"]
MAX_NODES = 128
MAX_EDGES = 768
MAX_STEPS = 4_000


class AlgorithmError(ValueError):
    """The algorithm cannot run on the supplied graph or within the trace budget."""


class AlgorithmRequest(GraphModel):
    graph: Graph
    method: AlgorithmMethod
    source: EntityId | None = None
    target: EntityId | None = None


class TraceMark(GraphModel):
    entity: Literal["node", "edge"]
    id: EntityId
    state: MarkState
    color: int | None = None


class TraceStep(GraphModel):
    line: int
    message: str
    nodes: list[EntityId]
    edges: list[EntityId]
    marks: list[TraceMark]
    value: float | None = None


class AlgorithmResult(GraphModel):
    order: list[EntityId] = Field(default_factory=list)
    path: list[EntityId] = Field(default_factory=list)
    edges: list[EntityId] = Field(default_factory=list)
    reachable: bool | None = None
    value: float | None = None
    colors: dict[str, int] = Field(default_factory=dict)
    flows: dict[str, float] = Field(default_factory=dict)
    source_side: list[EntityId] = Field(default_factory=list)
    target_side: list[EntityId] = Field(default_factory=list)


class AlgorithmTrace(GraphModel):
    method: AlgorithmMethod
    title: str
    complexity: str
    pseudocode: list[str]
    steps: list[TraceStep]
    result: AlgorithmResult
    unit: str | None = None


class Recorder:
    def __init__(self) -> None:
        self.steps: list[TraceStep] = []

    def add(
        self,
        line: int,
        message: str,
        *,
        nodes: tuple[str, ...] = (),
        edges: tuple[str, ...] = (),
        marks: tuple[TraceMark, ...] = (),
        value: Fraction | int | None = None,
    ) -> None:
        if len(self.steps) >= MAX_STEPS:
            raise AlgorithmError("The trace exceeded 4,000 steps. Try a smaller graph.")
        self.steps.append(
            TraceStep(
                line=line,
                message=message,
                nodes=list(nodes),
                edges=list(edges),
                marks=list(marks),
                value=float(value) if value is not None else None,
            )
        )


@dataclass(frozen=True)
class Arc:
    id: str
    source: str
    target: str
    cost: Fraction


def graph_arcs(graph: Graph, *, use_weights: bool = True) -> list[Arc]:
    arcs = []
    for edge in graph.edges:
        weight = edge.weight if use_weights and edge.weight is not None else 1
        if abs(weight) > 1e12:
            raise AlgorithmError(f"Edge {edge.id} has a weight outside ±1e12.")
        cost = Fraction(str(weight))
        arcs.append(Arc(edge.id, edge.source, edge.target, cost))
        if not graph.settings.directed and edge.source != edge.target:
            arcs.append(Arc(edge.id, edge.target, edge.source, cost))
    return sorted(arcs, key=lambda arc: (arc.source, arc.target, arc.id))


def adjacency(node_ids: list[str], arcs: list[Arc]) -> dict[str, list[Arc]]:
    neighbors: dict[str, list[Arc]] = {node: [] for node in node_ids}
    for arc in arcs:
        neighbors[arc.source].append(arc)
    return neighbors


def node_mark(node: str, state: MarkState) -> TraceMark:
    return TraceMark(entity="node", id=node, state=state)


def edge_mark(edge: str, state: MarkState) -> TraceMark:
    return TraceMark(entity="edge", id=edge, state=state)
