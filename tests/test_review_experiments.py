"""Independent M34 reference checks for the synthetic experiment workbench."""

from hashlib import sha256
from math import atan, cos, fsum, pi, sqrt
from pathlib import Path
from random import Random

import pytest

from backend.compartments import CompartmentSettings
from backend.diffusion import DiffusionSettings
from backend.experiments import ExperimentDesign, _seed, trials
from backend.graph import Edge, Graph, Node
from backend.robustness import RobustnessSettings
from backend.simulation import SimulationSettings, build_simulation
from backend.simulation_types import SimulationFrame


def graph(nodes: str, edges: tuple[tuple[str, str], ...]) -> Graph:
    return Graph(
        name="Independent reference",
        nodes=[Node(id=node) for node in nodes],
        edges=[Edge(id=f"{a}{b}", source=a, target=b) for a, b in edges],
    )


def frames(
    g: Graph, settings: RobustnessSettings, seed: int = 0
) -> list[SimulationFrame]:
    engine = build_simulation(
        g,
        SimulationSettings(
            process=settings, seed=seed, transitions=settings.transitions
        ),
    )
    result = [engine.initial()]
    while (next_frame := engine.advance(result[-1])) is not None:
        result.append(next_frame)
    return result


def test_path_reference_distances_and_denominators() -> None:
    # Hand calculation for P4: six unordered pairs have distances 1,1,1,2,2,3.
    g = graph("abcd", (("a", "b"), ("b", "c"), ("c", "d")))
    result = frames(
        g,
        RobustnessSettings(model="robustness", strategy="degree", removals=2),
    )
    initial = result[0].metrics
    assert initial["efficiency_original"] == pytest.approx(13 / 18)
    assert initial["efficiency_remaining"] == pytest.approx(13 / 18)
    # b and c tie at degree two; stable IDs choose b. Remaining components
    # have sizes 1 and 2, so L/N = 1/2 and L/n = 2/3.
    first = result[1]
    assert first.states == {"b": {"removed_at": 1}}
    assert first.metrics["components"] == 2
    assert first.metrics["largest_original"] == pytest.approx(1 / 2)
    assert first.metrics["largest_remaining"] == pytest.approx(2 / 3)
    # Remaining ordered reciprocal distances are 2 at distance one.
    assert first.metrics["efficiency_original"] == pytest.approx(1 / 6)
    assert first.metrics["efficiency_remaining"] == pytest.approx(1 / 3)


def test_adaptive_degree_uses_current_graph_and_stable_tie() -> None:
    # Removing b first leaves the c-d-e path; d has the current degree two.
    g = graph("abcde", (("a", "b"), ("b", "c"), ("c", "d"), ("d", "e")))
    result = frames(
        g,
        RobustnessSettings(
            model="robustness", strategy="degree", adaptive=True, removals=2
        ),
    )
    assert [frame.states for frame in result] == [
        {},
        {"b": {"removed_at": 1}},
        {"b": {"removed_at": 1}, "d": {"removed_at": 2}},
    ]


def test_experiment_seed_namespace_matches_sha256_definition() -> None:
    master, stream = 42, "graph/er/1"
    raw = f"graph-in-the-lab/experiment/1/{master}/{stream}".encode()
    expected = int.from_bytes(sha256(raw).digest(), "big")
    assert _seed(master, stream) == expected


def test_paired_runs_share_family_streams_but_independent_do_not() -> None:
    base = {
        "name": "Seed reference",
        "nodes": 10,
        "master_seed": 42,
        "repetitions": 2,
        "families": ["er"],
        "sweep": {
            "model": "robustness",
            "strategies": ["random", "degree"],
            "counts": [1],
        },
    }
    paired = list(
        trials(ExperimentDesign.model_validate({**base, "pairing": "paired"}))
    )
    independent = list(
        trials(ExperimentDesign.model_validate({**base, "pairing": "independent"}))
    )
    assert [(x.graph_seed, x.process_seed) for x in paired[:2]] == [
        (x.graph_seed, x.process_seed) for x in paired[2:]
    ]
    assert len({x.graph_seed for x in independent}) == 4
    assert len({x.process_seed for x in independent}) == 4
    assert len({(x.graph_seed, x.process_seed) for x in paired}) == 2


def test_random_removal_order_matches_sorted_uniform_draws() -> None:
    # Independent reference stream uses the documented seed directly for this
    # single-run simulation and draws without replacement from stable IDs.
    g = graph("abcd", (("a", "b"), ("b", "c"), ("c", "d")))
    expected = []
    remaining = ["a", "b", "c", "d"]
    for step in range(1, 4):
        raw = f"graph-in-the-lab/sha256-step-python-random-v1/7/{step}".encode()
        rng = Random(int.from_bytes(sha256(raw).digest(), "big"))
        choice = rng.choice(remaining)
        expected.append(choice)
        remaining.remove(choice)
    result = frames(
        g,
        RobustnessSettings(model="robustness", strategy="random", removals=3),
        seed=7,
    )
    absent: set[str] = set()
    observed: list[str] = []
    for frame in result[1:]:
        new = set(frame.states) - absent
        assert len(new) == 1
        observed.extend(new)
        absent = set(frame.states)
    assert observed == expected


