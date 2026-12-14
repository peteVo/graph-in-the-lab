from math import comb
from platform import python_version
from random import Random
from typing import Annotated, Literal

import networkx as nx
from pydantic import Field, model_validator

from backend.graph import (
    AttributeValue,
    Edge,
    Graph,
    GraphModel,
    GraphName,
    Node,
    Position,
)

MAX_PREVIEW_NODES = 600
MAX_SEED = 2**32 - 1
Count = Annotated[int, Field(ge=0, le=MAX_PREVIEW_NODES)]
PositiveCount = Annotated[int, Field(ge=1, le=MAX_PREVIEW_NODES)]
Probability = Annotated[float, Field(ge=0, le=1)]


class BuiltIn(GraphModel):
    name: GraphName | None = None


class Seeded(BuiltIn):
    seed: int = Field(default=0, ge=0, le=MAX_SEED)


class ErdosRenyiProbability(Seeded):
    kind: Literal["erdos-renyi-probability"]
    n: Count
    p: Probability


class ErdosRenyiEdges(Seeded):
    kind: Literal["erdos-renyi-edges"]
    n: Count
    m: int = Field(ge=0, le=comb(MAX_PREVIEW_NODES, 2))

    @model_validator(mode="after")
    def check_edge_count(self) -> ErdosRenyiEdges:
        if self.m > comb(self.n, 2):
            raise ValueError(f"{self.n} nodes allow at most {comb(self.n, 2)} edges.")
        return self


class BarabasiAlbert(Seeded):
    kind: Literal["barabasi-albert"]
    n: Annotated[int, Field(ge=2, le=MAX_PREVIEW_NODES)]
    m: PositiveCount

    @model_validator(mode="after")
    def check_attachment(self) -> BarabasiAlbert:
        if self.m >= self.n:
            raise ValueError(
                "Attachments per new node must be smaller than the node count."
            )
        return self


class WattsStrogatz(Seeded):
    kind: Literal["watts-strogatz"]
    n: Annotated[int, Field(ge=3, le=MAX_PREVIEW_NODES)]
    k: Annotated[int, Field(ge=2, le=MAX_PREVIEW_NODES)]
    p: Probability

    @model_validator(mode="after")
    def check_neighbors(self) -> WattsStrogatz:
        if self.k >= self.n or self.k % 2:
            raise ValueError(
                "Ring neighbors must be even and smaller than the node count."
            )
        return self


class StochasticBlock(Seeded):
    kind: Literal["stochastic-block"]
    sizes: Annotated[list[PositiveCount], Field(min_length=1, max_length=12)]
    probabilities: Annotated[
        list[Annotated[list[Probability], Field(min_length=1, max_length=12)]],
        Field(min_length=1, max_length=12),
    ]

    @model_validator(mode="after")
    def check_blocks(self) -> StochasticBlock:
        if sum(self.sizes) > MAX_PREVIEW_NODES:
            raise ValueError(
                f"Block sizes may sum to at most {MAX_PREVIEW_NODES} nodes."
            )
        count = len(self.sizes)
        if len(self.probabilities) != count or any(
            len(row) != count for row in self.probabilities
        ):
            raise ValueError(
                "The probability matrix needs one row and column per block."
            )
        for i, row in enumerate(self.probabilities):
            for j, probability in enumerate(row):
                if probability != self.probabilities[j][i]:
                    raise ValueError("The probability matrix must be symmetric.")
        return self


class Grid(BuiltIn):
    kind: Literal["grid"]
    rows: PositiveCount
    columns: PositiveCount

    @model_validator(mode="after")
    def check_grid_size(self) -> Grid:
        if self.rows * self.columns > MAX_PREVIEW_NODES:
            raise ValueError(
                f"Grid dimensions may produce at most {MAX_PREVIEW_NODES} nodes."
            )
        return self


