from collections import Counter
from itertools import combinations

import networkx as nx
import pytest

from backend.ml.datasets import load_dataset
from backend.ml.graph_tasks import edge_splits, graph_examples, neighbor_scores, ranking


def test_holdout_and_negatives() -> None:
    data = load_dataset("clustered")
    assert data.pairs
    sets = edge_splits(len(data.rows), data.pairs, 7)
    assert sets == edge_splits(len(data.rows), data.pairs, 7)
    assert sets != edge_splits(len(data.rows), data.pairs, 8)
    positive = [edge for group in sets.values() for edge in group.positive]
    negative = [edge for group in sets.values() for edge in group.negative]
    assert sorted(positive) == data.pairs
    assert len(set(negative)) == len(negative) == len(positive)
    assert not set(positive).intersection(negative)
    for group in sets.values():
        assert len(group.positive) == len(group.negative)
    assert all(0 <= i < j < len(data.rows) for i, j in negative)


def test_tied_rankings_and_isolates() -> None:
    assert neighbor_scores(6, [(0, 1), (1, 2), (2, 3)], [(0, 2), (0, 3), (4, 5)]) == [
        (1, 0.5),
        (0, 0.0),
        (0, 0.0),
    ]
    assert ranking([1.0, 1.0], [1.0, 1.0]).model_dump() == {
        "auc": 0.5,
        "average_precision": 0.5,
    }
    assert ranking([3.0, 2.0], [2.0, 1.0]).auc == pytest.approx(3.5 / 4)
    assert ranking([3.0, 2.0], [2.0, 1.0]).average_precision == pytest.approx(
        (1 + 2 / 3) / 2
    )
    assert ranking([0.0], [1.0]).auc == 0
    with pytest.raises(ValueError):
        ranking([], [1.0])


def test_whole_graph_splits() -> None:
    data = graph_examples(7)
    assert len(data) == len({item.id for item in data}) == 60
    assert data == graph_examples(7)
    changed = graph_examples(8)
    assert [item.pairs for item in data] == [item.pairs for item in changed]
    assert [item.split for item in data] != [item.split for item in changed]
    graphs = []
    for item in data:
        graph: nx.Graph[int] = nx.Graph()
        graph.add_edges_from(item.pairs)
        assert len(graph) == 16 and graph.number_of_edges() == 24
        assert nx.is_connected(graph)
        assert (max(dict(graph.degree()).values()) == 10) == (item.family == "hub")
        graphs.append(graph)
    for first, second in combinations(graphs, 2):
        if nx.could_be_isomorphic(first, second):
            assert not nx.is_isomorphic(first, second)
    for family in ("hub", "matching"):
        assert Counter(g.split for g in data if g.family == family) == dict(
            train=18, validation=6, test=6
        )
