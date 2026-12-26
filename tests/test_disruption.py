from uuid import UUID

import pytest
from pydantic import ValidationError

from backend.disruption import DisruptionDesign, compare_repairs
from backend.failure_analysis import FailureAnalysisError
from backend.graph import Edge, Graph, GraphSettings, Node
from backend.project_models import graph_digest
from backend.simulation import SimulationGraphRef


def path_graph() -> Graph:
    return Graph(
        name="Path",
        nodes=[Node(id=node) for node in "abcde"],
        edges=[
            Edge(id="ab", source="a", target="b"),
            Edge(id="bc", source="b", target="c"),
            Edge(id="cd", source="c", target="d"),
            Edge(id="de", source="d", target="e"),
        ],
    )


def design(
    damage: list[str] | None = None, *, seed: int = 19, draws: int = 8
) -> DisruptionDesign:
    return DisruptionDesign(
        source=SimulationGraphRef(
            id=UUID("00000000-0000-0000-0000-000000000041"), revision=2
        ),
        damage=damage or ["ab", "bc", "cd"],
        seed=seed,
        draws=draws,
    )


def test_damage_and_repair_curves_keep_order_pair_gains_and_area() -> None:
    result = compare_repairs(path_graph(), design())

    assert result.version == "matched-disruption-1"
    assert result.design == design()
    assert result.graph_sha256 == graph_digest(path_graph())
    assert result.original_pairs == 10
    assert [state.edge_id for state in result.damage.states] == [None, "ab", "bc", "cd"]
    assert [state.reachable_pairs for state in result.damage.states] == [10, 6, 3, 1]
    assert [state.fraction for state in result.damage.states] == [1, 0.6, 0.3, 0.1]
    assert result.damage.area == pytest.approx((0.8 + 0.45 + 0.2) / 3)

    assert result.reverse_repair.order == ["cd", "bc", "ab"]
    assert [state.edge_id for state in result.reverse_repair.states] == [
        None,
        "cd",
        "bc",
        "ab",
    ]
    assert [state.reachable_pairs for state in result.reverse_repair.states] == [
        1,
        3,
        6,
        10,
    ]
    assert [state.recovered_pairs for state in result.reverse_repair.states] == [
        0,
        2,
        3,
        4,
    ]
    assert result.reverse_repair.area == pytest.approx((0.2 + 0.45 + 0.8) / 3)

    assert result.degree_repair.order == ["bc", "cd", "ab"]
    assert [state.recovered_pairs for state in result.degree_repair.states] == [
        0,
        1,
        4,
        4,
    ]
    assert result.degree_repair.area == pytest.approx((0.15 + 0.4 + 0.8) / 3)
    assert result.whole_area_reverse == pytest.approx(
        (0.8 + 0.45 + 0.2 + 0.2 + 0.45 + 0.8) / 6
    )
    assert result.whole_area_degree == pytest.approx(
        (0.8 + 0.45 + 0.2 + 0.15 + 0.4 + 0.8) / 6
    )
    assert result.whole_area_reverse != result.whole_area_degree
    assert result.reverse_repair.states[-1].reachable_pairs == 10
    assert result.degree_repair.states[-1].reachable_pairs == 10


def test_damage_order_is_exact_and_degree_order_ties_use_edge_id() -> None:
    graph = Graph(
        name="Equal degree",
        nodes=[Node(id=node) for node in "abcd"],
        edges=[
            Edge(id="da", source="d", target="a"),
            Edge(id="bc", source="b", target="c"),
            Edge(id="ab", source="a", target="b"),
            Edge(id="cd", source="c", target="d"),
        ],
    )
    result = compare_repairs(graph, design(["cd", "ab"]))
    assert [state.edge_id for state in result.damage.states] == [None, "cd", "ab"]
    assert result.reverse_repair.order == ["ab", "cd"]
    assert result.degree_repair.order == ["ab", "cd"]


def test_seeded_random_subsets_are_deterministic_sorted_and_size_matched() -> None:
    graph = path_graph()
    first = compare_repairs(graph, design(draws=100))
    repeat = compare_repairs(graph, design(draws=100))
    assert first.random_subsets == repeat.random_subsets
    assert len(first.random_subsets) == 100
    assert all(len(item.edge_ids) == 3 for item in first.random_subsets)
    assert all(item.edge_ids == sorted(item.edge_ids) for item in first.random_subsets)
    assert len({tuple(item.edge_ids) for item in first.random_subsets}) < 100


def test_reconnected_endpoints_recover_only_newly_reachable_pairs() -> None:
    graph = Graph(
        name="Triangle with tail",
        nodes=[Node(id=node) for node in "abcd"],
        edges=[
            Edge(id="ab", source="a", target="b"),
            Edge(id="ac", source="a", target="c"),
            Edge(id="bc", source="b", target="c"),
            Edge(id="cd", source="c", target="d"),
        ],
    )
    result = compare_repairs(graph, design(["ab", "ac", "cd"], draws=1))
    assert [state.reachable_pairs for state in result.damage.states] == [6, 6, 3, 1]
    assert [state.recovered_pairs for state in result.reverse_repair.states] == [
        0,
        2,
        3,
        0,
    ]


def test_unsupported_graphs_and_missing_or_duplicate_ids_fail_informatively() -> None:
    unsupported = path_graph().model_copy(
        update={"settings": GraphSettings(directed=True)}
    )
    with pytest.raises(FailureAnalysisError, match="simple, loop-free"):
        compare_repairs(unsupported, design())
    with pytest.raises(FailureAnalysisError, match="not present in the graph"):
        compare_repairs(path_graph(), design(["missing"]))
    with pytest.raises(FailureAnalysisError, match="unique and in order"):
        compare_repairs(path_graph(), design(["ab", "ab"]))


def test_graph_size_limit_is_shared_with_failure_analysis() -> None:
    graph = Graph(name="Too many nodes", nodes=[Node(id=f"n{i}") for i in range(151)])
    with pytest.raises(FailureAnalysisError, match="150 nodes and 500 edges"):
        compare_repairs(graph, design())


@pytest.mark.parametrize(
    "values",
    [
        {"seed": -1},
        {"seed": 2**32},
        {"draws": 0},
        {"draws": 101},
        {"damage": []},
        {"damage": [f"e{i}" for i in range(501)]},
    ],
)
def test_design_rejects_out_of_range_fields(values: dict[str, object]) -> None:
    kwargs: dict[str, object] = {
        "source": design().source,
        "damage": ["ab"],
        "seed": 1,
        "draws": 1,
    }
    kwargs.update(values)
    with pytest.raises(ValidationError):
        DisruptionDesign.model_validate(kwargs)
