"""Fit coordinates and compare partitions without consulting targets."""

from platform import python_version

import numpy as np
from pydantic import Field

from backend.graph import Graph, GraphModel, Position
from backend.ml.datasets import DatasetRequest, prepare
from backend.ml.embedding_math import (
    Matrix,
    cluster,
    contexts,
    project,
    spectral,
    walk_embedding,
)
from backend.project_models import graph_digest
from backend.structure import partition_scores


class EmbeddingRequest(GraphModel):
    source: DatasetRequest
    dimensions: int = Field(ge=2, le=8)
    clusters: int = Field(ge=2, le=8)
    p: float = Field(ge=0.25, le=4)
    q: float = Field(ge=0.25, le=4)


class Embedding(GraphModel):
    graph: Graph
    graph_sha256: str
    inertia: float
    retained: float | None
    groups: list[list[str]]


class EmbeddingReport(GraphModel):
    request: EmbeddingRequest
    input_sha256: str
    spectral: Embedding
    walk: Embedding
    adjusted_rand: float
    normalized_mutual_information: float
    isolates: int
    python_version: str
    numpy_version: str


def _result(
    graph: Graph, vectors: Matrix, request: EmbeddingRequest, method: str
) -> Embedding:
    labels, cost = cluster(vectors, request.clusters, request.source.seed)
    coordinates, retained = project(vectors)
    projected = graph.model_copy(deep=True)
    projected.attributes.update(
        {"embedding": method, "embedding_options": request.model_dump_json()}
    )
    groups: list[list[str]] = [[] for _ in range(request.clusters)]
    for i, node in enumerate(projected.nodes):
        node.attributes["cluster"] = float(labels[i])
        groups[labels[i] - 1].append(node.id)
        for j, value in enumerate(vectors[i], 1):
            node.attributes[f"component_{j}"] = float(value)
        projected.positions[node.id] = Position(
            x=float(coordinates[i, 0]), y=float(coordinates[i, 1])
        )
    return Embedding(
        graph=projected,
        graph_sha256=graph_digest(projected),
        inertia=cost,
        retained=retained,
        groups=groups,
    )


def embed(request: EmbeddingRequest) -> EmbeddingReport:
    data = prepare(request.source)
    graph = data.graph()
    indices, pairs = data.training_graph()
    graph.nodes = [graph.nodes[i] for i in indices]
    ids = {node.id for node in graph.nodes}
    graph.edges = [e for e in graph.edges if e.source in ids and e.target in ids]
    local = {i: offset for offset, i in enumerate(indices)}
    adj = np.zeros((len(indices), len(indices)), dtype=np.float64)
    for i, j in pairs:
        adj[local[i], local[j]] = adj[local[j], local[i]] = 1.0
    first = _result(graph, spectral(adj, request.dimensions), request, "spectral-1")
    counts = contexts(adj, request.p, request.q, request.source.seed)
    second = _result(
        graph, walk_embedding(counts, request.dimensions), request, "walk-ppmi-1"
    )
    ari, nmi = partition_scores(first.groups, second.groups)
    return EmbeddingReport(
        request=request,
        input_sha256=graph_digest(graph),
        spectral=first,
        walk=second,
        adjusted_rand=ari,
        normalized_mutual_information=nmi,
        isolates=int(np.sum(adj.sum(axis=1) == 0)),
        python_version=python_version(),
        numpy_version=np.__version__,
    )
