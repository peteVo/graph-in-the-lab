"""Losses and effective edge weights from an analysis projection."""

from collections import defaultdict
from collections.abc import Callable
from typing import Literal

from backend.graph import Graph, GraphModel


class SourceLink(GraphModel):
    id: str
    source: str
    target: str
    weight: float | None


class MergedLink(GraphModel):
    inputs: list[SourceLink]
    effective_weight: float


class ProjectionLog(GraphModel):
    rule: Literal["distance", "strength", "hops", "topology"]
    directed: bool
    input_directed: bool
    removed_loops: list[SourceLink]
    merged: list[MergedLink]


def projection_log(
    graph: Graph,
    rule: Literal["distance", "strength", "hops", "topology"],
    directed: bool,
    effective_weight: Callable[[tuple[str, str]], float],
) -> ProjectionLog:
    """Read effective weights from the actual projected network."""
    groups: dict[tuple[str, str], list[SourceLink]] = defaultdict(list)
    loops = []
    for edge in sorted(graph.edges, key=lambda e: e.id):
        a, b = edge.source, edge.target
        link = SourceLink(id=edge.id, source=a, target=b, weight=edge.weight)
        if a == b:
            loops.append(link)
        else:
            groups[(a, b) if directed or a < b else (b, a)].append(link)
    return ProjectionLog(
        rule=rule,
        directed=directed,
        input_directed=graph.settings.directed,
        removed_loops=loops,
        merged=[
            MergedLink(inputs=links, effective_weight=effective_weight(pair))
            for pair, links in groups.items()
            if len(links) > 1
        ],
    )
