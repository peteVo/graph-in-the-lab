"""Synthetic, synchronous compartment models. See docs/COMPARTMENT-MODELS.md."""

from collections import Counter
from collections.abc import Mapping
from hashlib import sha256
from math import expm1, log1p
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


class Intervention(GraphModel):
    strategy: Literal["random", "degree"] = "random"
    count: int = Field(default=0, ge=0, le=500)


class CompartmentSettings(GraphModel):
    model: Literal["si", "sis", "sir", "seir"]
    infectious: list[EntityId] = Field(min_length=1, max_length=500)
    exposed: list[EntityId] = Field(default_factory=list, max_length=500)
    probability: float = Field(default=0.25, ge=0, le=1)
    infectious_ticks: int = Field(default=2, ge=1, le=1000)
    exposed_ticks: int = Field(default=1, ge=1, le=1000)
    contacts: Literal["network", "weighted", "mixing"] = "network"
    vaccination: Intervention = Field(default_factory=Intervention)
    isolation: Intervention = Field(default_factory=Intervention)

    @model_validator(mode="after")
    def initial_states(self) -> CompartmentSettings:
        if self.exposed and self.model != "seir":
            raise ValueError("Only SEIR has an exposed state.")
        assigned = self.infectious + self.exposed
        if len(set(assigned)) != len(assigned):
            raise ValueError("Assign each initial node only once.")
        return self


def _select(
    eligible: set[str],
    degree: dict[str, int],
    rule: Intervention,
    seed: int,
    name: str,
) -> set[str]:
    if rule.count > len(eligible):
        raise SimulationError(f"Only {len(eligible)} nodes are eligible for {name}.")
    if rule.strategy == "degree":
        return set(
            sorted(eligible, key=lambda node: (-degree[node], node))[: rule.count]
        )
    stream = sha256(f"compartments/1/{name}/{seed}".encode()).digest()
    return set(Random(stream).sample(sorted(eligible), rule.count))


class Compartments:
    def __init__(self, graph: Graph, settings: CompartmentSettings, seed: int) -> None:
        self.settings = settings
        self.nodes = sorted(node.id for node in graph.nodes)
        available = set(self.nodes)
        self.infectious = set(settings.infectious)
        self.exposed = set(settings.exposed)
        assigned = self.infectious | self.exposed
        if not assigned <= available:
            raise SimulationError("Choose initial states from nodes in the graph.")
        weighted = settings.contacts == "weighted"
        if weighted and not graph.settings.weighted:
            raise SimulationError("Weighted contacts require a weighted graph.")
        neighbors: dict[str, set[str]] = {node: set() for node in self.nodes}
        self.incoming: dict[str, list[tuple[str, float]]] = {
            node: [] for node in self.nodes
        }
        for edge in sorted(graph.edges, key=lambda item: item.id):
            a, b = edge.source, edge.target
            weight = edge.weight if weighted else 1.0
            if weight is None or not 0 <= weight <= 1000:
                raise SimulationError("Contact weights must be between 0 and 1,000.")
            if a == b:
                continue
            neighbors[a].add(b)
            neighbors[b].add(a)
            self.incoming[b].append((a, weight))
            if not graph.settings.directed:
                self.incoming[a].append((b, weight))
        degree = {node: len(others) for node, others in neighbors.items()}
        self.vaccinated = _select(
            available - assigned, degree, settings.vaccination, seed, "vaccination"
        )
        self.isolated = _select(
            available - self.vaccinated, degree, settings.isolation, seed, "isolation"
        )

    def initial(self, mode: SimulationMode) -> ProcessState:
        if mode != "step":
            raise SimulationError("Compartment models require synchronous updates.")
        states: NodeStates = {}
        for node in self.nodes:
            if node in self.infectious:
                label = "I"
            elif node in self.exposed:
                label = "E"
            elif node in self.vaccinated:
                label = "V"
            else:
                label = "S"
            states[node] = {"state": label, "age": 0, "isolated": node in self.isolated}
        return self._snapshot(states, 0)

    def _chance(self, node: str, active: set[str]) -> float:
        p = self.settings.probability
        if self.settings.contacts == "mixing":
            return p * len(active) / max(1, len(self.nodes) - 1)
        weight = sum(w for source, w in self.incoming[node] if source in active)
        if weight == 0 or p == 0:
            return 0
        if p == 1:
            return 1
        return -expm1(weight * log1p(-p))

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState:
        model = self.settings.model
        active = {
            node for node in self.nodes if states[node]["state"] == "I"
        } - self.isolated
        updated: NodeStates = {}
        cases = 0
        for node in self.nodes:
            label = states[node]["state"]
            age = states[node]["age"]
            if (
                type(age) is not int
                or age < 0
                or label not in ("S", "E", "I", "R", "V")
            ):
                raise SimulationError("Invalid compartment checkpoint.")
            if label == "S" and rng.random() < self._chance(node, active):
                label = "E" if model == "seir" else "I"
                age = 0
                cases += 1
            elif label == "E":
                age += 1
                if age >= self.settings.exposed_ticks:
                    label, age = "I", 0
            elif label == "I":
                age += 1
                if model != "si" and age >= self.settings.infectious_ticks:
                    label, age = "S" if model == "sis" else "R", 0
            updated[node] = {
                "state": label,
                "age": age,
                "isolated": node in self.isolated,
            }
        return self._snapshot(updated, cases)

    def _snapshot(self, states: NodeStates, cases: int) -> ProcessState:
        counts = Counter(state["state"] for state in states.values())
        metrics = {label: float(counts[label]) for label in "SEIRV"}
        metrics["new_cases"] = float(cases)
        metrics["isolated_infectious"] = float(
            sum(states[node]["state"] == "I" for node in self.isolated)
        )
        return ProcessState(states, metrics)
