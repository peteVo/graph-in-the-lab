"""Independent checks of fictional biology examples and evidence labels."""

from math import log
from typing import Literal

import pytest

from backend.biology.balance import BalanceQuery, compare_balance
from backend.biology.circuits import CircuitQuery, simulate_circuit
from backend.biology.ecology import RemovalQuery, removal_cascade
from backend.biology.models import BiologyQuery
from backend.biology.service import BiologyService


@pytest.mark.parametrize("source", ["string", "biogrid", "uniprot", "reactome"])
def test_offline_provider_examples_are_explicitly_fictional(
    source: Literal["string", "biogrid", "uniprot", "reactome"],
) -> None:
    preview = BiologyService().preview(
        BiologyQuery(source=source, taxon="9606", live=False)
    )
    assert preview.live is False
    assert preview.graph.attributes["synthetic"] is True
    assert preview.graph.attributes["source_version"] == "teaching-1"
    assert preview.graph.attributes["attribution"] == "graph-in-the-lab"
    assert preview.graph.attributes["license"] == "Original fictional example"
    digest = str(preview.graph.attributes["source_digest"])
    assert len(digest) == 64 and set(digest) <= set("0123456789abcdef")
    assert preview.warnings and "invented" in preview.warnings[0].lower()
    assert not preview.graph.attributes["source_url"]
    assert not preview.graph.attributes["license_url"]
    if source == "uniprot":
        assert not preview.graph.edges
    if source == "reactome":
        assert preview.graph.settings.directed
        assert {edge.attributes["evidence"] for edge in preview.graph.edges} == {
            "contains"
        }


def test_mutual_inhibition_has_hand_computed_sync_and_async_successors() -> None:
    sync = simulate_circuit(
        CircuitQuery(circuit="mutual", update="synchronous", initial="00", steps=2)
    )
    assert sync.successors["00"] == ["11"]
    assert sync.trajectory == ["00", "11", "00"]
    assert {tuple(a.states) for a in sync.attractors} == {
        ("00", "11"),
        ("01",),
        ("10",),
    }
    assert [a.reachable for a in sync.attractors] == [True, False, False]

    async_report = simulate_circuit(
        CircuitQuery(
            circuit="mutual", update="asynchronous", initial="00", steps=1, seed=2
        )
    )
    assert async_report.successors["00"] == ["10", "01"]
    assert {tuple(a.states) for a in async_report.attractors} == {("01",), ("10",)}
    assert all(a.reachable for a in async_report.attractors)


def test_food_web_removal_rounds_diversity_and_denominator() -> None:
    report = removal_cascade(RemovalQuery(removed=["Reed"]))
    # Reed loss removes its sole consumer Snail next; Darter then loses its
    # sole prey. Skimmer remains on Mite and all other original species remain.
    assert report.losses == [["Reed"], ["Snail"], ["Darter"]]
    assert set(report.comparison.survivors) == {"Moss", "Mite", "Skimmer"}
    assert report.comparison.richness == 3
    assert report.comparison.persistence == 3 / 6
    # Original survivor indices 40, 10, 3 yield proportions 40/53, 10/53, 3/53.
    expected_h = -sum((n / 53) * log(n / 53) for n in (40, 10, 3))
    assert report.comparison.shannon == pytest.approx(expected_h)
    node_ids = {node.id for node in report.graph.nodes}
    assert all(
        edge.source in node_ids and edge.target in node_ids
        for edge in report.graph.edges
    )


def test_zero_capacity_changes_flux_feasibility_not_graph_reachability() -> None:
    report = compare_balance(BalanceQuery(demand=5, reaction="Pair", capacity=0))
    assert report.comparison.maximum_output == 2
    assert report.comparison.solution is None
    # A -> Direct -> C remains a topological path even though Pair is blocked.
    assert ["A", "Direct", "C"] in report.paths
    # Independently apply the mass row (1,2,1) to the internal stoichiometry.
    mass = {"A": 1, "B": 2, "C": 1}
    for column in ("Pair", "Split", "Direct"):
        assert (
            sum(
                mass[token] * report.matrix[token][report.columns.index(column)]
                for token in mass
            )
            == 0
        )
