"""Reconstruct links from training adjacency and original node features."""

from collections.abc import Callable
from importlib import import_module
from typing import Any, Literal

from backend.graph import Edge, Graph, Node
from backend.ml.datasets import Split, load_dataset
from backend.ml.graph_tasks import Pair, Ranking, edge_splits, neighbor_scores, ranking
from backend.ml.task_training import optimize
from backend.ml.task_types import (
    Candidate,
    LinkReport,
    LinkScores,
    TaskReport,
    TaskRequest,
)
from backend.ml.training_types import Epoch


def fit_links(request: TaskRequest, progress: Callable[[Epoch], None]) -> TaskReport:
    if request.dataset is None:
        raise ValueError("Choose a synthetic graph.")
    data = load_dataset(request.dataset)
    if not data.pairs:
        raise ValueError("Expected fixed edges.")
    sets = edge_splits(len(data.rows), data.pairs, request.split_seed)
    training = sets["train"].positive
    torch = import_module("torch")
    nn = import_module("torch_geometric.nn")
    torch.set_num_threads(1)
    torch.manual_seed(request.seed)
    model = torch.nn.ModuleList([nn.GCNConv(3, 16), nn.GCNConv(16, 8)])
    x = torch.tensor([row.features for row in data.rows], dtype=torch.float32)
    edges = (
        torch.tensor(
            [(u, v) for i, j in training for u, v in ((i, j), (j, i))], dtype=torch.long
        )
        .t()
        .contiguous()
    )

    def encode() -> Any:
        return model[1](model[0](x, edges).relu(), edges)

    def decode(z: Any, part: Split) -> Any:
        group = sets[part]
        i, j = torch.tensor(group.positive + group.negative, dtype=torch.long).t()
        return (z[i] * z[j]).sum(dim=1)

    def loss(part: Literal["train", "validation"]) -> Any:
        size = len(sets[part].positive)
        targets = torch.cat([torch.ones(size), torch.zeros(size)])
        return torch.nn.functional.binary_cross_entropy_with_logits(
            decode(encode(), part), targets
        )

    def ids(pair: Pair) -> tuple[str, str]:
        i, j = pair
        return data.rows[i].id, data.rows[j].id

    def score(z: Any, part: Literal["validation", "test"]) -> LinkScores:
        group = sets[part]
        pairs = group.positive + group.negative
        cutoff = len(group.positive)
        neighbors = neighbor_scores(len(data.rows), training, pairs)
        outputs = decode(z, part).sigmoid().tolist()

        def metrics(values: list[float]) -> Ranking:
            return ranking(values[:cutoff], values[cutoff:])

        return LinkScores(
            autoencoder=metrics(outputs),
            common=metrics([float(n) for n, _ in neighbors]),
            jaccard=metrics([v for _, v in neighbors]),
            candidates=[
                Candidate(
                    source=ids(pair)[0],
                    target=ids(pair)[1],
                    present=index < cutoff,
                    score=outputs[index],
                    common=neighbors[index][0],
                    jaccard=neighbors[index][1],
                )
                for index, pair in enumerate(pairs)
            ],
        )

    def evaluate() -> LinkReport:
        z = encode()
        nodes = []
        for i, row in enumerate(data.rows):
            node = Node(id=row.id, label=row.id)
            node.attributes.update(zip(data.measurements, row.features, strict=True))
            node.attributes.update(
                {f"latent_{k}": value for k, value in enumerate(z[i].tolist(), 1)}
            )
            nodes.append(node)
        graph = Graph(
            name=data.title + " training edges",
            nodes=nodes,
            edges=[
                Edge(id=f"e{i}.{j}", source=data.rows[i].id, target=data.rows[j].id)
                for i, j in training
            ],
            attributes={
                "model": "gcn-autoencoder-1",
                "settings": request.model_dump_json(),
                "source_hash": data.source_hash,
            },
        )
        return LinkReport(
            graph=graph.canonical_copy(),
            training_negatives=[ids(pair) for pair in sets["train"].negative],
            validation=score(z, "validation"),
            test=score(z, "test"),
        )

    return optimize(request, progress, data.source_hash, model, loss, evaluate)
