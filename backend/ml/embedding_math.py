"""Small dense teaching methods. See docs/EMBEDDINGS.md for conventions."""

from random import Random

import numpy as np
from numpy.typing import NDArray

Matrix = NDArray[np.float64]
Labels = NDArray[np.intp]


def orient(x: Matrix) -> Matrix:
    pivots = x[np.argmax(np.abs(x), axis=0), np.arange(x.shape[1])]
    return x * np.where(pivots < 0, -1.0, 1.0)


def spectral(adjacency: Matrix, d: int) -> Matrix:
    degree = adjacency.sum(axis=1)
    inv = np.zeros_like(degree)
    inv[degree > 0] = 1 / np.sqrt(degree[degree > 0])
    _, vectors = np.linalg.eigh(inv[:, None] * adjacency * inv[None, :])
    embedding = vectors[:, -d:][:, ::-1].copy()
    embedding[degree == 0] = 0
    lengths = np.linalg.norm(embedding, axis=1, keepdims=True)
    embedding /= np.where(lengths > 1e-12, lengths, 1.0)
    return orient(embedding)


def contexts(adjacency: Matrix, p: float, q: float, seed: int) -> Matrix:
    rng = Random(seed)
    neighbors = [np.flatnonzero(row).tolist() for row in adjacency]
    counts = np.zeros_like(adjacency)
    for start in range(len(adjacency)):
        for _ in range(8):
            path = [start]
            for _ in range(15):
                candidates = neighbors[path[-1]]
                if not candidates:
                    break
                if len(path) == 1:
                    path.append(rng.choice(candidates))
                    continue
                prev = path[-2]
                weights = [
                    1 / p if i == prev else 1.0 if adjacency[prev, i] else 1 / q
                    for i in candidates
                ]
                path.append(rng.choices(candidates, weights=weights)[0])
            for i, center in enumerate(path):
                for other in path[i + 1 : i + 3]:
                    counts[center, other] += 1
                    counts[other, center] += 1
    return counts


def walk_embedding(counts: Matrix, d: int) -> Matrix:
    marginal = counts.sum(axis=1)
    expected = np.outer(marginal, marginal)
    present = counts > 0
    scores = np.zeros_like(counts)
    scores[present] = np.maximum(
        0, np.log(counts[present] * counts.sum() / expected[present])
    )
    u, s, _ = np.linalg.svd(scores, full_matrices=False)
    embedding = u[:, :d] * np.sqrt(s[:d])
    embedding[marginal == 0] = 0
    return orient(embedding)


def project(x: Matrix) -> tuple[Matrix, float | None]:
    centered = x - x.mean(axis=0)
    _, s, v = np.linalg.svd(centered, full_matrices=False)
    total = float(s @ s)
    fraction = float(s[:2] @ s[:2]) / total if total else None
    return orient(centered @ v[:2].T), fraction


def cluster(x: Matrix, k: int, seed: int) -> tuple[Labels, float]:
    rng = Random(seed)
    best: Labels | None = None
    inertia = float("inf")
    for _ in range(8):
        selected = [rng.randrange(len(x))]
        while len(selected) < k:
            distances = ((x[:, None] - x[selected]) ** 2).sum(axis=2).min(axis=1)
            if distances.sum() < 1e-22:
                raise ValueError("Too few distinct points. Choose fewer clusters.")
            selected.append(rng.choices(range(len(x)), weights=distances.tolist())[0])
        centers = x[selected]
        last: Labels | None = None
        for _ in range(100):
            distances = ((x[:, None] - centers) ** 2).sum(axis=2)
            labels = np.argmin(distances, axis=1)
            if len(set(labels)) != k:
                break
            if last is not None and np.array_equal(last, labels):
                cost = float(distances.min(axis=1).sum())
                if cost < inertia:
                    inertia = cost
                    best = labels
                break
            last = labels
            centers = np.stack([x[labels == i].mean(axis=0) for i in range(k)])
    if best is None:
        raise ValueError("K-means did not converge. Change seed or cluster count.")
    order = list(dict.fromkeys(best.tolist()))
    return np.array([order.index(int(i)) + 1 for i in best], dtype=np.intp), inertia
