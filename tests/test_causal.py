from itertools import combinations
from math import factorial

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.ml.causal import CausalRequest, analyze, simulate
from backend.ml.discovery import equivalence, skeleton
from backend.project_models import graph_digest


def spec(edges: str = "AB BC", **changes: object) -> CausalRequest:
    settings: dict[str, object] = dict(
        count=3,
        arrows=[
            dict(source=pair[0], target=pair[1], coefficient=1.0)
            for pair in edges.split()
        ],
        left="A",
        right="C",
        given=[],
        intervene="A",
        value=2.0,
        samples=1000,
        seed=7,
        alpha=0.01,
    )
    return CausalRequest.model_validate({**settings, **changes})


@pytest.mark.parametrize(
    ("edges", "given", "separated"),
    [
        ("AB BC", [], False),
        ("AB BC", ["B"], True),
        ("BA BC", ["B"], True),
        ("AB CB", [], True),
        ("AB CB", ["B"], False),
        ("AB CB BD", ["D"], False),
        ("AC AB BC", ["B"], False),
        ("", [], True),
    ],
)
def test_query(edges: str, given: list[str], separated: bool) -> None:
    request = spec(edges, given=given, count=4 if "D" in edges else 3)
    assert analyze(request).separated is separated


def test_intervention_replaces_one_equation() -> None:
    request = spec("CA AB CB", intervene="A", value=-2.0)
    request.arrows[1].coefficient = -1.5
    noise = np.array([[2.0, 0.0, 1.0], [-1.0, 4.0, 2.0]])
    np.testing.assert_allclose(
        simulate(request, noise, False), [[3.0, -3.5, 1.0], [1.0, 4.5, 2.0]]
    )
    np.testing.assert_allclose(
        simulate(request, noise, True), [[-2.0, 4.0, 1.0], [-2.0, 9.0, 2.0]]
    )
    report = analyze(request)
    assert [s.model_shift for s in report.summaries] == [-2.0, 3.0, 0.0]
    assert graph_digest(report.graph) == report.graph_sha256
    assert report.graph.settings.directed and report.graph.settings.weighted
    assert report == analyze(request)
    changed = analyze(spec("CA AB CB", arrows=request.arrows, intervene="B", value=5.0))
    assert changed.observations == report.observations
    assert changed.interventions != report.interventions
    assert changed.pairs == report.pairs and changed.checks == report.checks


def test_chain_collider_and_permutation() -> None:
    chain = analyze(spec())
    assert chain.equivalent_dags == 3
    assert [p.estimated for p in chain.pairs] == ["reversible", "absent", "reversible"]
    collider = analyze(spec("AB CB BD", count=4))
    assert collider.equivalent_dags == 1
    assert all(p.actual == p.estimated for p in collider.pairs)
    assert all(0 <= p.retained <= 40 for p in collider.pairs)
    x = np.array(collider.observations)
    first = skeleton(x, list("ABCD"), 0.01)
    second = skeleton(x[:, ::-1], list("DCBA"), 0.01)
    assert first[:2] == second[:2]
    assert first[0] == {("A", "B"), ("B", "C"), ("B", "D")}
    for check in first[2]:
        design = np.column_stack(
            [np.ones(len(x)), *(x[:, "ABCD".index(u)] for u in check.given)]
        )
        outcomes = x[:, ["ABCD".index(u) for u in (check.left, check.right)]]
        residual = outcomes - design @ np.linalg.lstsq(design, outcomes, rcond=None)[0]
        assert check.correlation == pytest.approx(
            np.corrcoef(residual.T)[0, 1], abs=1e-10
        )


def test_orientation_enumeration() -> None:
    # Each acyclic tournament is a total ordering.
    assert equivalence(set(combinations("ABCDE", 2)), {}) == (factorial(5), set())
    assert equivalence(set(), {}) == (1, set())
    # Incompatible empirical collider claims A -> B <- C and B -> C <- D.
    assert equivalence(
        {("A", "B"), ("B", "C"), ("C", "D")},
        {("A", "C"): (), ("B", "D"): (), ("A", "D"): ()},
    ) == (0, set())


def test_api_bounds_and_cycle_rejection() -> None:
    with TestClient(create_app()) as api:
        body = spec().model_dump()
        assert api.post("/api/ml/causal", json=body).status_code == 200
        invalid: list[dict[str, object]] = [
            {"count": 6},
            {"count": 2},
            {"given": ["A"]},
            {"given": ["B", "B"]},
            {"left": "E"},
            {"intervene": "D"},
            {"samples": 2001},
            {"alpha": 0.2},
            {"value": 6},
            {"seed": -1},
            {"arrows": body["arrows"] * 2},
            {"arrows": [*body["arrows"], dict(source="C", target="A", coefficient=1)]},
            {"arrows": [dict(source="A", target="B", coefficient=0)]},
        ]
        for changes in invalid:
            assert (
                api.post("/api/ml/causal", json={**body, **changes}).status_code == 422
            )
