from math import cos, pi, sqrt
from typing import Literal

import pytest
from pydantic import ValidationError

from backend.diffusion import DiffusionSettings
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.simulation import SimulationSettings, build_simulation
from backend.simulation_types import SimulationError, SimulationFrame


def graph(edges: str, nodes: str = "abcd", *, directed: bool = True) -> Graph:
    return Graph(
        name="Flow",
        nodes=[Node(id=node) for node in nodes],
        edges=[Edge(id=edge, source=edge[0], target=edge[1]) for edge in edges.split()],
        settings=GraphSettings(directed=directed),
    )


def history(
    g: Graph, spec: DiffusionSettings, seed: int = 12, steps: int = 5
) -> list[SimulationFrame]:
    engine = build_simulation(
        g, SimulationSettings(process=spec, seed=seed, transitions=steps)
    )
    frames = [engine.initial()]
    while (frame := engine.advance(frames[-1])) is not None:
        frames.append(frame)
    return frames


def test_cascade_one_attempt_and_intervention() -> None:
    g = graph("ab bc cd")
    process = DiffusionSettings(model="cascade", initial=["a"], probability=1)
    frames = history(g, process)
    assert [f.metrics["active"] for f in frames] == [1, 2, 3, 4, 4, 4]
    assert [f.metrics["newly_active"] for f in frames] == [1, 1, 1, 1, 0, 0]
    process.excluded = ["c"]
    end = history(g, process)[-1]
    assert end.states["c"] == {"excluded": True}
    assert end.metrics["active_fraction"] == pytest.approx(2 / 3)
    process.probability = 0
    assert history(g, process)[-1].metrics["active"] == 1
    process.probability = 0.5
    draws = [history(g, process, seed) for seed in range(24)]
    assert {f[1].metrics["active"] for f in draws} == {1, 2}
    assert all(f[1].metrics["active"] == f[-1].metrics["active"] for f in draws)


def test_threshold_tie_and_zero_input() -> None:
    g = graph("ac bc")
    spec = DiffusionSettings(model="threshold", initial=["a"], threshold=0.5)
    assert history(g, spec)[1].states["c"]["active"]
    spec.threshold = 0.50001
    assert not history(g, spec)[-1].states["c"]["active"]
    spec.excluded = ["b"]
    assert history(g, spec)[1].states["c"]["active"]
    spec.threshold = 0
    assert history(g, spec)[1].states["d"]["active"]


def test_all_walkers_move_after_meeting_and_sinks_retain_them() -> None:
    g = graph("ac bc cd")
    process = DiffusionSettings(model="walk", initial=["a", "b"])
    frames = history(g, process)
    assert frames[1].states["c"] == {"walkers": 2, "visits": 2}
    assert frames[2].states["d"] == {"walkers": 2, "visits": 2}
    assert frames[-1].states["d"] == {"walkers": 2, "visits": 8}
    assert all(f.metrics["walkers"] == 2 for f in frames)
    for f in frames:
        assert sum(int(str(state["visits"])) for state in f.states.values()) == 2 * (
            f.step + 1
        )


def test_average_can_oscillate_or_reach_consensus() -> None:
    spec = DiffusionSettings(model="opinion", initial=["a"], self_weight=0)
    g = graph("ab", nodes="ab", directed=False)
    frames = history(g, spec)
    assert frames[1].states["b"]["value"] == 1
    assert frames[2].states == frames[0].states
    spec.self_weight = 0.5
    assert history(g, spec)[1].metrics == {
        "mean_opinion": 0.5,
        "opinion_range": 0.0,
        "participants": 2,
    }
    spec.self_weight = 1
    assert history(g, spec)[-1].states == frames[0].states


def test_two_phase_oscillators_fixed_and_coupled() -> None:
    g = graph("ab", nodes="ab", directed=False)
    spec = DiffusionSettings(model="phase", initial=["a"], coupling=0)
    frames = history(g, spec)
    assert frames[-1].states == frames[0].states
    assert frames[0].metrics["coherence"] == pytest.approx(1 / sqrt(2))
    spec.coupling = 0.25
    frames = history(g, spec)
    assert frames[1].states["a"]["value"] == pytest.approx(pi / 2 - 0.25)
    assert frames[1].states["b"]["value"] == pytest.approx(0.25)
    assert frames[1].metrics["coherence"] == pytest.approx(cos(pi / 4 - 0.25))
    assert 0.99 < frames[-1].metrics["coherence"] <= 1


@pytest.mark.parametrize("model", ["threshold", "cascade", "walk", "opinion", "phase"])
def test_restart_and_order_invariance(
    model: Literal["threshold", "cascade", "walk", "opinion", "phase"],
) -> None:
    g = graph("ab ac bc cd", directed=False)
    spec = DiffusionSettings(model=model, initial=["a"], excluded=["d"])
    frames = history(g, spec)
    g.edges.reverse()
    g.nodes.reverse()
    assert history(g, spec) == frames
    checkpoint = SimulationFrame.model_validate_json(frames[2].model_dump_json())
    engine = build_simulation(
        g, SimulationSettings(process=spec, seed=12, transitions=5)
    )
    assert engine.advance(checkpoint) == frames[3]


def test_invalid_selections_and_modes() -> None:
    with pytest.raises(ValidationError):
        DiffusionSettings(model="walk", initial=["a"], excluded=["a"])
    with pytest.raises(ValidationError):
        DiffusionSettings(model="opinion", initial=["a"], self_weight=1.1)
    with pytest.raises(SimulationError, match="Choose nodes"):
        history(graph("ab"), DiffusionSettings(model="walk", initial=["z"]))
    with pytest.raises(SimulationError, match="synchronous"):
        build_simulation(
            graph("ab"),
            SimulationSettings(
                process=DiffusionSettings(model="phase", initial=["a"]), mode="event"
            ),
        ).initial()
