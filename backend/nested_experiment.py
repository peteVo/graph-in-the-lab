"""Balanced nested random-removal experiments on generated networks."""

from __future__ import annotations

from hashlib import sha256
from statistics import fmean, variance
from typing import Literal

import networkx as nx
from pydantic import Field, model_validator

from backend.calculation import Checkpoint, uninterrupted
from backend.experiments import Cell, Family, Trial
from backend.graph import Graph, GraphModel
from backend.project_models import graph_digest
from backend.robustness import Robustness, RobustnessSettings
from backend.simulation import ENGINE_VERSION, RNG_VERSION, step_rng

NESTED_VERSION: Literal["nested-removal-1"] = "nested-removal-1"
SEED_VERSION = "nested-seeds-1"
MAX_MASTER_SEED = 2**32 - 1
MAX_PROCESS_SEED = 2**31 - 1

Generator = Literal[
    "erdos-renyi-edges",
    "watts-strogatz",
    "barabasi-albert",
]


class NestedDesign(GraphModel):
    family: Family
    nodes: int = Field(ge=10, le=100)
    networks: int = Field(ge=2, le=12)
    repetitions: int = Field(ge=2, le=16)
    removals: int = Field(ge=1)
    seed: int = Field(ge=0, le=MAX_MASTER_SEED)

    @model_validator(mode="after")
    def valid_removals(self) -> NestedDesign:
        if self.removals >= self.nodes:
            raise ValueError("Removals must be smaller than the node count.")
        return self


class NestedOutcome(GraphModel):
    repetition: int = Field(ge=1, le=16)
    process_seed: int = Field(ge=0, le=MAX_PROCESS_SEED)
    endpoint: float = Field(ge=0, le=1)


class NestedNetwork(GraphModel):
    network: int = Field(ge=1, le=12)
    graph_seed: int = Field(ge=0, le=MAX_MASTER_SEED)
    graph_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    outcomes: list[NestedOutcome] = Field(min_length=2, max_length=16)
    mean: float = Field(ge=0, le=1)
    sample_variance: float = Field(ge=0)


class NestedReport(GraphModel):
    version: Literal["nested-removal-1"]
    design: NestedDesign
    generator: Generator
    generator_settings: dict[str, int | float]
    generator_networkx: str
    generator_python: str
    process_engine_version: str
    rng_version: str
    networks: list[NestedNetwork] = Field(min_length=2, max_length=12)
    within_variance: float = Field(ge=0)
    sample_network_mean_variance: float = Field(ge=0)
    between_variance_raw: float
    between_variance_truncated: float = Field(ge=0)
    grand_mean: float = Field(ge=0, le=1)


def _allocate_seed(master: int, stream: str, maximum: int, used: set[int]) -> int:
    collision = 0
    while True:
        digest = sha256(
            f"graph-in-the-lab/{SEED_VERSION}/{master}/{stream}/{collision}".encode()
        ).digest()
        value = int.from_bytes(digest[:4], "big")
        if value <= maximum and value not in used:
            used.add(value)
            return value
        collision += 1


def _variance_decomposition(
    samples: list[list[float]],
) -> tuple[list[float], list[float], float, float, float, float]:
    """Return means, sample variances, within, between-mean, raw and truncated."""
    repetitions = len(samples[0])
    means = [fmean(values) for values in samples]
    variances = [variance(values) for values in samples]
    within = fmean(variances)
    network_mean_variance = variance(means)
    raw_between = network_mean_variance - within / repetitions
    return (
        means,
        variances,
        within,
        network_mean_variance,
        raw_between,
        max(0.0, raw_between),
    )


def _generator_settings(
    design: NestedDesign,
) -> tuple[Generator, dict[str, int | float]]:
    if design.family == "er":
        return "erdos-renyi-edges", {"nodes": design.nodes, "edges": 2 * design.nodes}
    if design.family == "ws":
        return "watts-strogatz", {
            "nodes": design.nodes,
            "neighbors": 4,
            "rewiring_probability": 0.2,
        }
    return "barabasi-albert", {"nodes": design.nodes, "links_per_new_node": 2}


def _endpoint(graph: Graph, removals: int, process_seed: int) -> float:
    settings = RobustnessSettings(
        model="robustness", strategy="random", removals=removals
    )
    process = Robustness(graph, settings)
    absent: dict[str, int] = {}
    for step in range(1, removals + 1):
        absent[process.select_removal(absent, step_rng(process_seed, step))] = step
    remaining = process.original.copy()
    remaining.remove_nodes_from(absent)
    largest = max(
        (len(component) for component in nx.connected_components(remaining)),
        default=0,
    )
    return largest / len(process.original)


def run_nested(
    design: NestedDesign, *, checkpoint: Checkpoint = uninterrupted
) -> NestedReport:
    """Run independent network draws with repeated random node removals per draw."""
    generator, generator_settings = _generator_settings(design)
    cell = Cell(
        family=design.family,
        strategy="random",
        count=design.removals,
        probability=None,
    )
    used_seeds: set[int] = set()
    networks: list[NestedNetwork] = []
    sample_values: list[list[float]] = []
    generator_networkx = ""
    generator_python = ""

    for network_index in range(1, design.networks + 1):
        checkpoint()
        graph_seed = _allocate_seed(
            design.seed, f"graph/{network_index}", MAX_MASTER_SEED, used_seeds
        )
        graph = Trial(
            cell=cell,
            repetition=network_index,
            graph_seed=graph_seed,
            process_seed=0,
            start_seed=None,
        ).graph(design.nodes)
        graph_sha256 = graph_digest(graph)
        generator_networkx = str(graph.attributes["generator_networkx"])
        generator_python = str(graph.attributes["generator_python"])
        outcomes: list[NestedOutcome] = []
        values: list[float] = []
        for repetition in range(1, design.repetitions + 1):
            checkpoint()
            process_seed = _allocate_seed(
                design.seed,
                f"process/{network_index}/{repetition}",
                MAX_PROCESS_SEED,
                used_seeds,
            )
            endpoint = _endpoint(graph, design.removals, process_seed)
            values.append(endpoint)
            outcomes.append(
                NestedOutcome(
                    repetition=repetition,
                    process_seed=process_seed,
                    endpoint=endpoint,
                )
            )
        sample_values.append(values)
        networks.append(
            NestedNetwork(
                network=network_index,
                graph_seed=graph_seed,
                graph_sha256=graph_sha256,
                outcomes=outcomes,
                mean=fmean(values),
                sample_variance=variance(values),
            )
        )

    (
        means,
        sample_variances,
        within,
        sample_network_mean_variance,
        between_raw,
        between_truncated,
    ) = _variance_decomposition(sample_values)
    # Keep summary values tied to the same calculations used for the report.
    assert all(
        network.mean == mean and network.sample_variance == sample_variance
        for network, mean, sample_variance in zip(
            networks, means, sample_variances, strict=True
        )
    )
    return NestedReport(
        version=NESTED_VERSION,
        design=design,
        generator=generator,
        generator_settings=generator_settings,
        generator_networkx=generator_networkx,
        generator_python=generator_python,
        process_engine_version=ENGINE_VERSION,
        rng_version=RNG_VERSION,
        networks=networks,
        within_variance=within,
        sample_network_mean_variance=sample_network_mean_variance,
        between_variance_raw=between_raw,
        between_variance_truncated=between_truncated,
        grand_mean=fmean(means),
    )
