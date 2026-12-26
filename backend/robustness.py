"""Structural removal and recovery curves. See docs/ROBUSTNESS.md."""

from collections.abc import Mapping
from math import fsum
from random import Random
from typing import Literal

import networkx as nx
from pydantic import Field

from backend.graph import Graph, GraphModel
from backend.simulation_types import (
    ProcessState,
    Scalar,
    SimulationError,
    SimulationEvent,
    SimulationMode,
)


class RobustnessSettings(GraphModel):
    model: Literal["robustness"]
    target: Literal["node", "edge"] = "node"
    strategy: Literal["random", "degree", "betweenness"] = "random"
    adaptive: bool = False
    removals: int = Field(ge=1, le=500)
    recovery: Literal["none", "reverse", "degree", "random"] = "none"

    @property
    def transitions(self) -> int:
        return self.removals * (1 if self.recovery == "none" else 2)


class Robustness:
    """A frame stores a sparse map of missing entity IDs to removal times."""

    def __init__(self, graph: Graph, settings: RobustnessSettings) -> None:
        if graph.settings.directed or any(e.source == e.target for e in graph.edges):
            raise SimulationError("Use an undirected network without loops.")
        if len(graph.nodes) > 150 or len(graph.edges) > 500:
            raise SimulationError("Robustness accepts up to 150 nodes and 500 edges.")
        self.settings = settings
        self.original: nx.Graph[str] = nx.Graph()
        self.original.add_nodes_from(sorted(n.id for n in graph.nodes))
        self.edges = {
            e.id: (e.source, e.target) for e in sorted(graph.edges, key=lambda e: e.id)
        }
        self.original.add_edges_from(self.edges.values())
        if self.original.number_of_edges() != len(self.edges):
            raise SimulationError("Remove parallel links before running robustness.")
        self.items = sorted(self.original if settings.target == "node" else self.edges)
        if settings.removals > len(self.items):
            raise SimulationError("The removal count exceeds the available elements.")
        if settings.adaptive and settings.strategy == "random":
            raise SimulationError("Random removal has no ranking to recompute.")
        self.degree = self._degree(self.original)
        self.static_scores: dict[str, float] | None = None

    def _remaining(self, absent: dict[str, int]) -> nx.Graph[str]:
        current = self.original.copy()
        if self.settings.target == "node":
            current.remove_nodes_from(absent)
        else:
            current.remove_edges_from(self.edges[item] for item in absent)
        return current

    def _degree(self, g: nx.Graph[str]) -> dict[str, float]:
        degrees = dict(g.degree())
        if self.settings.target == "node":
            return {n: float(degree) for n, degree in degrees.items()}
        return {
            key: float(degrees[a] + degrees[b])
            for key, (a, b) in self.edges.items()
            if g.has_edge(a, b)
        }

    def _scores(self, g: nx.Graph[str]) -> dict[str, float]:
        if self.settings.strategy == "degree":
            return self._degree(g)
        if self.settings.target == "node":
            return nx.betweenness_centrality(g, normalized=False, weight=None)
        scores = nx.edge_betweenness_centrality(g, normalized=False, weight=None)
        return {
            key: scores[(a, b)] if (a, b) in scores else scores[(b, a)]
            for key, (a, b) in self.edges.items()
            if g.has_edge(a, b)
        }

    def select_removal(self, absent: dict[str, int], rng: Random) -> str:
        choices = [item for item in self.items if item not in absent]
        if self.settings.strategy == "random":
            return rng.choice(choices)
        if self.settings.adaptive:
            scores = self._scores(self._remaining(absent))
        else:
            if self.static_scores is None:
                self.static_scores = self._scores(self.original)
            scores = self.static_scores
        return min(choices, key=lambda item: (-scores[item], item))

    def _restore(self, absent: dict[str, int], rng: Random) -> str:
        if self.settings.recovery == "reverse":
            return max(absent, key=lambda item: absent[item])
        if self.settings.recovery == "degree":
            return min(absent, key=lambda item: (-self.degree[item], item))
        return rng.choice(sorted(absent))

    def initial(self, mode: SimulationMode) -> ProcessState:
        if mode != "step":
            raise SimulationError(
                "Robustness uses discrete removal and recovery ticks."
            )
        return self._snapshot({})

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState:
        absent: dict[str, int] = {}
        for item, record in states.items():
            step = record["removed_at"]
            if type(step) is not int or step < 1:
                raise SimulationError("Invalid removal history.")
            absent[item] = step
        if time <= self.settings.removals:
            absent[self.select_removal(absent, rng)] = int(time)
        else:
            del absent[self._restore(absent, rng)]
        return self._snapshot(absent)

    def _snapshot(self, absent: dict[str, int]) -> ProcessState:
        graph = self._remaining(absent)
        original = len(self.original)
        remaining = len(graph)
        components = [len(c) for c in nx.connected_components(graph)]
        largest = max(components, default=0)
        reciprocal = fsum(
            1 / d
            for _, lengths in nx.all_pairs_shortest_path_length(graph)
            for d in lengths.values()
            if d
        )
        return ProcessState(
            states={
                item: {"removed_at": step} for item, step in sorted(absent.items())
            },
            metrics={
                "missing": len(absent),
                "fraction_removed": len(absent) / len(self.items),
                "remaining_nodes": remaining,
                "remaining_edges": graph.number_of_edges(),
                "components": len(components),
                "connected": float(len(components) == 1),
                "largest": largest,
                "largest_original": largest / original,
                "largest_remaining": largest / remaining if remaining else 0,
                "efficiency_original": reciprocal / (original * (original - 1))
                if original > 1
                else 0,
                "efficiency_remaining": reciprocal / (remaining * (remaining - 1))
                if remaining > 1
                else 0,
            },
        )
