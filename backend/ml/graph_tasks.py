"""Small fixed graph tasks and split-independent scores. See LINKS-AND-GRAPHS.md."""

from collections import Counter
from dataclasses import dataclass
from itertools import combinations
from random import Random
from typing import Literal

import networkx as nx

from backend.graph import GraphModel
from backend.ml.datasets import Split

type Pair = tuple[int, int]
type GraphClass = Literal["hub", "matching"]


@dataclass(frozen=True)
class Examples:
    positive: list[Pair]
    negative: list[Pair]


def edge_splits(n: int, pairs: list[Pair], seed: int) -> dict[Split, Examples]:
    rng = Random(seed)
    edges = list(pairs)
    missing = sorted(set(combinations(range(n), 2)) - set(edges))
    if len(missing) < len(edges) or len(edges) < 7:
        raise ValueError("Need seven edges and at least as many nonedges.")
    rng.shuffle(edges)
    rng.shuffle(missing)
    holdout = 15 * len(edges) // 100
    cuts: dict[Split, slice] = {
        "train": slice(0, len(edges) - 2 * holdout),
        "validation": slice(len(edges) - 2 * holdout, len(edges) - holdout),
        "test": slice(len(edges) - holdout, len(edges)),
    }
    return {name: Examples(edges[cut], missing[cut]) for name, cut in cuts.items()}


def neighbor_scores(
    n: int, training: list[Pair], candidates: list[Pair]
) -> list[tuple[int, float]]:
    neighbors: list[set[int]] = [set() for _ in range(n)]
    for i, j in training:
        neighbors[i].add(j)
        neighbors[j].add(i)
    scores = []
    for i, j in candidates:
        common = len(neighbors[i] & neighbors[j])
        scores.append((common, common / max(1, len(neighbors[i] | neighbors[j]))))
    return scores


class Ranking(GraphModel):
    auc: float
    average_precision: float


def ranking(positive: list[float], negative: list[float]) -> Ranking:
    if not positive or not negative:
        raise ValueError("Both classes are needed.")
    wins = sum((p > n) + 0.5 * (p == n) for p in positive for n in negative)
    pcounts = Counter(positive)
    ncounts = Counter(negative)
    tp = fp = 0
    area = 0.0
    for value in sorted(pcounts.keys() | ncounts.keys(), reverse=True):
        tp += pcounts[value]
        fp += ncounts[value]
        area += tp / (tp + fp) * pcounts[value] / len(positive)
    return Ranking(auc=wins / (len(positive) * len(negative)), average_precision=area)


@dataclass(frozen=True)
class GraphExample:
    id: str
    family: GraphClass
    split: Split
    pairs: list[Pair]


def _draw(rng: Random, family: GraphClass) -> nx.Graph[int]:
    graph: nx.Graph[int] = nx.cycle_graph(16)
    if family == "hub":
        u = rng.randrange(16)
        possible = [i for i in range(16) if i != u and i not in graph[u]]
        graph.add_edges_from((u, i) for i in rng.sample(possible, 8))
    else:
        for _ in range(1000):
            order = rng.sample(range(16), 16)
            extra = list(zip(order[::2], order[1::2], strict=True))
            if all(not graph.has_edge(i, j) for i, j in extra):
                graph.add_edges_from(extra)
                break
        else:
            raise ValueError("Matching draw limit exceeded.")
    return graph


def _signature(graph: nx.Graph[int]) -> tuple[tuple[int, ...], ...]:
    # Isomorphism preserves all shortest-path histograms. Compare exact
    # isomorphism only within buckets that could still contain a duplicate.
    return tuple(
        sorted(
            tuple(sorted(lengths.values()))
            for _, lengths in nx.all_pairs_shortest_path_length(graph)
        )
    )


def graph_examples(seed: int) -> list[GraphExample]:
    rng = Random(1729)
    split_rng = Random(seed)
    results = []
    for family in ("hub", "matching"):
        graphs: list[nx.Graph[int]] = []
        buckets: dict[tuple[tuple[int, ...], ...], list[nx.Graph[int]]] = {}
        for _ in range(500):
            graph = _draw(rng, family)
            candidates = buckets.setdefault(_signature(graph), [])
            if any(nx.is_isomorphic(graph, g) for g in candidates):
                continue
            candidates.append(graph)
            graphs.append(graph)
            if len(graphs) == 30:
                break
        if len(graphs) != 30:
            raise ValueError("Graph draw limit exceeded.")
        indices = list(range(30))
        split_rng.shuffle(indices)
        for index, identity in enumerate(indices):
            pairs = sorted((min(i, j), max(i, j)) for i, j in graphs[identity].edges)
            results.append(
                GraphExample(
                    id=f"g{identity + (0 if family == 'hub' else 30):02d}",
                    family=family,
                    split="train"
                    if index < 18
                    else "validation"
                    if index < 24
                    else "test",
                    pairs=pairs,
                )
            )
    return sorted(results, key=lambda graph: graph.id)
