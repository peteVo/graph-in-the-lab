from itertools import combinations
from math import log

import networkx as nx
import pytest
from fastapi.testclient import TestClient
from scipy.integrate import solve_ivp  # type: ignore[import-untyped]

from backend.app import create_app
from backend.biology.ecology import (
    ABUNDANCE,
    PredatorQuery,
    RemovalQuery,
    predator_prey,
    removal_cascade,
)


def test_trophic_direction_and_synchronous_losses() -> None:
    result = removal_cascade(RemovalQuery(removed=["Reed"]))
    assert result.graph.settings.directed
    assert result.losses == [["Reed"], ["Snail"], ["Darter"]]
    assert result.comparison.survivors == ["Mite", "Moss", "Skimmer"]
    assert result.comparison.persistence == 0.5
    assert result.reference.richness == 6
    expected = -sum(x / 53 * log(x / 53) for x in [40, 10, 3])
    assert result.comparison.shannon == pytest.approx(expected)
    assert ("Reed", "Snail") in {
        (edge.source, edge.target) for edge in result.graph.edges
    }
    both = removal_cascade(RemovalQuery(removed=["Reed", "Moss"]))
    assert both.comparison.shannon is None and both.comparison.richness == 0
    assert both.losses == [["Moss", "Reed"], ["Mite", "Snail"], ["Darter", "Skimmer"]]
    top = removal_cascade(RemovalQuery(removed=["Darter"]))
    assert top.losses == [["Darter"]]


def test_all_removal_sets_against_producer_reachability() -> None:
    for size in range(7):
        for removed in combinations(ABUNDANCE, size):
            result = removal_cascade(RemovalQuery(removed=list(removed)))
            graph: nx.DiGraph[str] = nx.DiGraph()
            graph.add_edges_from(
                (edge.source, edge.target) for edge in result.graph.edges
            )
            graph.remove_nodes_from(removed)
            survivors = {"Reed", "Moss"} - set(removed)
            for plant in list(survivors):
                survivors.update(nx.descendants(graph, plant))
            assert set(result.comparison.survivors) == survivors
            assert result.comparison.richness + sum(map(len, result.losses)) == 6
            assert result.comparison.persistence == len(survivors) / 6
            if len(survivors) == 1:
                assert result.comparison.shannon == 0
            if not removed:
                assert result.comparison == result.reference and not result.losses


@pytest.mark.parametrize(
    ("prey", "predator"), [(1, 1), (1.5, 1), (0.5, 2), (2, 0.5), (2, 2), (0.5, 0.5)]
)
def test_positive_trajectory_against_independent_solver(
    prey: float, predator: float
) -> None:
    report = predator_prey(PredatorQuery(prey=prey, predator=predator))
    samples = report.samples
    assert [s.time for s in samples] == [i / 10 for i in range(201)]
    assert min(min(s.prey, s.predator) for s in samples) > 0
    reference = solve_ivp(
        lambda t, z: (z[0] * (1 - z[1]), z[1] * (z[0] - 1)),
        (0, 20),
        [prey, predator],
        t_eval=[s.time for s in samples],
        method="DOP853",
        rtol=1e-12,
        atol=1e-13,
    )
    assert reference.success
    assert [s.prey for s in samples] == pytest.approx(reference.y[0], abs=1e-7)
    assert [s.predator for s in samples] == pytest.approx(reference.y[1], abs=1e-7)
    assert report.invariant_drift < 1e-8
    if prey == predator == 1:
        assert report.prey_deviation == report.predator_deviation == 0
    if prey == 1.5 and predator == 1:
        assert samples[1].predator > 1 and samples[1].prey < 1.5
        assert 0 < max(samples[:50], key=lambda s: s.predator).time < 3


def test_ecology_api() -> None:
    with TestClient(create_app()) as client:
        for bad in [["Reed", "Reed"], ["invalid"]]:
            assert (
                client.post("/api/biology/food-web", json={"removed": bad}).status_code
                == 422
            )
        assert (
            client.post("/api/biology/food-web", json={"removed": []}).status_code
            == 200
        )
        for bad_value in [0, -1, 2.1, True]:
            assert (
                client.post(
                    "/api/biology/predator-prey",
                    json={"prey": bad_value, "predator": 1},
                ).status_code
                == 422
            )
        result = client.post(
            "/api/biology/predator-prey", json={"prey": 1.5, "predator": 1}
        )
        assert result.status_code == 200 and len(result.json()["samples"]) == 201
