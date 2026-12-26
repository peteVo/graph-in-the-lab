from __future__ import annotations

from hashlib import sha256
from platform import python_version
from random import Random
from statistics import fmean, variance

import networkx as nx
import pytest
from pydantic import ValidationError

from backend.experiments import Cell, Trial
from backend.nested_experiment import NestedDesign, _variance_decomposition, run_nested
from backend.project_models import graph_digest
from backend.robustness import Robustness, RobustnessSettings
from backend.simulation import (
    ENGINE_VERSION,
    RNG_VERSION,
    SimulationEngine,
    SimulationSettings,
)


def design(**changes: object) -> NestedDesign:
    values: dict[str, object] = {
        "family": "ba",
        "nodes": 10,
        "networks": 3,
        "repetitions": 4,
        "removals": 3,
        "seed": 31,
    }
    values.update(changes)
    return NestedDesign.model_validate(values)


def test_variance_decomposition_matches_hand_calculation() -> None:
    means, variances, within, network_mean_variance, raw, truncated = (
        _variance_decomposition([[0.1, 0.2], [0.6, 0.8]])
    )
    assert means == pytest.approx([0.15, 0.7])
    assert variances == pytest.approx([0.005, 0.02])
    assert within == pytest.approx(0.0125)
    assert network_mean_variance == pytest.approx(0.15125)
    assert raw == pytest.approx(0.145)
    assert truncated == pytest.approx(0.145)

    _, _, within, network_mean_variance, raw, truncated = _variance_decomposition(
        [[0.0, 1.0], [0.0, 1.0]]
    )
    assert within == pytest.approx(0.5)
    assert network_mean_variance == 0
    assert raw == pytest.approx(-0.25)
    assert truncated == 0


def test_report_is_reproducible_balanced_and_keeps_distinct_seeds() -> None:
    spec = design()
    first = run_nested(spec)
    assert first == run_nested(spec)
    assert first.version == "nested-removal-1"
    assert first.generator == "barabasi-albert"
    assert first.generator_settings == {"nodes": 10, "links_per_new_node": 2}
    assert first.generator_networkx == nx.__version__
    assert first.generator_python == python_version()
    assert first.process_engine_version == ENGINE_VERSION
    assert first.rng_version == RNG_VERSION
    assert len(first.networks) == spec.networks
    all_seeds: list[int] = []
    endpoints: list[float] = []
    for index, network in enumerate(first.networks, 1):
        assert network.network == index
        assert len(network.graph_sha256) == 64
        assert len(network.outcomes) == spec.repetitions
        assert [outcome.repetition for outcome in network.outcomes] == [1, 2, 3, 4]
        assert network.mean == pytest.approx(
            fmean(outcome.endpoint for outcome in network.outcomes)
        )
        assert network.sample_variance == pytest.approx(
            variance(outcome.endpoint for outcome in network.outcomes)
        )
        all_seeds.append(network.graph_seed)
        all_seeds.extend(outcome.process_seed for outcome in network.outcomes)
        endpoints.extend(outcome.endpoint for outcome in network.outcomes)
        assert all(0 <= outcome.endpoint <= 1 for outcome in network.outcomes)

    assert len(all_seeds) == len(set(all_seeds))
    assert first.grand_mean == pytest.approx(fmean(endpoints))
    assert first.within_variance >= 0
    assert first.sample_network_mean_variance >= 0
    assert first.between_variance_truncated == max(0, first.between_variance_raw)


def test_endpoints_match_independent_networkx_removals() -> None:
    report = run_nested(design(family="ba", networks=2, repetitions=3, removals=4))
    for network in report.networks:
        graph = nx.barabasi_albert_graph(
            report.design.nodes, 2, seed=Random(network.graph_seed)
        )
        for outcome in network.outcomes:
            absent: set[int] = set()
            for step in range(1, report.design.removals + 1):
                raw = sha256(
                    f"graph-in-the-lab/{RNG_VERSION}/{outcome.process_seed}/{step}".encode()
                ).digest()
                node = Random(int.from_bytes(raw, "big")).choice(
                    [
                        candidate
                        for candidate in sorted(graph.nodes)
                        if candidate not in absent
                    ]
                )
                absent.add(node)
            remaining = graph.copy()
            remaining.remove_nodes_from(absent)
            expected = (
                max(
                    (
                        len(component)
                        for component in nx.connected_components(remaining)
                    ),
                    default=0,
                )
                / report.design.nodes
            )
            assert outcome.endpoint == expected


@pytest.mark.parametrize("family", ["er", "ws", "ba"])
def test_generated_graph_seed_and_digest_match_workbench_trial(family: str) -> None:
    report = run_nested(design(family=family, networks=2, repetitions=2))
    cell = Cell(family=family, strategy="random", count=3, probability=None)  # type: ignore[arg-type]
    for network in report.networks:
        trial = Trial(
            cell=cell,
            repetition=network.network,
            graph_seed=network.graph_seed,
            process_seed=1,
            start_seed=None,
        )
        graph = trial.graph(report.design.nodes)
        assert graph_digest(graph) == network.graph_sha256


def test_report_matches_existing_simulation_engine() -> None:
    report = run_nested(design(networks=2, repetitions=2, removals=3))
    network = report.networks[0]
    outcome = network.outcomes[0]
    graph = Trial(
        cell=Cell(family="ba", strategy="random", count=3, probability=None),
        repetition=network.network,
        graph_seed=network.graph_seed,
        process_seed=outcome.process_seed,
        start_seed=None,
    ).graph(report.design.nodes)
    settings = RobustnessSettings(model="robustness", strategy="random", removals=3)
    engine = SimulationEngine(
        Robustness(graph, settings),
        SimulationSettings(
            mode="step", seed=outcome.process_seed, transitions=3, process=settings
        ),
    )
    frame = engine.initial()
    for _ in range(3):
        next_frame = engine.advance(frame)
        assert next_frame is not None
        frame = next_frame
    assert outcome.endpoint == frame.metrics["largest_original"]


@pytest.mark.parametrize(
    "values",
    [
        {"nodes": 9},
        {"nodes": 101},
        {"networks": 1},
        {"networks": 13},
        {"repetitions": 1},
        {"repetitions": 17},
        {"removals": 10},
        {"seed": 2**32},
        {"family": "grid"},
    ],
)
def test_design_rejects_out_of_bounds_inputs(values: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        design(**values)


def test_generator_settings_are_explicit_for_each_family() -> None:
    expected = {
        "er": ("erdos-renyi-edges", {"nodes": 10, "edges": 20}),
        "ws": (
            "watts-strogatz",
            {"nodes": 10, "neighbors": 4, "rewiring_probability": 0.2},
        ),
        "ba": ("barabasi-albert", {"nodes": 10, "links_per_new_node": 2}),
    }
    for family, (generator, settings) in expected.items():
        report = run_nested(design(family=family, networks=2, repetitions=2))
        assert report.generator == generator
        assert report.generator_settings == settings
