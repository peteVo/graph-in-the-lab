"""Matched disruption and recovery comparisons for saved graph revisions."""

from collections.abc import Sequence
from random import Random
from typing import Literal

from pydantic import Field

from backend.calculation import Checkpoint, uninterrupted
from backend.failure_analysis import (
    MAX_FAILURE_EDGES,
    MAX_FAILURE_NODES,
    FailureAnalysisError,
    FailureMetrics,
    connectivity_metrics,
)
from backend.graph import EntityId, Graph, GraphModel, UnsupportedGraph, require_graph
from backend.project_models import graph_digest
from backend.simulation import SimulationGraphRef

DISRUPTION_VERSION = "matched-disruption-1"


class DisruptionDesign(GraphModel):
    source: SimulationGraphRef
    damage: list[EntityId] = Field(min_length=1, max_length=MAX_FAILURE_EDGES)
    seed: int = Field(ge=0, le=2**32 - 1)
    draws: int = Field(ge=1, le=100)


class DamageState(GraphModel):
    step: int = Field(ge=0)
    edge_id: EntityId | None
    reachable_pairs: int = Field(ge=0)
    fraction: float | None = Field(ge=0, le=1)


class RepairState(GraphModel):
    step: int = Field(ge=0)
    edge_id: EntityId | None
    recovered_pairs: int = Field(ge=0)
    reachable_pairs: int = Field(ge=0)
    fraction: float | None = Field(ge=0, le=1)


class DamageSequence(GraphModel):
    states: list[DamageState]
    area: float | None = Field(ge=0, le=1)


class RepairSequence(GraphModel):
    order: list[EntityId]
    states: list[RepairState]
    area: float | None = Field(ge=0, le=1)


class RandomEdgeSubset(GraphModel):
    edge_ids: list[EntityId]
    reachable_pairs: int = Field(ge=0)


class DisruptionReport(GraphModel):
    version: Literal["matched-disruption-1"]
    design: DisruptionDesign
    graph_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    original_pairs: int = Field(ge=0)
    damage: DamageSequence
    reverse_repair: RepairSequence
    degree_repair: RepairSequence
    whole_area_reverse: float | None = Field(ge=0, le=1)
    whole_area_degree: float | None = Field(ge=0, le=1)
    random_subsets: list[RandomEdgeSubset] = Field(max_length=100)


def _fraction(pairs: int, original_pairs: int) -> float | None:
    return pairs / original_pairs if original_pairs else None


def _area(states: Sequence[DamageState | RepairState]) -> float | None:
    steps = len(states) - 1
    if steps <= 0:
        return None
    fractions = [state.fraction for state in states]
    if any(fraction is None for fraction in fractions):
        return None
    numeric = [fraction for fraction in fractions if fraction is not None]
    total = sum(
        (numeric[index - 1] + numeric[index]) / 2 for index in range(1, len(numeric))
    )
    return total / steps


def _metrics_for_edges(
    node_ids: set[str],
    active_edges: set[str],
    edge_by_id: dict[str, tuple[str, str]],
) -> FailureMetrics:
    changed: dict[str, set[str]] = {node: set() for node in node_ids}
    for edge_id in active_edges:
        source, target = edge_by_id[edge_id]
        changed[source].add(target)
        changed[target].add(source)
    return connectivity_metrics(node_ids, changed, len(active_edges))


def _repair_sequence(
    order: list[str],
    damaged_edges: set[str],
    node_ids: set[str],
    edge_by_id: dict[str, tuple[str, str]],
    original_pairs: int,
    checkpoint: Checkpoint,
) -> RepairSequence:
    active_edges = damaged_edges.copy()
    initial = _metrics_for_edges(node_ids, active_edges, edge_by_id)
    states: list[RepairState] = [
        RepairState(
            step=0,
            edge_id=None,
            recovered_pairs=0,
            reachable_pairs=initial.reachable_pairs,
            fraction=_fraction(initial.reachable_pairs, original_pairs),
        )
    ]
    previous_pairs = initial.reachable_pairs
    for step, edge_id in enumerate(order, start=1):
        checkpoint()
        active_edges.add(edge_id)
        pair_count = _metrics_for_edges(
            node_ids, active_edges, edge_by_id
        ).reachable_pairs
        states.append(
            RepairState(
                step=step,
                edge_id=edge_id,
                recovered_pairs=pair_count - previous_pairs,
                reachable_pairs=pair_count,
                fraction=_fraction(pair_count, original_pairs),
            )
        )
        previous_pairs = pair_count
    return RepairSequence(order=order, states=states, area=_area(states))


