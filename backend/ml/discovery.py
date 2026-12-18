"""Small Gaussian PC-stable skeletons and exact equivalence classes."""

from itertools import combinations, product
from math import atanh, erfc, sqrt

import networkx as nx
import numpy as np
from numpy.typing import NDArray

from backend.graph import GraphModel

type Matrix = NDArray[np.float64]
type Pair = tuple[str, str]
type Triple = tuple[str, str, str]


class SeparationTest(GraphModel):
    left: str
    right: str
    given: list[str]
    correlation: float
    p_value: float


def test_independence(corr: Matrix, indices: list[int], n: int) -> tuple[float, float]:
    k = np.linalg.inv(corr[np.ix_(indices, indices)])
    r = float(-k[0, 1] / sqrt(k[0, 0] * k[1, 1]))
    if abs(r) >= 1:
        return r, 0.0
    z = abs(atanh(r)) * sqrt(n - len(indices) - 1)
    return r, erfc(z / sqrt(2))


def skeleton(
    data: Matrix, names: list[str], alpha: float
) -> tuple[set[Pair], dict[Pair, tuple[str, ...]], list[SeparationTest]]:
    edges = set(combinations(sorted(names), 2))
    corr = np.asarray(np.corrcoef(data, rowvar=False), dtype=np.float64)
    separators: dict[Pair, tuple[str, ...]] = {}
    checks = []
    for level in range(len(names) - 1):
        neighbors: dict[str, set[str]] = {u: set() for u in names}
        for u, v in edges:
            neighbors[u].add(v)
            neighbors[v].add(u)
        for u, v in sorted(edges):
            candidates = {
                subset
                for left, right in ((u, v), (v, u))
                for subset in combinations(sorted(neighbors[left] - {right}), level)
            }
            for subset in sorted(candidates):
                indices = [names.index(a) for a in (u, v, *subset)]
                r, p = test_independence(corr, indices, len(data))
                checks.append(
                    SeparationTest(
                        left=u, right=v, given=list(subset), correlation=r, p_value=p
                    )
                )
                if p > alpha:
                    separators[u, v] = subset
                    break
        edges.difference_update(separators)
    return edges, separators, checks


def equivalence(
    edges: set[Pair], separators: dict[Pair, tuple[str, ...]]
) -> tuple[int, set[Pair]]:
    """Enumerate DAGs with exactly the inferred unshielded colliders."""
    triples: list[Triple] = []
    for (u, v), given in separators.items():
        for mid in sorted({a for pair in edges for a in pair}):
            if (min(u, mid), max(u, mid)) in edges and (
                min(v, mid),
                max(v, mid),
            ) in edges:
                triples.append((u, mid, v))
    count = 0
    compelled: set[Pair] = set()
    for oriented in product(*[(pair, pair[::-1]) for pair in sorted(edges)]):
        arrows = set(oriented)
        if any(
            ((u, m) in arrows and (v, m) in arrows) != (m not in separators[u, v])
            for u, m, v in triples
        ):
            continue
        dag: nx.DiGraph[str] = nx.DiGraph()
        dag.add_edges_from(oriented)
        if nx.is_directed_acyclic_graph(dag):
            compelled = arrows if count == 0 else compelled & arrows
            count += 1
    return count, compelled
