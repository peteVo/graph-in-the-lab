from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

MAX_NODES = 50_000
MAX_EDGES = 200_000


EntityId = Annotated[
    str,
    StringConstraints(
        min_length=1, max_length=80, pattern=r"^[A-Za-z0-9][A-Za-z0-9._:-]*$"
    ),
]
GraphName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=120),
]
AttributeName = Annotated[str, StringConstraints(min_length=1, max_length=128)]
AttributeText = Annotated[str, StringConstraints(max_length=8192)]
AttributeValue = bool | float | AttributeText | None
Attributes = Annotated[dict[AttributeName, AttributeValue], Field(max_length=64)]


class GraphModel(BaseModel):
    model_config = ConfigDict(
        strict=True,
        extra="forbid",
        allow_inf_nan=False,
        json_schema_serialization_defaults_required=True,
    )


class GraphSettings(GraphModel):
    directed: bool = False
    weighted: bool = False
    multigraph: bool = False
    allow_self_loops: bool = False
    weight_unit: AttributeName | None = None

    @model_validator(mode="after")
    def check_weight_unit(self) -> GraphSettings:
        if self.weight_unit is not None and not self.weighted:
            raise ValueError("Only a weighted graph can have a weight unit.")
        return self


class Node(GraphModel):
    id: EntityId
    label: AttributeText | None = None
    attributes: Attributes = Field(default_factory=dict)


class Edge(GraphModel):
    id: EntityId
    source: EntityId
    target: EntityId
    weight: float | None = None
    attributes: Attributes = Field(default_factory=dict)


class Position(GraphModel):
    x: float
    y: float


class Graph(GraphModel):
    schema_version: Literal[1] = 1
    name: GraphName
    settings: GraphSettings = Field(default_factory=GraphSettings)
    nodes: list[Node] = Field(default_factory=list, max_length=MAX_NODES)
    edges: list[Edge] = Field(default_factory=list, max_length=MAX_EDGES)
    positions: dict[str, Position] = Field(default_factory=dict, max_length=MAX_NODES)
    attributes: Attributes = Field(default_factory=dict)

    @field_validator("schema_version", mode="before")
    @classmethod
    def check_schema_version(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("Schema version must be the integer 1.")
        return value

    @model_validator(mode="after")
    def validate_topology(self) -> Graph:
        node_ids: set[str] = set()
        for node in self.nodes:
            if node.id in node_ids:
                raise ValueError(f"Node ID '{node.id}' appears more than once.")
            node_ids.add(node.id)

        edge_ids: set[str] = set()
        pairs: set[tuple[str, str]] = set()
        for edge in self.edges:
            if edge.id in edge_ids:
                raise ValueError(f"Edge ID '{edge.id}' appears more than once.")
            edge_ids.add(edge.id)
            self._check_edge(edge, node_ids)

            source, target = edge.source, edge.target
            if not self.settings.directed and source > target:
                source, target = target, source
            pair = (source, target)
            if not self.settings.multigraph and pair in pairs:
                raise ValueError(f"Parallel edge '{edge.id}' requires a multigraph.")
            pairs.add(pair)

        if self.positions.keys() - node_ids:
            raise ValueError("A position refers to a missing node.")
        return self

    def _check_edge(self, edge: Edge, node_ids: set[str]) -> None:
        if edge.source not in node_ids or edge.target not in node_ids:
            raise ValueError(f"Edge '{edge.id}' refers to a missing node.")
        if edge.source == edge.target and not self.settings.allow_self_loops:
            raise ValueError(f"Self-loop '{edge.id}' is disabled in this graph.")
        if self.settings.weighted and edge.weight is None:
            raise ValueError(f"Weighted edge '{edge.id}' requires a finite weight.")
        if not self.settings.weighted and edge.weight is not None:
            raise ValueError(
                f"Unweighted edge '{edge.id}' must omit its weight or use null."
            )

    def canonical_copy(self) -> Graph:
        graph = self.model_copy(deep=True)
        graph.nodes.sort(key=lambda node: node.id)
        graph.edges.sort(key=lambda edge: edge.id)
        graph.attributes = dict(sorted(graph.attributes.items()))
        graph.positions = dict(sorted(graph.positions.items()))
        for node in graph.nodes:
            node.attributes = dict(sorted(node.attributes.items()))
        for edge in graph.edges:
            if not graph.settings.directed and edge.source > edge.target:
                edge.source, edge.target = edge.target, edge.source
            edge.attributes = dict(sorted(edge.attributes.items()))
        return graph


class UnsupportedGraph(ValueError):
    """The graph's type or data is outside a method's domain."""


def require_graph(
    graph: Graph,
    *,
    directed: bool | None = None,
    weighted: bool | None = None,
    multigraph: bool = False,
    self_loops: bool = False,
    weight: Literal["ignored", "nonnegative", "positive", "signed"] = "ignored",
) -> None:
    """Check method assumptions before converting topology or using weights."""
    if directed is not None and graph.settings.directed != directed:
        kind = "directed" if directed else "undirected"
        raise UnsupportedGraph(f"This method requires a {kind} graph.")
    if weighted is not None and graph.settings.weighted != weighted:
        kind = "weighted" if weighted else "unweighted"
        raise UnsupportedGraph(f"This method requires a {kind} graph.")
    if graph.settings.multigraph and not multigraph:
        raise UnsupportedGraph("This method does not support multigraphs.")
    if not self_loops and any(edge.source == edge.target for edge in graph.edges):
        raise UnsupportedGraph("This method does not support self-loops.")
    if weight == "nonnegative" and any(
        edge.weight is not None and edge.weight < 0 for edge in graph.edges
    ):
        raise UnsupportedGraph("This method requires nonnegative edge weights.")
    if weight == "positive" and any(
        edge.weight is not None and edge.weight <= 0 for edge in graph.edges
    ):
        raise UnsupportedGraph("This method requires positive edge weights.")