class Tree(BuiltIn):
    kind: Literal["tree"]
    branching: Annotated[int, Field(ge=1, le=MAX_PREVIEW_NODES)]
    depth: Annotated[int, Field(ge=0, le=MAX_PREVIEW_NODES - 1)]

    @model_validator(mode="after")
    def check_tree_size(self) -> Tree:
        total, level = 1, 1
        for _ in range(self.depth):
            level *= self.branching
            total += level
            if total > MAX_PREVIEW_NODES:
                raise ValueError(
                    f"The tree may contain at most {MAX_PREVIEW_NODES} nodes."
                )
        return self


class Complete(BuiltIn):
    kind: Literal["complete"]
    n: Count


class Custom(GraphModel):
    kind: Literal["custom"]
    graph: Graph


Family = (
    ErdosRenyiProbability
    | ErdosRenyiEdges
    | BarabasiAlbert
    | WattsStrogatz
    | StochasticBlock
    | Grid
    | Tree
    | Complete
)
type GeneratorRequest = Annotated[Family | Custom, Field(discriminator="kind")]

FAMILY_NAMES = {
    "erdos-renyi-probability": "Erdős–Rényi G(n,p)",
    "erdos-renyi-edges": "Erdős–Rényi G(n,m)",
    "barabasi-albert": "Barabási–Albert network",
    "watts-strogatz": "Watts–Strogatz network",
    "stochastic-block": "Stochastic block model",
    "grid": "Rectangular grid",
    "tree": "Balanced tree",
    "complete": "Complete graph",
}


def _topology(model: Family) -> nx.Graph[int]:
    match model:
        case ErdosRenyiProbability():
            graph: nx.Graph[int] = nx.fast_gnp_random_graph(
                model.n, model.p, seed=Random(model.seed)
            )
        case ErdosRenyiEdges():
            graph = nx.gnm_random_graph(model.n, model.m, seed=Random(model.seed))
        case BarabasiAlbert():
            graph = nx.barabasi_albert_graph(model.n, model.m, seed=Random(model.seed))
        case WattsStrogatz():
            graph = nx.watts_strogatz_graph(
                model.n, model.k, model.p, seed=Random(model.seed)
            )
        case StochasticBlock():
            graph = nx.stochastic_block_model(
                model.sizes, model.probabilities, seed=Random(model.seed)
            )
        case Grid():
            lattice = nx.grid_2d_graph(model.rows, model.columns)
            graph = nx.convert_node_labels_to_integers(lattice, ordering="sorted")
        case Tree():
            graph = nx.balanced_tree(model.branching, model.depth)
        case Complete():
            graph = nx.complete_graph(model.n)
    return graph


def _node_id(index: int) -> str:
    return f"n{index + 1:04d}"


def generate_graph(request: GeneratorRequest) -> Graph:
    if isinstance(request, Custom):
        return request.graph.canonical_copy()

    topology = _topology(request)
    positions: dict[str, Position] = {}
    if isinstance(request, Grid):
        for index in topology:
            row, column = divmod(index, request.columns)
            positions[_node_id(index)] = Position(x=column, y=-row)

    blocks = (
        [
            block
            for block, size in enumerate(request.sizes, start=1)
            for _ in range(size)
        ]
        if isinstance(request, StochasticBlock)
        else []
    )
    nodes = [
        Node(
            id=_node_id(index),
            label=str(index + 1),
            attributes={"block": blocks[index]} if blocks else {},
        )
        for index in sorted(topology.nodes)
    ]
    pairs = sorted(
        (min(left, right), max(left, right)) for left, right in topology.edges
    )
    edges = [
        Edge(id=f"e{index:06d}", source=_node_id(left), target=_node_id(right))
        for index, (left, right) in enumerate(pairs, start=1)
    ]
    attributes: dict[str, AttributeValue] = {
        "generator": request.kind,
        "generator_parameters": request.model_dump_json(exclude={"kind", "name"}),
        "generator_networkx": nx.__version__,
        "generator_python": python_version(),
    }
    if isinstance(request, Seeded):
        attributes["generator_seed"] = request.seed
    return Graph(
        name=request.name or FAMILY_NAMES[request.kind],
        nodes=nodes,
        edges=edges,
        positions=positions,
        attributes=dict(sorted(attributes.items())),
    )
