"""Finite, seeded classroom designs. See docs/EXPERIMENTS.md."""

from collections.abc import Iterator
from hashlib import sha256
from itertools import product
from random import Random
from typing import Annotated, Literal

from pydantic import Field, model_validator

from backend.compartments import CompartmentSettings, Intervention
from backend.generators import (
    BarabasiAlbert,
    ErdosRenyiEdges,
    Probability,
    WattsStrogatz,
    generate_graph,
)
from backend.graph import Graph, GraphModel, GraphName
from backend.robustness import RobustnessSettings
from backend.simulation import SimulationRequest, SimulationSettings

Family = Literal["er", "ws", "ba"]
Ranking = Literal[
    "random", "degree", "betweenness", "adaptive_degree", "adaptive_betweenness"
]
DESIGN_VERSION = "1"


class RemovalSweep(GraphModel):
    model: Literal["robustness"]
    strategies: list[Ranking] = Field(min_length=1, max_length=5)
    counts: list[Annotated[int, Field(ge=1, le=100)]] = Field(
        min_length=1, max_length=32
    )


class VaccinationSweep(GraphModel):
    model: Literal["sir"]
    strategies: list[Literal["random", "degree"]] = Field(min_length=1, max_length=2)
    counts: list[Annotated[int, Field(ge=0, le=99)]] = Field(
        min_length=1, max_length=32
    )
    probabilities: list[Probability] = Field(min_length=1, max_length=32)


class Cell(GraphModel):
    family: Family
    strategy: Ranking
    count: int
    probability: float | None

    def transitions(self, nodes: int) -> int:
        return self.count if self.probability is None else 2 * nodes


def _seed(master: int, stream: str) -> int:
    key = f"graph-in-the-lab/experiment/{DESIGN_VERSION}/{master}/{stream}"
    return int.from_bytes(sha256(key.encode()).digest(), "big")


class ExperimentDesign(GraphModel):
    name: GraphName
    nodes: int = Field(ge=6, le=100)
    master_seed: int = Field(ge=0, le=2**31 - 1)
    repetitions: int = Field(ge=1, le=32)
    pairing: Literal["paired", "independent"]
    families: list[Family] = Field(min_length=1, max_length=3)
    sample_size: int | None = Field(default=None, ge=1, le=32)
    sweep: RemovalSweep | VaccinationSweep = Field(discriminator="model")

    def cells(self) -> list[Cell]:
        sweep = self.sweep
        levels: list[float | None] = [None]
        if isinstance(sweep, VaccinationSweep):
            levels = list(sweep.probabilities)
        grid = list(product(self.families, sweep.strategies, sweep.counts, levels))
        if self.sample_size is not None:
            if self.sample_size > len(grid):
                raise ValueError(f"Only {len(grid)} distinct cells are available.")
            grid = Random(_seed(self.master_seed, "sample")).sample(
                grid, self.sample_size
            )
        if len(grid) * self.repetitions > 32:
            raise ValueError("Reduce the design to at most 32 runs including repeats.")
        return [
            Cell(family=f, strategy=s, count=c, probability=p) for f, s, c, p in grid
        ]

    @model_validator(mode="after")
    def check_grid(self) -> ExperimentDesign:
        sweep = self.sweep
        for levels in (self.families, sweep.strategies, sweep.counts):
            if len(set(levels)) != len(levels):
                raise ValueError("Use distinct families, strategies and counts.")
        if isinstance(sweep, VaccinationSweep):
            if max(sweep.counts) >= self.nodes:
                raise ValueError("Leave one node for the initial infectious state.")
            if len(set(sweep.probabilities)) != len(sweep.probabilities):
                raise ValueError("Use distinct probabilities.")
        elif max(sweep.counts) > self.nodes:
            raise ValueError("Removal counts cannot exceed the number of nodes.")
        cells = self.cells()
        steps = sum(c.transitions(self.nodes) for c in cells) * self.repetitions
        if (
            steps > 2000
            or (steps + len(cells) * self.repetitions) * self.nodes > 100_000
        ):
            raise ValueError(
                "Reduce the design to 2,000 transitions and 100,000 node snapshots."
            )
        return self


class Trial(GraphModel):
    cell: Cell
    repetition: int
    graph_seed: int
    process_seed: int
    start_seed: int | None

    def graph(self, n: int) -> Graph:
        if self.cell.family == "er":
            return generate_graph(
                ErdosRenyiEdges(
                    kind="erdos-renyi-edges", n=n, m=2 * n, seed=self.graph_seed
                )
            )
        if self.cell.family == "ws":
            return generate_graph(
                WattsStrogatz(
                    kind="watts-strogatz", n=n, k=4, p=0.2, seed=self.graph_seed
                )
            )
        return generate_graph(
            BarabasiAlbert(kind="barabasi-albert", n=n, m=2, seed=self.graph_seed)
        )

    def request(self, nodes: int, paused: bool) -> SimulationRequest:
        graph = self.graph(nodes)
        cell = self.cell
        process: CompartmentSettings | RobustnessSettings
        if cell.probability is not None:
            assert self.start_seed is not None and cell.strategy in ("random", "degree")
            first = Random(self.start_seed).choice(graph.nodes)
            process = CompartmentSettings(
                model="sir",
                infectious=[first.id],
                probability=cell.probability,
                infectious_ticks=2,
                vaccination=Intervention(count=cell.count, strategy=cell.strategy),
            )
        else:
            strategy: Literal["random", "degree", "betweenness"]
            if cell.strategy in ("adaptive_degree", "degree"):
                strategy = "degree"
            elif cell.strategy in ("adaptive_betweenness", "betweenness"):
                strategy = "betweenness"
            else:
                strategy = "random"
            process = RobustnessSettings(
                model="robustness",
                strategy=strategy,
                adaptive=cell.strategy.startswith("adaptive_"),
                removals=cell.count,
            )
        return SimulationRequest(
            graph=graph,
            start_paused=paused,
            settings=SimulationSettings(
                seed=self.process_seed,
                transitions=cell.transitions(nodes),
                process=process,
            ),
        )


def trials(design: ExperimentDesign) -> Iterator[Trial]:
    # Reuse a stream only for a deliberate match. Resolve rare 31-bit collisions.
    assigned: dict[str, int] = {}
    used: set[int] = set()

    def allocate(key: str) -> int:
        if key not in assigned:
            seed = _seed(design.master_seed, key) % 2**31
            while seed in used:
                seed = (seed + 1) % 2**31
            assigned[key] = seed
            used.add(seed)
        return assigned[key]

    for cell in design.cells():
        unit = cell.family if design.pairing == "paired" else cell.model_dump_json()
        for repeat in range(1, design.repetitions + 1):
            key = f"{unit}/{repeat}"
            yield Trial(
                cell=cell,
                repetition=repeat,
                graph_seed=allocate(f"graph/{key}"),
                process_seed=allocate(f"process/{key}"),
                start_seed=allocate(f"start/{key}")
                if cell.probability is not None
                else None,
            )
