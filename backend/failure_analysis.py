"""Exact single-element failure comparisons for saved graph revisions."""

import json
from hashlib import sha256
from typing import Literal, cast
from uuid import UUID

from pydantic import Field

from backend.calculation import Checkpoint, uninterrupted
from backend.graph import EntityId, Graph, GraphModel, UnsupportedGraph, require_graph
from backend.project_models import graph_digest

FAILURE_VERSION = "single-failure-1"
MAX_FAILURE_NODES = 150
MAX_FAILURE_EDGES = 500
FailureTarget = Literal["node", "edge"]


class FailureMetrics(GraphModel):
    nodes: int = Field(ge=0)
    edges: int = Field(ge=0)
    components: int = Field(ge=0)
    largest: int = Field(ge=0)
    reachable_pairs: int = Field(ge=0)


class FailureCase(GraphModel):
    id: EntityId
    metrics: FailureMetrics


class FailureReport(GraphModel):
    version: Literal["single-failure-1"]
    graph_id: UUID = Field(strict=False)
    revision: int = Field(ge=1)
    graph_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    target: FailureTarget
    baseline: FailureMetrics
    cases: list[FailureCase] = Field(max_length=MAX_FAILURE_EDGES)
    splits: int = Field(ge=0)
    result_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


class FailureAnalysisError(ValueError):
    """The graph is unsupported or exceeds exhaustive enumeration limits."""


def connectivity_metrics(
    nodes: set[str], adjacency: dict[str, set[str]], edges: int
) -> FailureMetrics:
    unseen = set(nodes)
    sizes: list[int] = []
    while unseen:
        start = min(unseen)
        unseen.remove(start)
        stack = [start]
        size = 0
        while stack:
            node = stack.pop()
            size += 1
            neighbors = adjacency[node] & unseen
            unseen.difference_update(neighbors)
            stack.extend(neighbors)
        sizes.append(size)
    return FailureMetrics(
        nodes=len(nodes),
        edges=edges,
        components=len(sizes),
        largest=max(sizes, default=0),
        reachable_pairs=sum(size * (size - 1) // 2 for size in sizes),
    )


def _canonical_result_hash(report: dict[str, object]) -> str:
    wire = json.dumps(
        report,
        ensure_ascii=False,
        allow_nan=False,
        sort_keys=True,
        separators=(",", ":"),
    )
    return sha256(wire.encode("utf-8")).hexdigest()


def compute_failure_report(
    graph: Graph,
    graph_id: UUID,
    revision: int,
    target: FailureTarget,
    *,
    checkpoint: Checkpoint = uninterrupted,
) -> FailureReport:
    """Compare each eligible single removal independently against the input graph."""
    version = cast(Literal["single-failure-1"], FAILURE_VERSION)
    if len(graph.nodes) > MAX_FAILURE_NODES or len(graph.edges) > MAX_FAILURE_EDGES:
        raise FailureAnalysisError(
            "Failure analysis is limited to 150 nodes and 500 edges."
        )
    try:
        require_graph(
            graph, directed=False, weighted=False, multigraph=False, self_loops=False
        )
    except UnsupportedGraph as error:
        raise FailureAnalysisError(
            "Failure analysis requires a simple, loop-free, undirected, "
            "unweighted graph."
        ) from error

    node_ids = {node.id for node in graph.nodes}
    edge_by_id = {edge.id: edge for edge in graph.edges}
    adjacency: dict[str, set[str]] = {node_id: set() for node_id in node_ids}
    for edge in graph.edges:
        adjacency[edge.source].add(edge.target)
        adjacency[edge.target].add(edge.source)
    baseline = connectivity_metrics(node_ids, adjacency, len(edge_by_id))

    candidates = sorted(edge_by_id if target == "edge" else node_ids)
    cases: list[FailureCase] = []
    splits = 0
    for candidate in candidates:
        checkpoint()
        if target == "edge":
            removed = edge_by_id[candidate]
            changed_adjacency = {
                node: neighbors.copy() for node, neighbors in adjacency.items()
            }
            changed_adjacency[removed.source].remove(removed.target)
            changed_adjacency[removed.target].remove(removed.source)
            metrics = connectivity_metrics(
                node_ids, changed_adjacency, len(edge_by_id) - 1
            )
        else:
            remaining_nodes = node_ids - {candidate}
            changed_adjacency = {
                node: adjacency[node] & remaining_nodes for node in remaining_nodes
            }
            incident_edges = len(adjacency[candidate])
            metrics = connectivity_metrics(
                remaining_nodes, changed_adjacency, len(edge_by_id) - incident_edges
            )
        cases.append(FailureCase(id=candidate, metrics=metrics))
        splits += metrics.components > baseline.components

    payload = {
        "version": version,
        "graph_id": graph_id,
        "revision": revision,
        "graph_sha256": graph_digest(graph),
        "target": target,
        "baseline": baseline,
        "cases": cases,
        "splits": splits,
    }
    canonical = {
        **payload,
        "graph_id": str(graph_id),
        "baseline": baseline.model_dump(mode="json"),
        "cases": [case.model_dump(mode="json") for case in cases],
    }
    return FailureReport(
        version=version,
        graph_id=graph_id,
        revision=revision,
        graph_sha256=graph_digest(graph),
        target=target,
        baseline=baseline,
        cases=cases,
        splits=splits,
        result_sha256=_canonical_result_hash(canonical),
    )