def compare_repairs(
    graph: Graph, design: DisruptionDesign, *, checkpoint: Checkpoint = uninterrupted
) -> DisruptionReport:
    """Score matched edge damage, two repair orders, and size-matched controls."""
    if len(graph.nodes) > MAX_FAILURE_NODES or len(graph.edges) > MAX_FAILURE_EDGES:
        raise FailureAnalysisError(
            "Disruption analysis is limited to 150 nodes and 500 edges."
        )
    try:
        require_graph(
            graph, directed=False, weighted=False, multigraph=False, self_loops=False
        )
    except UnsupportedGraph as error:
        raise FailureAnalysisError(
            "Disruption analysis requires a simple, loop-free, undirected, "
            "unweighted graph."
        ) from error

    damage = design.damage
    if len(damage) != len(set(damage)):
        raise FailureAnalysisError("Damage edge IDs must be unique and in order.")
    edge_by_id = {edge.id: (edge.source, edge.target) for edge in graph.edges}
    missing = [edge_id for edge_id in damage if edge_id not in edge_by_id]
    if missing:
        raise FailureAnalysisError(
            f"Damage edge ID '{missing[0]}' is not present in the graph."
        )
    if not damage:
        raise FailureAnalysisError("At least one damage edge ID is required.")

    node_ids = {node.id for node in graph.nodes}
    adjacency: dict[str, set[str]] = {node_id: set() for node_id in node_ids}
    for source, target in edge_by_id.values():
        adjacency[source].add(target)
        adjacency[target].add(source)
    original = connectivity_metrics(node_ids, adjacency, len(edge_by_id))
    original_pairs = original.reachable_pairs

    active_edges = set(edge_by_id)
    damage_states: list[DamageState] = [
        DamageState(
            step=0,
            edge_id=None,
            reachable_pairs=original_pairs,
            fraction=_fraction(original_pairs, original_pairs),
        )
    ]
    for step, edge_id in enumerate(damage, start=1):
        checkpoint()
        active_edges.remove(edge_id)
        pair_count = _metrics_for_edges(
            node_ids, active_edges, edge_by_id
        ).reachable_pairs
        damage_states.append(
            DamageState(
                step=step,
                edge_id=edge_id,
                reachable_pairs=pair_count,
                fraction=_fraction(pair_count, original_pairs),
            )
        )
    damage_curve = DamageSequence(
        states=damage_states,
        area=_area(damage_states),
    )

    reverse_order = list(reversed(damage))
    degree = {node_id: len(neighbors) for node_id, neighbors in adjacency.items()}
    degree_order = sorted(
        damage,
        key=lambda edge_id: (
            -(degree[edge_by_id[edge_id][0]] + degree[edge_by_id[edge_id][1]]),
            edge_id,
        ),
    )
    reverse_repair = _repair_sequence(
        reverse_order,
        active_edges,
        node_ids,
        edge_by_id,
        original_pairs,
        checkpoint,
    )
    degree_repair = _repair_sequence(
        degree_order,
        active_edges,
        node_ids,
        edge_by_id,
        original_pairs,
        checkpoint,
    )
    whole_reverse_states: list[DamageState | RepairState] = [
        *damage_states,
        *reverse_repair.states[1:],
    ]
    whole_degree_states: list[DamageState | RepairState] = [
        *damage_states,
        *degree_repair.states[1:],
    ]
    whole_reverse = _area(whole_reverse_states)
    whole_degree = _area(whole_degree_states)

    rng = Random(design.seed)
    sorted_ids = sorted(edge_by_id)
    subsets: list[RandomEdgeSubset] = []
    for _ in range(design.draws):
        checkpoint()
        sample = sorted(rng.sample(sorted_ids, len(damage)))
        subset_edges = set(edge_by_id) - set(sample)
        subset_metrics = _metrics_for_edges(node_ids, subset_edges, edge_by_id)
        subsets.append(
            RandomEdgeSubset(
                edge_ids=sample, reachable_pairs=subset_metrics.reachable_pairs
            )
        )

    return DisruptionReport(
        version="matched-disruption-1",
        design=design,
        graph_sha256=graph_digest(graph),
        original_pairs=original_pairs,
        damage=damage_curve,
        reverse_repair=reverse_repair,
        degree_repair=degree_repair,
        whole_area_reverse=whole_reverse,
        whole_area_degree=whole_degree,
        random_subsets=subsets,
    )
