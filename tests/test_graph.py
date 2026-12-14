from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.graph import (
    Edge,
    Graph,
    GraphSettings,
    Node,
    UnsupportedGraph,
    require_graph,
)
from backend.graph_store import GraphNotFound, GraphStore, RevisionConflict


def test_empty_graph_and_disconnected_graph_are_valid() -> None:
    assert Graph(name="Empty").nodes == []
    graph = Graph(name="Disconnected", nodes=[Node(id="b"), Node(id="a")])
    assert graph.edges == []
    assert [node.id for node in graph.canonical_copy().nodes] == ["a", "b"]


def test_directed_antiparallel_edges_are_not_parallel() -> None:
    graph = Graph(
        name="Two directions",
        settings=GraphSettings(directed=True),
        nodes=[Node(id="a"), Node(id="b")],
        edges=[
            Edge(id="one", source="a", target="b"),
            Edge(id="two", source="b", target="a"),
        ],
    ).canonical_copy()
    assert [(edge.source, edge.target) for edge in graph.edges] == [
        ("a", "b"),
        ("b", "a"),
    ]


@pytest.mark.parametrize(
    ("fields", "message"),
    [
        ({"schema_version": 2}, "Input should be 1"),
        ({"schema_version": True}, "Schema version must be the integer 1"),
        ({"settings": {"directed": "true"}}, "valid boolean"),
        ({"settings": {"weight_unit": "km"}}, "Only a weighted graph"),
        ({"nodes": [{"id": "a"}, {"id": "a"}]}, "appears more than once"),
        ({"nodes": [{"id": "a\n"}]}, "match pattern"),
        ({"nodes": [{"id": "a", "label": "\ud800"}]}, "unicode string"),
        ({"attributes": {"bad": ["scalar required"]}}, "valid number"),
        ({"attributes": {"bad": float("inf")}}, "finite number"),
        (
            {"edges": [{"id": "e", "source": "a", "target": "z"}]},
            "refers to a missing node",
        ),
        (
            {"edges": [{"id": "e", "source": "a", "target": "a"}]},
            "Self-loop 'e' is disabled",
        ),
        (
            {
                "edges": [
                    {"id": "e", "source": "a", "target": "b"},
                    {"id": "e", "source": "b", "target": "a"},
                ]
            },
            "Edge ID 'e' appears more than once",
        ),
        (
            {
                "edges": [
                    {"id": "left", "source": "a", "target": "b"},
                    {"id": "right", "source": "b", "target": "a"},
                ]
            },
            "Parallel edge 'right'",
        ),
        (
            {
                "settings": {"weighted": True},
                "edges": [{"id": "e", "source": "a", "target": "b"}],
            },
            "requires a finite weight",
        ),
        (
            {"edges": [{"id": "e", "source": "a", "target": "b", "weight": 0}]},
            "must omit its weight",
        ),
        (
            {
                "settings": {"weighted": True},
                "edges": [{"id": "e", "source": "a", "target": "b", "weight": True}],
            },
            "valid number",
        ),
        ({"positions": {"z": {"x": 1, "y": 2}}}, "refers to a missing node"),
        ({"positions": {"a": {"x": float("nan"), "y": 2}}}, "finite number"),
        ({"extra": None}, "Extra inputs"),
    ],
)
def test_graph_rejects_invalid_input(fields: dict[str, object], message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        Graph.model_validate(
            {"name": "Invalid", "nodes": [{"id": "a"}, {"id": "b"}], **fields}
        )


def test_method_validates_supported_graphs_and_weight_domains() -> None:
    graph = Graph(
        name="Signed",
        settings=GraphSettings(
            directed=True, weighted=True, multigraph=True, allow_self_loops=True
        ),
        nodes=[Node(id="a")],
        edges=[Edge(id="loop", source="a", target="a", weight=-2)],
    )
    with pytest.raises(UnsupportedGraph, match="undirected"):
        require_graph(graph, directed=False)
    with pytest.raises(UnsupportedGraph, match="unweighted"):
        require_graph(graph, weighted=False)
    with pytest.raises(UnsupportedGraph, match="multigraph"):
        require_graph(graph)
    with pytest.raises(UnsupportedGraph, match="self-loops"):
        require_graph(graph, multigraph=True)
    with pytest.raises(UnsupportedGraph, match="nonnegative"):
        require_graph(graph, multigraph=True, self_loops=True, weight="nonnegative")
    require_graph(
        graph,
        directed=True,
        weighted=True,
        multigraph=True,
        self_loops=True,
        weight="signed",
    )

    graph.edges[0].weight = 0
    require_graph(graph, multigraph=True, self_loops=True, weight="nonnegative")
    with pytest.raises(UnsupportedGraph, match="positive"):
        require_graph(graph, multigraph=True, self_loops=True, weight="positive")


def test_store_snapshots_do_not_share_mutable_data() -> None:
    store = GraphStore()
    graph = Graph(name="Original", nodes=[Node(id="a", attributes={"group": "old"})])
    created = store.create(graph)
    graph.nodes[0].attributes["group"] = "new"
    created.graph.nodes[0].attributes.clear()
    second = store.replace(created.id, 1, graph)
    assert second.revision == 2
    assert store.read(created.id, 1).graph.nodes[0].attributes == {"group": "old"}
    assert store.read(created.id).graph.nodes[0].attributes == {"group": "new"}
    with pytest.raises(GraphNotFound, match="Revision 3"):
        store.read(created.id, 3)
    with pytest.raises(GraphNotFound, match="does not exist"):
        store.read(uuid4())


def test_two_writers_using_one_revision_cannot_both_commit() -> None:
    store = GraphStore()
    original = store.create(Graph(name="Original"))

    def replace(name: str) -> bool:
        try:
            store.replace(original.id, 1, Graph(name=name))
        except RevisionConflict:
            return False
        return True

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(replace, ["First", "Second"]))

    assert sorted(results) == [False, True]
    assert [entry.revision for entry in store.history(original.id)] == [1, 2]
