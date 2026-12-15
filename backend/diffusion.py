"""Synchronous graph dynamics. Conventions and equations are in docs/DIFFUSION.md."""

from collections.abc import Mapping
from math import cos, fsum, hypot, pi, sin
from random import Random
from typing import Literal

from pydantic import Field, model_validator

from backend.graph import EntityId, Graph, GraphModel
from backend.simulation_types import (
    NodeStates,
    ProcessState,
    Scalar,
    SimulationError,
    SimulationEvent,
    SimulationMode,
)


class DiffusionSettings(GraphModel):
    model: Literal["cascade", "threshold", "walk", "opinion", "phase"]
    initial: list[EntityId] = Field(min_length=1, max_length=500)
    excluded: list[EntityId] = Field(default_factory=list, max_length=500)
    probability: float = Field(default=0.5, ge=0, le=1)
    threshold: float = Field(default=0.5, ge=0, le=1)
    self_weight: float = Field(default=0.5, ge=0, le=1)
    coupling: float = Field(default=0.25, ge=0, le=1)

    @model_validator(mode="after")
    def disjoint_nodes(self) -> DiffusionSettings:
        chosen = self.initial + self.excluded
        if len(set(chosen)) != len(chosen):
            raise ValueError("Choose distinct initial and excluded nodes.")
        return self


class Diffusion:
    def __init__(self, graph: Graph, settings: DiffusionSettings) -> None:
        self.settings = settings
        self.initial_nodes = set(settings.initial)
        self.excluded = set(settings.excluded)
        nodes = {node.id for node in graph.nodes}
        if (self.initial_nodes | self.excluded) - nodes:
            raise SimulationError("Choose nodes from the simulation graph.")
        self.nodes = sorted(nodes - self.excluded)
        links: dict[str, set[str]] = {node: set() for node in self.nodes}
        for edge in graph.edges:
            a, b = edge.source, edge.target
            if a == b or a not in links or b not in links:
                continue
            if settings.model == "walk":
                links[a].add(b)
            else:
                links[b].add(a)
            if not graph.settings.directed:
                links[a].add(b)
                links[b].add(a)
        self.links = {key: sorted(items) for key, items in links.items()}

    def initial(self, mode: SimulationMode) -> ProcessState:
        if mode != "step":
            raise SimulationError("Diffusion models require synchronous updates.")
        selected = self.initial_nodes
        if self.settings.model == "walk":
            counts = {node: int(node in selected) for node in self.nodes}
            return self._walk(counts, counts)
        if self.settings.model in ("opinion", "phase"):
            value = pi / 2 if self.settings.model == "phase" else 1.0
            return self._continuous(
                {n: value if n in selected else 0.0 for n in self.nodes}
            )
        return self._activation(selected, selected)

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState:
        model = self.settings.model
        if model == "walk":
            counts = dict.fromkeys(self.nodes, 0)
            for node in self.nodes:
                links = self.links[node]
                for _ in range(self._count(states[node]["walkers"])):
                    counts[rng.choice(links) if links else node] += 1
            visits = {
                n: self._count(states[n]["visits"]) + counts[n] for n in self.nodes
            }
            return self._walk(counts, visits)
        if model in ("opinion", "phase"):
            values = {}
            for node in self.nodes:
                value = states[node]["value"]
                if not isinstance(value, float):
                    raise SimulationError("Invalid continuous state.")
                values[node] = value
            return self._continuous(
                {node: self._average(node, values) for node in self.nodes}
            )
        active = {node for node in self.nodes if states[node]["active"]}
        newly = set()
        for node in self.nodes:
            if node in active:
                continue
            links = self.links[node]
            if model == "cascade":
                # One attempt per newly active incoming neighbor, in sorted order.
                attempts = [
                    rng.random() < self.settings.probability
                    for source in links
                    if states[source]["new"]
                ]
                if any(attempts):
                    newly.add(node)
            else:
                fraction = sum(n in active for n in links) / len(links) if links else 0
                if fraction >= self.settings.threshold:
                    newly.add(node)
        return self._activation(active | newly, newly)

    @staticmethod
    def _count(value: Scalar) -> int:
        if type(value) is not int or value < 0:
            raise SimulationError("Invalid walker checkpoint.")
        return value

    def _average(self, node: str, values: dict[str, float]) -> float:
        links = self.links[node]
        old = values[node]
        if not links:
            return old
        if self.settings.model == "phase":
            delta = fsum(sin(values[n] - old) for n in links) / len(links)
            return old + self.settings.coupling * delta
        a = self.settings.self_weight
        mean = fsum(values[n] for n in links) / len(links)
        return a * old + (1 - a) * mean

    def _frame(self, states: NodeStates, metrics: dict[str, float]) -> ProcessState:
        for node in sorted(self.excluded):
            states[node] = {"excluded": True}
        metrics["participants"] = float(len(self.nodes))
        return ProcessState(states, metrics)

    def _activation(self, active: set[str], newly: set[str]) -> ProcessState:
        return self._frame(
            {n: {"active": n in active, "new": n in newly} for n in self.nodes},
            {
                "active": len(active),
                "newly_active": len(newly),
                "active_fraction": len(active) / len(self.nodes),
            },
        )

    def _walk(self, counts: dict[str, int], visits: dict[str, int]) -> ProcessState:
        return self._frame(
            {n: {"walkers": counts[n], "visits": visits[n]} for n in self.nodes},
            {
                "walkers": sum(counts.values()),
                "occupied": sum(v > 0 for v in counts.values()),
                "visited": sum(v > 0 for v in visits.values()),
            },
        )

    def _continuous(self, values: dict[str, float]) -> ProcessState:
        data = values.values()
        if self.settings.model == "phase":
            coherence = hypot(
                fsum(cos(v) for v in data), fsum(sin(v) for v in data)
            ) / len(data)
            metrics = {
                "coherence": min(1.0, coherence),
                "phase_range": max(data) - min(data),
            }
        else:
            metrics = {
                "mean_opinion": fsum(data) / len(data),
                "opinion_range": max(data) - min(data),
            }
        return self._frame({n: {"value": v} for n, v in values.items()}, metrics)
