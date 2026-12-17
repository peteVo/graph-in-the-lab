from itertools import product

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.biology.balance import BalanceQuery, compare_balance
from backend.project_models import graph_digest


def test_graph_and_stoichiometry_agree() -> None:
    report = compare_balance(BalanceQuery(demand=5, reaction="Pair", capacity=1))
    graph = report.graph
    assert graph.settings.directed and graph.settings.weighted
    kinds = {n.id: n.attributes["kind"] for n in graph.nodes}
    assert len(kinds) == 8 and len(graph.edges) == 8
    for edge in graph.edges:
        assert kinds[edge.source] != kinds[edge.target]
        token, reaction = (
            (edge.source, edge.target)
            if kinds[edge.source] == "metabolite"
            else (edge.target, edge.source)
        )
        coefficient = report.matrix[token][report.columns.index(reaction)]
        assert edge.attributes["stoichiometry"] == coefficient
        assert edge.weight == abs(coefficient)
        assert (edge.source == token) == (coefficient < 0)
    assert report.mass_balance == {
        "In": 1,
        "Pair": 0,
        "Split": 0,
        "Direct": 0,
        "Out": -1,
    }
    assert {tuple(path) for path in report.paths} == {
        ("A", "Pair", "B"),
        ("A", "Direct", "C"),
        ("A", "Pair", "B", "Split", "C"),
        ("B", "Split", "C"),
    }
    assert graph_digest(graph) == report.graph_sha256


def test_capacity_and_balance_are_distinct_from_paths() -> None:
    result = compare_balance(BalanceQuery(reaction="Pair", capacity=1, demand=5))
    assert result.reference.maximum_output == 6
    baseline = result.reference.solution
    assert baseline and (baseline.minimum_pair, baseline.maximum_pair) == (1.5, 2)
    assert baseline.flux == {"In": 5, "Pair": 2, "Split": 2, "Direct": 1, "Out": 5}
    assert result.comparison.maximum_output == 4 and result.comparison.solution is None
    reduced = compare_balance(BalanceQuery(reaction="Pair", capacity=1, demand=4))
    assert reduced.paths == result.paths
    solved = reduced.comparison.solution
    assert solved and solved.minimum_pair == solved.maximum_pair == 1
    assert solved.flux == {"In": 4, "Pair": 1, "Split": 1, "Direct": 2, "Out": 4}
    blocked = compare_balance(BalanceQuery(reaction="Pair", capacity=0, demand=4))
    assert blocked.paths == result.paths and blocked.comparison.solution is None


@pytest.mark.parametrize("reaction", ["Pair", "Split", "Direct"])
def test_all_bounds_against_independent_enumeration(reaction: str) -> None:
    # Half-unit grid includes every extreme point for these integer inputs.
    for demand, capacity in product(range(9), range(3)):
        report = compare_balance(
            BalanceQuery.model_validate(
                {"reaction": reaction, "capacity": capacity, "demand": demand}
            )
        )
        case = report.comparison
        feasible = []
        for pair, split, direct in product(range(5), repeat=3):
            rates = {"Pair": pair / 2, "Split": split / 2, "Direct": direct / 2}
            if rates[reaction] > capacity or pair != split:
                continue
            if pair + direct / 2 == demand and split + direct / 2 == demand:
                feasible.append(pair / 2)
        assert bool(feasible) == (case.solution is not None)
        assert (case.maximum_output >= demand) == bool(feasible)
        if case.solution:
            assert case.solution.minimum_pair == min(feasible)
            assert case.solution.maximum_pair == max(feasible)
            assert case.solution.residuals == {"A": 0, "B": 0, "C": 0}
            assert all(0 <= v <= case.limits[k] for k, v in case.solution.flux.items())


def test_api_accepts_only_the_fixed_exercise() -> None:
    base = {"reaction": "Split", "capacity": 1, "demand": 0}
    invalid: list[dict[str, object]] = [
        {"reaction": "In"},
        {"capacity": 3},
        {"demand": -1},
        {"demand": 9},
        {"demand": True},
        {"matrix": []},
    ]
    with TestClient(create_app()) as client:
        for bad in invalid:
            assert (
                client.post("/api/biology/balance", json={**base, **bad}).status_code
                == 422
            )
        result = client.post("/api/biology/balance", json=base)
        assert result.status_code == 200
        assert set(result.json()["comparison"]["solution"]["flux"].values()) == {0}
