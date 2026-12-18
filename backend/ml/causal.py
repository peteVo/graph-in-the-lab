"""Synthetic linear Gaussian causal lab. See docs/CAUSAL-GRAPHS.md."""

from collections import Counter
from itertools import combinations
from platform import python_version
from typing import Literal, Self

import networkx as nx
import numpy as np
from pydantic import Field, model_validator

from backend.graph import Edge, Graph, GraphModel, GraphSettings, Node, Position
from backend.ml.discovery import Matrix, Pair, SeparationTest, equivalence, skeleton
from backend.project_models import graph_digest

type Variable = Literal["A", "B", "C", "D", "E"]


class Arrow(GraphModel):
    source: Variable
    target: Variable
    coefficient: float = Field(ge=-2, le=2)


class CausalRequest(GraphModel):
    count: int = Field(ge=3, le=5)
    arrows: list[Arrow] = Field(max_length=10)
    left: Variable
    right: Variable
    given: list[Variable] = Field(max_length=3)
    intervene: Variable
    value: float = Field(ge=-5, le=5)
    samples: int = Field(ge=100, le=2000)
    seed: int = Field(ge=0, le=2**31 - 1)
    alpha: float = Field(ge=0.001, le=0.1)

    def names(self) -> list[str]:
        return list("ABCDE"[: self.count])

    def dag(self) -> nx.DiGraph[str]:
        g: nx.DiGraph[str] = nx.DiGraph()
        g.add_nodes_from(self.names())
        for a in self.arrows:
            g.add_edge(a.source, a.target, weight=a.coefficient)
        return g

    @model_validator(mode="after")
    def check_model(self) -> Self:
        dag = self.dag()
        query = [self.left, self.right, *self.given]
        if (set(dag) | set(query) | {self.intervene}) - set(self.names()):
            raise ValueError("Choose variables in this graph.")
        if len(set(query)) != len(query):
            raise ValueError("Use distinct endpoints and conditioning variables.")
        if len(dag.edges) != len(self.arrows) or any(
            a.coefficient == 0 for a in self.arrows
        ):
            raise ValueError("Use each arrow once with a nonzero coefficient.")
        if not nx.is_directed_acyclic_graph(dag):
            raise ValueError("The arrows form a cycle. Remove or reverse an arrow.")
        return self


class CausalPair(GraphModel):
    left: str
    right: str
    actual: Literal["forward", "backward", "absent"]
    estimated: Literal["forward", "backward", "absent", "reversible", "unresolved"]
    retained: int


class InterventionSummary(GraphModel):
    variable: str
    observed: float
    intervened: float
    model_shift: float


class CausalReport(GraphModel):
    graph: Graph
    graph_sha256: str
    request: CausalRequest
    separated: bool
    equivalent_dags: int
    pairs: list[CausalPair]
    checks: list[SeparationTest]
    summaries: list[InterventionSummary]
    observations: list[list[float]]
    interventions: list[list[float]]
    python_version: str
    numpy_version: str
    networkx_version: str


def simulate(spec: CausalRequest, noise: Matrix, intervene: bool) -> Matrix:
    dag = spec.dag()
    names = spec.names()
    x = noise.copy()
    for child in nx.lexicographical_topological_sort(dag):
        j = names.index(child)
        if intervene and child == spec.intervene:
            x[:, j] = spec.value
            continue
        for parent in sorted(dag.predecessors(child)):
            x[:, j] += dag[parent][child]["weight"] * x[:, names.index(parent)]
    return x


def model_graph(spec: CausalRequest) -> Graph:
    dag = spec.dag()
    positions = {}
    for depth, layer in enumerate(nx.topological_generations(dag)):
        for index, u in enumerate(sorted(layer)):
            positions[u] = Position(x=depth, y=(len(layer) - 1) / 2 - index)
    return Graph(
        name="Synthetic causal diagram",
        settings=GraphSettings(directed=True, weighted=True, weight_unit="coefficient"),
        attributes={"model": "linear-scm-1", "settings": spec.model_dump_json()},
        nodes=[
            Node(
                id=u,
                attributes={
                    "role": "Intervention" if u == spec.intervene else "Variable"
                },
            )
            for u in spec.names()
        ],
        edges=[
            Edge(
                id=f"{a.source}.{a.target}",
                source=a.source,
                target=a.target,
                weight=a.coefficient,
            )
            for a in spec.arrows
        ],
        positions=positions,
    ).canonical_copy()


def analyze(spec: CausalRequest) -> CausalReport:
    names = spec.names()
    rng = np.random.Generator(np.random.PCG64(spec.seed))
    noise = rng.standard_normal((spec.samples, spec.count))
    observed = simulate(spec, noise, False)
    intervention = simulate(spec, noise, True)
    means = simulate(spec, np.zeros((1, spec.count)), True)[0]
    edges, sep, checks = skeleton(observed, names, spec.alpha)
    count, compelled = equivalence(edges, sep)
    resample = np.random.Generator(np.random.PCG64([spec.seed, 1]))
    retained: Counter[Pair] = Counter()
    for _ in range(40):
        indices = resample.integers(len(observed), size=len(observed))
        sample_edges, _, _ = skeleton(observed[indices], names, spec.alpha)
        retained.update(sample_edges)
    dag = spec.dag()
    graph = model_graph(spec)
    pairs = []
    for u, v in combinations(names, 2):
        pairs.append(
            CausalPair(
                left=u,
                right=v,
                actual="forward"
                if dag.has_edge(u, v)
                else "backward"
                if dag.has_edge(v, u)
                else "absent",
                estimated="absent"
                if (u, v) not in edges
                else "unresolved"
                if not count
                else "forward"
                if (u, v) in compelled
                else "backward"
                if (v, u) in compelled
                else "reversible",
                retained=retained[u, v],
            )
        )
    return CausalReport(
        graph=graph,
        graph_sha256=graph_digest(graph),
        request=spec,
        separated=nx.is_d_separator(
            dag, set[str]([spec.left]), set[str]([spec.right]), set[str](spec.given)
        ),
        equivalent_dags=count,
        pairs=pairs,
        checks=checks,
        summaries=[
            InterventionSummary(
                variable=u,
                observed=float(observed[:, i].mean()),
                intervened=float(intervention[:, i].mean()),
                model_shift=float(means[i]),
            )
            for i, u in enumerate(names)
        ],
        observations=observed.tolist(),
        interventions=intervention.tolist(),
        python_version=python_version(),
        numpy_version=np.__version__,
        networkx_version=nx.__version__,
    )
