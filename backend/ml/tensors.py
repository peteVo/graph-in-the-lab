"""Optional CPU graph tensors. Import large dependencies only on demand."""

from importlib import import_module
from importlib.metadata import PackageNotFoundError, version
from typing import Any

from backend.graph import GraphModel
from backend.ml.datasets import PreparedData


class MLPackages(GraphModel):
    torch: str | None
    pyg: str | None


def packages() -> MLPackages:
    def installed(name: str) -> str | None:
        try:
            return version(name)
        except PackageNotFoundError:
            return None

    return MLPackages(torch=installed("torch"), pyg=installed("torch-geometric"))


class MLUnavailable(RuntimeError):
    pass


def training_tensors(data: PreparedData) -> Any:
    try:
        torch = import_module("torch")
        pyg = import_module("torch_geometric.data")
    except (ImportError, OSError, RuntimeError, AttributeError) as error:
        raise MLUnavailable(
            "Install the optional ML dependencies to use PyG."
        ) from error
    nodes, pairs = data.training_graph()
    local = {node: i for i, node in enumerate(nodes)}
    edges = [(local[u], local[v]) for i, j in pairs for u, v in ((i, j), (j, i))]
    labels = {i: data.data.rows[i].target for i in data.indices("train")}
    classes = sorted(set(labels.values()))
    return pyg.Data(
        x=torch.tensor(
            [data.standardized[i] for i in nodes], dtype=torch.float32, device="cpu"
        ),
        edge_index=torch.tensor(edges, dtype=torch.long, device="cpu")
        .reshape(-1, 2)
        .t()
        .contiguous(),
        y=torch.tensor(
            [classes.index(labels[i]) if i in labels else -1 for i in nodes],
            dtype=torch.long,
            device="cpu",
        ),
        train_mask=torch.tensor(
            [i in labels for i in nodes], dtype=torch.bool, device="cpu"
        ),
        global_index=torch.tensor(nodes, dtype=torch.long, device="cpu"),
    )
