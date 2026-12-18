from statistics import mean

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.ml.navigation import NavigationRequest, navigate, transition
from backend.project_models import graph_digest


def settings(failure: float = 0.6) -> NavigationRequest:
    return NavigationRequest(
        episodes=2000,
        failure=failure,
        exploration=0.25,
        training_seed=7,
        evaluation_seed=42,
    )


def test_transition_and_terminal_rewards() -> None:
    assert transition("Start", "Bridge", 1, 0) == ("Bridge", -1)
    assert transition("Bridge", "Goal", 0.5, 0.499) == ("Start", -4)
    assert transition("Bridge", "Goal", 0.5, 0.5) == ("Goal", 9)
    assert transition("D", "Goal", 1, 0) == ("Goal", 9)
    for u, v in [("Goal", "Bridge"), ("Start", "Goal"), ("Bridge", "A")]:
        with pytest.raises(ValueError):
            transition(u, v, 0.0, 0.0)


@pytest.mark.parametrize("failure", [0.0, 1.0])
def test_known_routes(failure: float) -> None:
    result = navigate(settings(failure))
    learned, shortest, random = result.evaluations
    assert learned.successes == 100
    assert learned.mean_points == (8 if failure == 0 else 6)
    assert learned.mean_moves == (2 if failure == 0 else 4)
    assert shortest.successes == (100 if failure == 0 else 0)
    assert shortest.mean_points == (8 if failure == 0 else -20)
    assert random.mean_points < learned.mean_points
    assert graph_digest(result.graph) == result.graph_sha256
    for policy in result.evaluations:
        assert len(policy.trials) == 100
        assert policy.mean_points == mean(t.points for t in policy.trials)
        assert policy.successes == sum(t.success for t in policy.trials)
        for t in policy.trials:
            assert len(t.moves) <= 8
            node = "Start"
            for m in t.moves:
                assert m.origin == node
                assert (m.destination, m.reward) == transition(
                    node, m.action, failure, 0.5
                )
                node = m.destination
            assert t.success == (node == "Goal")
            assert t.points == sum(m.reward for m in t.moves)
            assert t.success or len(t.moves) == 8


def test_separated_streams_and_action_values() -> None:
    spec = settings()
    first = navigate(spec)
    assert first == navigate(spec)
    other = navigate(spec.model_copy(update={"evaluation_seed": 11}))
    assert first.training_returns == other.training_returns
    assert first.values == other.values
    assert first.evaluations != other.evaluations
    assert len(first.values) == 80
    assert sum(a.greedy for a in first.values) == 40
    assert len(first.block_means) == 40
    assert first.block_means[0] == mean(first.training_returns[:50])
    assert sum(a.visits for a in first.values if a.remaining == 8) == spec.episodes
    for a in first.values:
        if not a.visits:
            assert a.value == 0.0
        if a.remaining == 1 and a.action != "Goal":
            assert a.value == pytest.approx(-(1 - 0.8**a.visits))
    assert (
        navigate(spec.model_copy(update={"training_seed": 8})).training_returns
        != first.training_returns
    )


def test_navigation_bounds_and_partial_block() -> None:
    url = "/api/ml/navigation"
    body = settings().model_dump()
    with TestClient(create_app()) as api:
        for key, value in [
            ("episodes", 5001),
            ("training_seed", 42),
            ("evaluation_seed", -1),
            ("failure", 1.01),
            ("exploration", -0.1),
        ]:
            assert api.post(url, json={**body, key: value}).status_code == 422
        response = api.post(url, json={**body, "episodes": 51})
        assert response.status_code == 200
        report = response.json()
        assert len(report["block_means"]) == 2
        assert report["block_means"][1] == report["training_returns"][-1]
