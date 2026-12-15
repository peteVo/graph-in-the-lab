from pathlib import Path
from typing import Literal

import pytest
from pydantic import ValidationError

from backend.compartments import CompartmentSettings, Intervention
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.project_store import SQLiteGraphStore
from backend.simulation import (
    SimulationRequest,
    SimulationSettings,
    build_simulation,
)
from backend.simulation_store import SimulationStore
from backend.simulation_types import SimulationError, SimulationFrame


def chain(*, directed: bool = True) -> Graph:
    return Graph(
        name="Four nodes",
        settings=GraphSettings(directed=directed),
        nodes=[Node(id=node) for node in "abcd"],
        edges=[
            Edge(id=edge, source=edge[0], target=edge[1]) for edge in ("ab", "bc", "cd")
        ],
    )


def simulate(
    process: CompartmentSettings,
    graph: Graph | None = None,
    seed: int = 1,
    steps: int = 5,
) -> list[SimulationFrame]:
    engine = build_simulation(
        graph or chain(),
        SimulationSettings(process=process, transitions=steps, seed=seed),
    )
    frames = [engine.initial()]
    while (frame := engine.advance(frames[-1])) is not None:
        frames.append(frame)
    return frames


def labels(frame: SimulationFrame) -> str:
    return "".join(str(node["state"]) for node in frame.states.values())


@pytest.mark.parametrize(
    ("model", "states"),
    [
        ("si", ["ISSS", "IISS", "IIIS", "IIII", "IIII", "IIII"]),
        ("sis", ["ISSS", "SISS", "SSIS", "SSSI", "SSSS", "SSSS"]),
        ("sir", ["ISSS", "RISS", "RRIS", "RRRI", "RRRR", "RRRR"]),
        ("seir", ["ISSS", "RESS", "RISS", "RRES", "RRIS", "RRRE"]),
    ],
)
def test_unit_contact_chain(
    model: Literal["si", "sis", "sir", "seir"], states: list[str]
) -> None:
    process = CompartmentSettings(
        model=model,
        infectious=["a"],
        probability=1,
        infectious_ticks=1,
        exposed_ticks=1,
    )
    assert [labels(f) for f in simulate(process)] == states


def test_recovery_and_exposure_timers_without_transmission() -> None:
    process = CompartmentSettings(
        model="seir",
        infectious=["a"],
        exposed=["c"],
        probability=0,
        infectious_ticks=2,
        exposed_ticks=2,
    )
    frames = simulate(process)
    assert [labels(f) for f in frames] == [
        "ISES",
        "ISES",
        "RSIS",
        "RSIS",
        "RSRS",
        "RSRS",
    ]
    assert all(f.metrics["new_cases"] == 0 for f in frames)
    for model in ("si", "sis", "sir"):
        process = CompartmentSettings.model_validate(
            dict(model=model, infectious=["a"], probability=0, infectious_ticks=2)
        )
        end = simulate(process)[-1]
        assert labels(end) == {"si": "ISSS", "sis": "SSSS", "sir": "RSSS"}[model]


def test_intervention_selection_and_direction() -> None:
    degree = Intervention(count=1, strategy="degree")
    process = CompartmentSettings(
        model="si", infectious=["a"], probability=1, vaccination=degree
    )
    assert labels(simulate(process)[-1]) == "IVSS"
    blocked = CompartmentSettings(
        model="si", infectious=["b"], probability=1, isolation=degree
    )
    end = simulate(blocked)[-1]
    assert labels(end) == "SISS"
    assert end.states["b"]["isolated"] is True
    assert end.metrics["isolated_infectious"] == 1
    reverse = CompartmentSettings(model="si", infectious=["d"], probability=1)
    assert labels(simulate(reverse)[-1]) == "SSSI"
    assert labels(simulate(reverse, chain(directed=False))[-1]) == "IIII"


def test_seeded_repetitions_mass_balance_and_exclusive_compartments() -> None:
    process = CompartmentSettings(
        model="seir",
        infectious=["b"],
        probability=0.45,
        vaccination=Intervention(count=1, strategy="random"),
        isolation=Intervention(count=1, strategy="random"),
    )
    first_states = set()
    for seed in range(24):
        graph = chain(directed=False)
        history = simulate(process, graph, seed)
        graph.nodes.reverse()
        graph.edges.reverse()
        assert history == simulate(process, graph, seed)
        first_states.add(labels(history[0]))
        for frame in history:
            assert sum(frame.metrics[key] for key in "SEIRV") == 4
            assert frame.metrics["V"] == 1
            assert all(value >= 0 for value in frame.metrics.values())
            assert sum(node["isolated"] is True for node in frame.states.values()) == 1
            for key in "SEIRV":
                assert labels(frame).count(key) == frame.metrics[key]
    assert len(first_states) > 1


