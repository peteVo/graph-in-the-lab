from collections.abc import Mapping
from hashlib import sha256
from random import Random
from typing import Literal
from uuid import UUID

from pydantic import Field, model_validator

from backend.compartments import Compartments, CompartmentSettings
from backend.diffusion import Diffusion, DiffusionSettings
from backend.graph import EntityId, Graph, GraphModel
from backend.robustness import Robustness, RobustnessSettings
from backend.simulation_types import (
    Process,
    ProcessState,
    Scalar,
    SimulationError,
    SimulationEvent,
    SimulationFrame,
    SimulationMode,
)

MAX_NODES = 500
MAX_EDGES = 4_000
MAX_STATE_VALUES = 200_000
ENGINE_VERSION = "1"
RNG_VERSION = "sha256-step-python-random-v1"


def step_rng(seed: int, step: int) -> Random:
    """Independent deterministic stream for one simulation step."""
    material = sha256(f"graph-in-the-lab/{RNG_VERSION}/{seed}/{step}".encode()).digest()
    return Random(int.from_bytes(material, byteorder="big"))


class SimulationGraphRef(GraphModel):
    id: UUID = Field(strict=False)
    revision: int = Field(ge=1)


class TokenWalkSettings(GraphModel):
    model: Literal["token_walk"] = "token_walk"
    source: EntityId
    tokens: int = Field(default=10, ge=1, le=10_000)


class SimulationSettings(GraphModel):
    mode: SimulationMode = "step"
    seed: int = Field(default=1, ge=0, le=2**31 - 1)
    transitions: int = Field(default=100, ge=1, le=1_000)
    process: (
        TokenWalkSettings | CompartmentSettings | DiffusionSettings | RobustnessSettings
    )


class SimulationRequest(GraphModel):
    start_paused: bool = False
    graph: Graph | None = None
    project: SimulationGraphRef | None = None
    settings: SimulationSettings

    @model_validator(mode="after")
    def graph_source(self) -> SimulationRequest:
        if (self.graph is None) == (self.project is None):
            raise ValueError("Choose one graph snapshot or a saved graph revision.")
        return self


class SimulationEngine:
    """Advance a local process using the graph, model parameters and last snapshot."""

    def __init__(self, process: Process, settings: SimulationSettings) -> None:
        self.process = process
        self.settings = settings

    def initial(self) -> SimulationFrame:
        return self._snapshot(0, 0, self.process.initial(self.settings.mode))

    def complete(self, frame: SimulationFrame) -> bool:
        return frame.step >= self.settings.transitions or (
            self.settings.mode == "event" and not frame.events
        )

    def advance(self, frame: SimulationFrame) -> SimulationFrame | None:
        if self.complete(frame):
            return None
        step = frame.step + 1
        rng = step_rng(self.settings.seed, step)
        event = frame.events[0] if self.settings.mode == "event" else None
        time = event.time if event else frame.time + 1
        updated = self.process.update(frame.states, rng, time, event)
        if event:
            updated = ProcessState(
                updated.states, updated.metrics, (*frame.events[1:], *updated.events)
            )
        return self._snapshot(step, time, updated)

    @staticmethod
    def _snapshot(step: int, time: float, state: ProcessState) -> SimulationFrame:
        if any(event.time < time for event in state.events):
            raise SimulationError(
                "A process scheduled an event before the current model time."
            )
        return SimulationFrame(
            step=step,
            time=time,
            states=state.states,
            metrics=state.metrics,
            events=sorted(state.events, key=lambda event: event.time),
        )


class TokenWalk:
    def __init__(self, graph: Graph, settings: TokenWalkSettings) -> None:
        nodes = sorted(node.id for node in graph.nodes)
        if settings.source not in nodes:
            raise SimulationError("Choose a source node from the graph.")
        neighbors: dict[str, set[str]] = {node: set() for node in nodes}
        for edge in graph.edges:
            neighbors[edge.source].add(edge.target)
            if not graph.settings.directed:
                neighbors[edge.target].add(edge.source)
        self.neighbors = {node: sorted(targets) for node, targets in neighbors.items()}
        self.settings = settings

    def initial(self, mode: SimulationMode) -> ProcessState:
        counts = dict.fromkeys(self.neighbors, 0)
        counts[self.settings.source] = self.settings.tokens
        return self._state(counts, 0, 0, mode == "event")

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState:
        counts = {}
        for node in self.neighbors:
            value = states[node]["tokens"]
            if type(value) is not int or value < 0:
                raise SimulationError("A token count must be a nonnegative integer.")
            counts[node] = value
        sources = [
            node for node, count in counts.items() if count and self.neighbors[node]
        ]
        if event is not None and sources:
            sources = [rng.choice(sources)]
        for node in sources:
            target = rng.choice(self.neighbors[node])
            counts[node] -= 1
            counts[target] += 1
        return self._state(counts, len(sources), time, event is not None)

    def _state(
        self, counts: dict[str, int], moved: int, time: float, event_mode: bool
    ) -> ProcessState:
        events: tuple[SimulationEvent, ...] = ()
        if event_mode and any(
            count and self.neighbors[node] for node, count in counts.items()
        ):
            events = (SimulationEvent(time=time + 1, action="move_token"),)
        return ProcessState(
            states={node: {"tokens": count} for node, count in counts.items()},
            metrics={
                "total_tokens": float(sum(counts.values())),
                "occupied_nodes": float(sum(count > 0 for count in counts.values())),
                "moves": float(moved),
            },
            events=events,
        )


def build_simulation(graph: Graph, settings: SimulationSettings) -> SimulationEngine:
    if len(graph.nodes) > MAX_NODES or len(graph.edges) > MAX_EDGES:
        raise SimulationError("Use a network with at most 500 nodes and 4,000 edges.")
    if len(graph.nodes) * (settings.transitions + 1) > MAX_STATE_VALUES:
        raise SimulationError(
            "Reduce the number of nodes or transitions to fit the run budget."
        )
    if isinstance(settings.process, RobustnessSettings):
        if settings.transitions != settings.process.transitions:
            raise SimulationError("Set one transition per removal and restoration.")
        if (
            settings.process.recovery != "none"
            and settings.process.removals**2 > MAX_STATE_VALUES
        ):
            raise SimulationError("Use at most 447 removals when restoring elements.")
        return SimulationEngine(Robustness(graph, settings.process), settings)
    if isinstance(settings.process, DiffusionSettings):
        return SimulationEngine(Diffusion(graph, settings.process), settings)
    if isinstance(settings.process, CompartmentSettings):
        return SimulationEngine(
            Compartments(graph, settings.process, settings.seed), settings
        )
    return SimulationEngine(TokenWalk(graph, settings.process), settings)
