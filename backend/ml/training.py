"""Small full-batch graph classifiers. See docs/NODE-CLASSIFICATION.md."""

from collections.abc import Callable
from copy import deepcopy
from importlib import import_module
from typing import Any, Literal

from backend.ml.baselines import baselines, evaluate
from backend.ml.datasets import PreparedData, prepare
from backend.ml.tensors import MLUnavailable, packages, training_tensors
from backend.ml.training_types import Epoch, TrainingReport, TrainingRequest, Weight
from backend.project_models import graph_digest


def messages(
    data: PreparedData, part: Literal["validation", "test"]
) -> list[tuple[int, int]]:
    """Global indices, with no inductive messages back into training."""
    return [
        (u, v)
        for i, j in data.pairs
        for u, v in ((i, j), (j, i))
        if data.request.protocol == "transductive"
        or (data.split[u] == "train" and data.split[v] in ("train", part))
    ]


def train(
    request: TrainingRequest, progress: Callable[[Epoch], None]
) -> TrainingReport:
    data = prepare(request.source)
    graph = training_tensors(data)
    torch = import_module("torch")
    nn = import_module("torch_geometric.nn")
    device = request.device
    if device == "cuda" and not torch.cuda.is_available():
        raise MLUnavailable(
            "CUDA is unavailable. Select CPU for the pinned environment."
        )
    torch.set_num_threads(1)
    torch.manual_seed(request.seed)
    graph = graph.to(device)
    train_ids = data.indices("train")
    classes = sorted({data.data.rows[i].target for i in train_ids})
    conv = nn.GCNConv if request.model == "gcn" else nn.SAGEConv
    model = torch.nn.ModuleList(
        [
            conv(len(data.data.measurements), request.hidden),
            conv(request.hidden, len(classes)),
        ]
    ).to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=request.learning_rate)
    loss = torch.nn.functional.cross_entropy

    def forward(x: Any, edges: Any) -> Any:
        return model[1](model[0](x, edges).relu(), edges)

    def inputs(part: Literal["validation", "test"]) -> tuple[Any, Any]:
        # Rows keep their global IDs. Excluded measurements are zeroed even
        # though the corresponding nodes are disconnected from active rows.
        x = torch.tensor(
            [
                row
                if data.request.protocol == "transductive"
                or data.split[i] in ("train", part)
                else [0.0] * len(row)
                for i, row in enumerate(data.standardized)
            ],
            dtype=torch.float32,
            device=device,
        )
        edges = (
            torch.tensor(messages(data, part), dtype=torch.long, device=device)
            .reshape(-1, 2)
            .t()
            .contiguous()
        )
        return x, edges

    validation = data.indices("validation")
    vx, ve = inputs("validation")
    vy = torch.tensor(
        [classes.index(data.data.rows[i].target) for i in validation],
        dtype=torch.long,
        device=device,
    )
    mask = graph.train_mask
    history = []
    best: Epoch | None = None
    state = None
    for epoch in range(1, request.epochs + 1):
        model.train()
        optimizer.zero_grad()
        loss(forward(graph.x, graph.edge_index)[mask], graph.y[mask]).backward()
        optimizer.step()
        model.eval()
        with torch.no_grad():
            row = Epoch(
                epoch=epoch,
                train=loss(
                    forward(graph.x, graph.edge_index)[mask], graph.y[mask]
                ).item(),
                validation=loss(forward(vx, ve)[validation], vy).item(),
            )
        if best is None or row.validation < best.validation:
            best = row
            state = deepcopy(model.state_dict())
        history.append(row)
        progress(row)

    if best is None or state is None:
        raise ValueError("A trained checkpoint is required.")
    model.load_state_dict(state)
    reference = baselines(request.source)
    result = reference.graph
    result.attributes.update(
        {
            "classifier": "gnn-1",
            "training": request.model_dump_json(),
            "best_epoch": float(best.epoch),
        }
    )
    with torch.no_grad():
        tx, te = inputs("test")
        scores = {}
        for part, ids, x, edges in [
            ("validation", validation, vx, ve),
            ("test", data.indices("test"), tx, te),
        ]:
            probabilities = forward(x, edges)[ids].softmax(dim=1)
            confidence, predicted = probabilities.max(dim=1)
            guesses = [classes[j] for j in predicted.tolist()]
            scores[part] = evaluate(
                [data.data.rows[i].target for i in ids], guesses, classes
            )
            for i, guess, value in zip(ids, guesses, confidence.tolist(), strict=True):
                result.nodes[i].attributes.update(
                    {"prediction": guess, "confidence": value}
                )
    return TrainingReport(
        request=request,
        graph=result,
        input_sha256=reference.graph_sha256,
        graph_sha256=graph_digest(result),
        classes=classes,
        measurements=reference.measurements,
        mean=reference.mean,
        scale=reference.scale,
        baselines=reference.baselines,
        history=history,
        best_epoch=best.epoch,
        checkpoint={
            name: Weight(shape=list(param.shape), values=param.flatten().tolist())
            for name, param in state.items()
        },
        validation=scores["validation"],
        test=scores["test"],
        packages=packages(),
        python_version=reference.python_version,
        numpy_version=reference.numpy_version,
    )
