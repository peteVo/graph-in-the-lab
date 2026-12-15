from itertools import combinations
from typing import Literal

import networkx as nx
import pytest

from backend.graph import Edge, Graph, Node
from backend.robustness import RobustnessSettings
from backend.simulation import SimulationSettings, build_simulation
from backend.simulation_types import SimulationError, SimulationFrame


def network(nodes: str, edges: str) -> Graph:
    return Graph(
        name="Fixture",
        nodes=[Node(id=node) for node in nodes],
        edges=[Edge(id=link, source=link[0], target=link[1]) for link in edges.split()],
    )


def run(
    graph: Graph, process: RobustnessSettings, seed: int = 1
) -> list[SimulationFrame]:
    engine = build_simulation(
        graph,
        SimulationSettings(process=process, seed=seed, transitions=process.transitions),
    )
    frames = [engine.initial()]
    while (frame := engine.advance(frames[-1])) is not None:
        frames.append(frame)
    return frames


def test_star_original_and_remaining_denominators() -> None:
    star = network("abcde", "ab ac ad ae")
    frames = run(
        star, RobustnessSettings(model="robustness", strategy="degree", removals=5)
    )
    assert frames[0].metrics["efficiency_original"] == pytest.approx(0.7)
    assert frames[1].states == {"a": {"removed_at": 1}}
    assert frames[1].metrics["components"] == 4
    assert frames[1].metrics["largest_original"] == pytest.approx(0.2)
    assert frames[1].metrics["largest_remaining"] == pytest.approx(0.25)
    assert frames[1].metrics["efficiency_remaining"] == 0
    assert frames[-2].metrics["connected"] == 1
    assert frames[-2].metrics["largest_remaining"] == 1
    assert frames[-1].metrics["components"] == 0
    assert frames[-1].metrics["connected"] == 0
    assert frames[-1].metrics["largest_remaining"] == 0
    assert frames[-1].metrics["fraction_removed"] == 1


@pytest.mark.parametrize("strategy", ["degree", "betweenness"])
def test_path_edge_removal_and_reverse_recovery(
    strategy: Literal["degree", "betweenness"],
) -> None:
    g = network("abcd", "ab bc cd")
    process = RobustnessSettings(
        model="robustness",
        target="edge",
        strategy=strategy,
        adaptive=True,
        removals=3,
        recovery="reverse",
    )
    frames = run(g, process)
    assert frames[0].metrics["efficiency_original"] == pytest.approx(13 / 18)
    assert frames[1].states == {"bc": {"removed_at": 1}}
    assert frames[1].metrics["largest"] == 2
    assert frames[1].metrics["efficiency_remaining"] == pytest.approx(1 / 3)
    assert frames[3].metrics["remaining_nodes"] == 4
    assert frames[3].metrics["remaining_edges"] == 0
    assert frames[3].metrics["largest"] == 1
    for a, b in zip(frames, reversed(frames), strict=True):
        assert a.metrics == b.metrics
        assert a.states == b.states


def test_static_and_adaptive_degree_diverge() -> None:
    g = network("abcde", "ab bc cd de")
    static = RobustnessSettings(model="robustness", strategy="degree", removals=2)
    adaptive = static.model_copy(update={"adaptive": True})
    assert set(run(g, static)[-1].states) == {"b", "c"}
    assert set(run(g, adaptive)[-1].states) == {"b", "d"}


def test_complete_graph_efficiency_and_component_limits() -> None:
    g = network("abcd", " ".join(a + b for a, b in combinations("abcd", 2)))
    frames = run(
        g,
        RobustnessSettings(
            model="robustness", strategy="betweenness", removals=4, adaptive=True
        ),
    )
    for step, frame in enumerate(frames):
        n = 4 - step
        assert frame.metrics["largest"] == n
        assert frame.metrics["largest_original"] == n / 4
        assert frame.metrics["efficiency_original"] == pytest.approx(n * (n - 1) / 12)
        assert frame.metrics["efficiency_remaining"] == float(n > 1)


@pytest.mark.parametrize("target", ["node", "edge"])
def test_matched_seed_removal_and_three_recovery_orders(
    target: Literal["node", "edge"],
) -> None:
    g = network("abcdefgh", "ab ac ad ae af bg ch fg")
    original = g.model_dump_json()
    spec = RobustnessSettings(model="robustness", target=target, removals=5)
    orders = set()
    for seed in range(6):
        base = run(g, spec, seed)
        orders.add(tuple(base[-1].states))
        for order in ("random", "reverse", "degree"):
            recovered = run(g, spec.model_copy(update={"recovery": order}), seed)
            assert recovered[:6] == base
            assert recovered[-1].metrics == base[0].metrics
            assert recovered[-1].states == {}
            for frame in recovered:
                expected: nx.Graph[str] = nx.Graph()
                expected.add_nodes_from(n.id for n in g.nodes)
                expected.add_edges_from((e.source, e.target) for e in g.edges)
                if target == "node":
                    expected.remove_nodes_from(frame.states)
                else:
                    expected.remove_edges_from((key[0], key[1]) for key in frame.states)
                assert frame.metrics["efficiency_remaining"] == pytest.approx(
                    nx.global_efficiency(expected)
                )
    assert len(orders) > 1
    assert g.model_dump_json() == original


def test_invalid_runs_never_start() -> None:
    spec = RobustnessSettings(model="robustness", target="edge", removals=1)
    g = network("ab", "ab")
    with pytest.raises(SimulationError, match="one transition"):
        build_simulation(g, SimulationSettings(process=spec, transitions=2))
    g.settings.directed = True
    with pytest.raises(SimulationError, match="undirected"):
        run(g, spec)
    with pytest.raises(SimulationError, match="exceeds"):
        run(network("a", ""), spec)