def test_weighted_contacts_and_mixing_reference() -> None:
    graph = chain()
    graph.settings.weighted = True
    for edge in graph.edges:
        edge.weight = 0
    process = CompartmentSettings(
        model="si", infectious=["a"], probability=1, contacts="weighted"
    )
    assert labels(simulate(process, graph)[-1]) == "ISSS"
    graph.edges[0].weight = -1
    with pytest.raises(SimulationError, match="weights"):
        simulate(process, graph)
    graph.edges.clear()
    mixed = CompartmentSettings(
        model="si", infectious=["a", "b", "c"], probability=1, contacts="mixing"
    )
    assert labels(simulate(mixed, graph)[1]) == "IIII"
    mixed.infectious = ["a"]
    assert labels(simulate(mixed, Graph(name="Only", nodes=[Node(id="a")]))[-1]) == "I"


def test_parallel_contact_probability_across_seeds() -> None:
    graph = chain()
    graph.settings.multigraph = True
    graph.edges.append(Edge(id="ab2", source="a", target="b"))
    process = CompartmentSettings(model="si", infectious=["a"], probability=0.5)
    draws = 512
    infected = sum(
        simulate(process, graph, seed, steps=1)[1].states["b"]["state"] == "I"
        for seed in range(draws)
    )
    # Two independent contacts give 0.75. Use a five-standard-error tolerance.
    assert abs(infected / draws - 0.75) < 5 * (0.75 * 0.25 / draws) ** 0.5


def test_invalid_inputs_rejected_before_queueing(tmp_path: Path) -> None:
    with pytest.raises(ValidationError):
        CompartmentSettings(model="seir", infectious=["a"], exposed=["a"])
    with pytest.raises(ValidationError):
        CompartmentSettings(model="sir", infectious=["a"], exposed=["b"])
    with pytest.raises(ValidationError):
        CompartmentSettings(model="sir", infectious=["a"], probability=1.1)
    store = SimulationStore(SQLiteGraphStore(tmp_path / "models.sqlite3"))
    for process in (
        CompartmentSettings(model="sis", infectious=["missing"]),
        CompartmentSettings(model="sir", infectious=["a"], contacts="weighted"),
        CompartmentSettings(
            model="sir", infectious=["a"], vaccination=Intervention(count=4)
        ),
    ):
        with pytest.raises(SimulationError):
            store.create(
                SimulationRequest(
                    graph=chain(), settings=SimulationSettings(process=process)
                )
            )
    assert not store.list_runs(1, 0)


def test_fractional_weights_and_mixing_are_per_tick_probabilities() -> None:
    graph = chain()
    graph.settings.weighted = True
    for edge in graph.edges:
        edge.weight = 0.5
    weighted = CompartmentSettings(
        model="si", infectious=["a"], probability=0.75, contacts="weighted"
    )
    # Half a contact with survival 0.25 has survival sqrt(0.25) = 0.5.
    plain = CompartmentSettings(model="si", infectious=["a"], probability=0.5)
    mixed = CompartmentSettings(
        model="si", infectious=["a", "c"], probability=0.75, contacts="mixing"
    )
    for seed in range(32):
        assert simulate(weighted, graph, seed) == simulate(plain, graph, seed)
        # Two of three potential partners are infectious at tick zero.
        assert (
            simulate(mixed, graph, seed, steps=1)[1].states["b"]
            == simulate(plain, graph, seed, steps=1)[1].states["b"]
        )


def test_sis_reinfection_waits_for_the_next_tick() -> None:
    process = CompartmentSettings(
        model="sis", infectious=["a", "b"], probability=1, infectious_ticks=1
    )
    assert [labels(f) for f in simulate(process, chain(directed=False), steps=2)] == [
        "IISS",
        "SSIS",
        "SISI",
    ]
    with pytest.raises(SimulationError, match="synchronous"):
        build_simulation(
            chain(), SimulationSettings(mode="event", process=process)
        ).initial()
