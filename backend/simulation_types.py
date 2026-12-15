from collections.abc import Mapping
from dataclasses import dataclass
from random import Random
from typing import Literal, Protocol

from pydantic import Field

from backend.graph import GraphModel

SimulationMode = Literal["step", "event"]
Scalar = int | float | str | bool | None
NodeStates = dict[str, dict[str, Scalar]]
MAX_EVENTS = 128


class SimulationError(ValueError):
    """The simulation parameters or current state cannot be used."""


class SimulationEvent(GraphModel):
    time: float = Field(ge=0)
    action: str = Field(min_length=1, max_length=80)


class SimulationFrame(GraphModel):
    step: int = Field(ge=0)
    time: float = Field(ge=0)
    states: NodeStates
    metrics: dict[str, float]
    events: list[SimulationEvent] = Field(default_factory=list, max_length=MAX_EVENTS)


@dataclass(frozen=True)
class ProcessState:
    states: NodeStates
    metrics: dict[str, float]
    events: tuple[SimulationEvent, ...] = ()


class Process(Protocol):
    def initial(self, mode: SimulationMode) -> ProcessState: ...

    def update(
        self,
        states: Mapping[str, dict[str, Scalar]],
        rng: Random,
        time: float,
        event: SimulationEvent | None,
    ) -> ProcessState: ...
