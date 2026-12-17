"""Original fictional data. No external records or observed biological scores."""

from backend.biology.models import BiologyQuery
from backend.graph import Edge, Graph, GraphSettings, Node


def example(query: BiologyQuery) -> Graph:
    source = query.source
    names = ["Alder", "Birch", "Cedar", "Elm", "Maple", "Oak", "Pine", "Willow"]
    nodes = [
        Node(
            id=f"demo.{i}",
            label=name,
            attributes={
                "annotation": f"Example group {1 + i // 4}",
                "kind": "protein",
                "group": "North" if i < 4 else "South",
            },
        )
        for i, name in enumerate(names)
    ]
    edges = []
    if source == "reactome":
        nodes = [
            Node(
                id="demo.path", label="Example pathway", attributes={"kind": "Pathway"}
            )
        ] + [
            Node(id=f"demo.event{i}", label=f"Event {i}", attributes={"kind": "Event"})
            for i in range(1, 4)
        ]
        edges = [
            Edge(
                id=f"link{i}",
                source=nodes[0].id,
                target=node.id,
                attributes={"evidence": "contains"},
            )
            for i, node in enumerate(nodes[1:])
        ]
    elif source != "uniprot":
        pairs = [
            (0, 1),
            (1, 2),
            (2, 3),
            (0, 2),
            (0, 3),
            (3, 4),
            (4, 5),
            (5, 6),
            (6, 7),
            (4, 7),
            (4, 6),
        ]
        for i, (a, b) in enumerate(pairs):
            edge = Edge(
                id=f"link{i}",
                source=nodes[a].id,
                target=nodes[b].id,
                attributes={"evidence": "experiment" if i % 2 == 0 else "database"},
            )
            if source == "string":
                edge.attributes["confidence"] = (
                    0.42 if i == 5 else 0.9 if i % 2 == 0 else 0.75
                )
            else:
                edge.attributes["interaction_type"] = (
                    "physical" if i != 5 else "genetic"
                )
                edge.attributes["publication"] = f"demo-{i}"
            edges.append(edge)
    return Graph(
        name=f"Teaching example · {source}",
        settings=GraphSettings(directed=source == "reactome"),
        nodes=nodes,
        edges=edges,
    )