def test_synchronous_cascade_uses_previous_tick_new_frontier() -> None:
    # With p=1 on P4, only the frontier created at the previous tick gets to
    # attempt activation. This distinguishes synchronous from in-place updates.
    g = graph("abcd", (("a", "b"), ("b", "c"), ("c", "d")))
    engine = build_simulation(
        g,
        SimulationSettings(
            process=DiffusionSettings(model="cascade", initial=["a"], probability=1),
            transitions=3,
        ),
    )
    state = engine.initial()
    assert state.metrics["active"] == 1
    for count in (2, 3, 4):
        following = engine.advance(state)
        assert following is not None
        assert following.metrics["active"] == count
        assert following.metrics["newly_active"] == 1
        state = following


def test_walk_conserves_walkers_and_counts_time_zero_visits() -> None:
    # One walker at each end of P2: each has exactly one outward neighbor, so
    # the walkers exchange positions and the two-node set is visited throughout.
    g = graph("ab", (("a", "b"),))
    engine = build_simulation(
        g,
        SimulationSettings(
            process=DiffusionSettings(model="walk", initial=["a", "b"]),
            transitions=1,
        ),
    )
    initial = engine.initial()
    assert initial.metrics["walkers"] == 2
    assert initial.metrics["visited"] == 2
    moved = engine.advance(initial)
    assert moved and moved.states["a"]["walkers"] == 1
    assert moved.states["b"]["walkers"] == 1
    assert moved.metrics["walkers"] == 2 and moved.metrics["visited"] == 2


def test_abstract_sir_transition_uses_old_infectious_set_and_age() -> None:
    # At tick 1, b is infected from old infectious a while a recovers. Newly
    # infected b cannot transmit until tick 2; state counts remain conserved.
    g = graph("abc", (("a", "b"), ("b", "c")))
    engine = build_simulation(
        g,
        SimulationSettings(
            process=CompartmentSettings(
                model="sir", infectious=["a"], probability=1, infectious_ticks=1
            ),
            transitions=2,
        ),
    )
    first = engine.advance(engine.initial())
    assert first and [first.states[n]["state"] for n in "abc"] == ["R", "I", "S"]
    assert sum(first.metrics[k] for k in "SEIRV") == 3
    second = engine.advance(first)
    assert second and [second.states[n]["state"] for n in "abc"] == ["R", "R", "I"]
    assert sum(second.metrics[k] for k in "SEIRV") == 3


def test_independent_welch_reference_se_and_bonferroni(tmp_path: Path) -> None:
    # Integer-count reference values from groups A and B in the statistics
    # fixture. Compute the Welch quantities directly, without calling report.
    from backend.experiment_statistics import ReportOptions, report
    from tests.test_experiment_statistics import fixture

    result = report(fixture(tmp_path / "independent", paired=False), ReportOptions())
    a = [1, 4, 2, 6, 4]
    b = [4, 3, 7, 9, 8]
    mean_a = sum(a) / len(a)
    mean_b = sum(b) / len(b)
    var_a = sum((x - mean_a) ** 2 for x in a) / (len(a) - 1)
    var_b = sum((x - mean_b) ** 2 for x in b) / (len(b) - 1)
    va, vb = var_a / len(a), var_b / len(b)
    se_fraction = sqrt(va + vb) / 10
    df = (va + vb) ** 2 / (va**2 / 4 + vb**2 / 4)
    effect = (mean_b - mean_a) / 10
    t_value = effect / se_fraction

    # Substituting t = sqrt(df) tan(theta) leaves a density proportional
    # to cos(theta) ** (df-1). Integrate by midpoints independently of SciPy.
    def area(lower: float) -> float:
        width = (pi / 2 - lower) / 10000
        return width * fsum(
            cos(lower + (i + 0.5) * width) ** (df - 1) for i in range(10000)
        )

    p_value = area(atan(abs(t_value) / sqrt(df))) / area(0)
    comparison = result.comparisons[0]
    assert comparison.method == "welch"
    assert comparison.effect == pytest.approx(effect)
    assert comparison.se == pytest.approx(se_fraction)
    assert comparison.degrees_of_freedom == pytest.approx(df)
    assert comparison.p_value == pytest.approx(p_value, abs=1e-8)
    # Four cells define six possible pairwise tests, even though reference 0
    # displays only three contrasts.
    assert result.pair_count == 6
    assert comparison.adjusted_p == pytest.approx(min(1, 6 * p_value))
