from itertools import pairwise

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.biology.circuits import Circuit, CircuitQuery, Update, simulate_circuit
from backend.project_models import graph_digest


def test_mutual_inhibition_and_seeded_branch() -> None:
    query = CircuitQuery(circuit="mutual", update="synchronous", initial="00", steps=4)
    result = simulate_circuit(query)
    assert result.trajectory == ["00", "11", "00", "11", "00"]
    assert [(a.states, a.reachable) for a in result.attractors] == [
        (["00", "11"], True),
        (["01"], False),
        (["10"], False),
    ]
    assert result.graph.settings.directed
    assert {e.attributes["effect"] for e in result.graph.edges} == {"inhibition"}
    async_query = query.model_copy(update={"update": "asynchronous"})
    sample = simulate_circuit(async_query)
    assert sample == simulate_circuit(async_query)
    assert sample.successors == {
        "00": ["10", "01"],
        "11": ["01", "10"],
        "10": ["10"],
        "01": ["01"],
    }
    assert [a.states for a in sample.attractors] == [["01"], ["10"]]
    assert all(a.reachable for a in sample.attractors)
    outcomes = set()
    for seed in range(10):
        report = simulate_circuit(async_query.model_copy(update={"seed": seed}))
        assert report.attractors == sample.attractors
        assert report.trajectory[1:] == [report.trajectory[1]] * 4
        outcomes.add(report.trajectory[-1])
    assert outcomes == {"01", "10"}


@pytest.mark.parametrize("update", ["synchronous", "asynchronous"])
def test_negative_feedback_and_input_memory(update: Update) -> None:
    report = simulate_circuit(
        CircuitQuery(circuit="feedback", update=update, initial="00", steps=4)
    )
    assert report.trajectory == ["00", "10", "11", "01", "00"]
    assert len(report.attractors) == 1
    assert report.attractors[0].states == ["00", "01", "10", "11"]
    gate = simulate_circuit(
        CircuitQuery(circuit="inputs", update=update, initial="100")
    )
    assert gate.trajectory == ["100"] + ["101"] * 8
    assert [a.states for a in gate.attractors] == [["000"], ["010"], ["101"], ["110"]]
    assert gate.graph.nodes[-1].attributes["rule"] == "A AND NOT B"


@pytest.mark.parametrize("circuit", ["feedback", "mutual", "inputs"])
@pytest.mark.parametrize("update", ["synchronous", "asynchronous"])
def test_all_clamped_transition_spaces(circuit: Circuit, update: Update) -> None:
    letters = "ABC" if circuit == "inputs" else "AB"
    for index, letter in enumerate(letters):
        for value in "01":
            query = CircuitQuery(
                circuit=circuit,
                update=update,
                initial="0" * len(letters),
                hold=letter + value,
                steps=64,
            )
            report = simulate_circuit(query)
            assert len(report.successors) == 2 ** (len(letters) - 1)
            assert all(state[index] == value for state in report.successors)
            assert all(
                b in report.successors[a] for a, b in pairwise(report.trajectory)
            )
            for attractor in report.attractors:
                for state in attractor.states:
                    assert set(report.successors[state]) <= set(attractor.states)
            if circuit == "mutual" and query.hold == "A1":
                assert report.trajectory == ["10"] * 65 and len(report.attractors) == 1


def test_circuit_api_checks_dimensions_and_bounds() -> None:
    spec = {"circuit": "mutual", "update": "synchronous", "initial": "00"}
    with TestClient(create_app()) as client:
        invalid: list[dict[str, object]] = [
            {"circuit": "unknown"},
            {"hold": "C1"},
            {"hold": "A2"},
            {"initial": "000"},
            {"steps": 65},
            {"update": "implicit"},
            {"seed": -1},
            {"initial": "xy"},
        ]
        for bad in invalid:
            assert (
                client.post("/api/biology/circuits", json={**spec, **bad}).status_code
                == 422
            )
        response = client.post("/api/biology/circuits", json=spec)
        assert response.status_code == 200
        result = simulate_circuit(CircuitQuery.model_validate(spec))
        assert response.json() == result.model_dump()
        assert result.graph_sha256 == graph_digest(result.graph)
        assert (
            CircuitQuery.model_validate_json(str(result.graph.attributes["settings"]))
            == result.query
        )
