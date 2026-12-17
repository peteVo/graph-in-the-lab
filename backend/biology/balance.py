"""One fixed token-balance puzzle. See docs/TOY-FLUX.md."""

from typing import Literal

import networkx as nx
from pydantic import Field

from backend.graph import Edge, Graph, GraphModel, GraphSettings, Node, Position
from backend.project_models import graph_digest

COLUMNS = ["In", "Pair", "Split", "Direct", "Out"]
MASS = {"A": 1, "B": 2, "C": 1}
MATRIX = {
    "A": [1, -2, 0, -1, 0],
    "B": [0, 1, -1, 0, 0],
    "C": [0, 0, 2, 1, -1],
}
COORDINATES = {
    "In": (-6, 0),
    "A": (-4, 0),
    "Pair": (-2, 2),
    "B": (0, 2),
    "Split": (2, 2),
    "C": (4, 0),
    "Direct": (0, -2),
    "Out": (6, 0),
}
REFERENCE = {"In": 6, "Pair": 2, "Split": 2, "Direct": 2, "Out": 8}


class BalanceQuery(GraphModel):
    demand: int = Field(ge=0, le=8)
    reaction: Literal["Pair", "Split", "Direct"]
    capacity: int = Field(ge=0, le=2)


class BalancedFlow(GraphModel):
    minimum_pair: float
    maximum_pair: float
    flux: dict[str, float]
    residuals: dict[str, float]


class CapacityCase(GraphModel):
    limits: dict[str, int]
    maximum_output: int
    solution: BalancedFlow | None


class BalanceReport(GraphModel):
    query: BalanceQuery
    graph: Graph
    graph_sha256: str
    columns: list[str]
    matrix: dict[str, list[int]]
    mass_balance: dict[str, int]
    paths: list[list[str]]
    reference: CapacityCase
    comparison: CapacityCase


def _case(demand: int, limits: dict[str, int]) -> CapacityCase:
    # Pair and Split must carry identical flux to balance the intermediate B.
    p = min(limits["Pair"], limits["Split"])
    q = limits["Direct"]
    maximum = min(limits["In"], 2 * p + q, limits["Out"])
    solution = None
    if demand <= maximum:
        lower = max(0.0, (demand - q) / 2)
        upper = min(float(p), demand / 2)
        flux = {
            "In": float(demand),
            "Pair": upper,
            "Split": upper,
            "Direct": demand - 2 * upper,
            "Out": float(demand),
        }
        residuals = {
            token: sum(coef * flux[key] for coef, key in zip(row, COLUMNS, strict=True))
            for token, row in MATRIX.items()
        }
        solution = BalancedFlow(
            minimum_pair=lower, maximum_pair=upper, flux=flux, residuals=residuals
        )
    return CapacityCase(limits=limits, maximum_output=maximum, solution=solution)


def compare_balance(query: BalanceQuery) -> BalanceReport:
    limits = {**REFERENCE, query.reaction: query.capacity}
    nodes = [
        Node(id=token, label=token, attributes={"kind": "metabolite", "mass": mass})
        for token, mass in MASS.items()
    ] + [
        Node(
            id=name,
            label=name,
            attributes={
                "kind": "reaction",
                "reference_limit": REFERENCE[name],
                "comparison_limit": limits[name],
            },
        )
        for name in COLUMNS
    ]
    edges = []
    for token, row in MATRIX.items():
        for coefficient, name in zip(row, COLUMNS, strict=True):
            if coefficient == 0:
                continue
            start, end = (token, name) if coefficient < 0 else (name, token)
            edges.append(
                Edge(
                    id=f"{start}.{end}",
                    source=start,
                    target=end,
                    weight=abs(coefficient),
                    attributes={"stoichiometry": coefficient},
                )
            )
    graph = Graph(
        name="Fictional token pathway",
        nodes=nodes,
        edges=edges,
        settings=GraphSettings(
            directed=True, weighted=True, weight_unit="tokens per reaction"
        ),
        positions={name: Position(x=x, y=y) for name, (x, y) in COORDINATES.items()},
        attributes={
            "synthetic": True,
            "model": "token-balance-1",
            "settings": query.model_dump_json(),
        },
    )
    topology: nx.DiGraph[str] = nx.DiGraph()
    topology.add_edges_from((edge.source, edge.target) for edge in edges)
    paths = [
        path
        for source in MASS
        for target in MASS
        if source != target
        for path in nx.all_simple_paths(topology, source, target)
    ]
    return BalanceReport(
        query=query,
        graph=graph,
        graph_sha256=graph_digest(graph),
        columns=COLUMNS,
        matrix=MATRIX,
        mass_balance={
            name: sum(MASS[token] * row[i] for token, row in MATRIX.items())
            for i, name in enumerate(COLUMNS)
        },
        paths=paths,
        reference=_case(query.demand, REFERENCE),
        comparison=_case(query.demand, limits),
    )
