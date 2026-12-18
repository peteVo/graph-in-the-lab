"""Verify CPU message passing independently of the default installation."""

from typing import get_args

import torch
from torch_geometric.nn import GCNConv

from backend.ml.datasets import DatasetName, DatasetRequest, Protocol, prepare
from backend.ml.tensors import packages, training_tensors


def run() -> None:
    print(packages())
    torch.set_num_threads(1)
    for name in get_args(DatasetName):
        for protocol in get_args(Protocol):
            request = DatasetRequest(dataset=name, protocol=protocol, seed=7)
            data = prepare(request)
            graph = training_tensors(data)
            graph.validate(raise_on_error=True)
            indices = graph.global_index.tolist()
            train = data.indices("train")
            assert graph.x.device.type == "cpu"
            assert graph.global_index[graph.train_mask].tolist() == train
            assert (graph.y[~graph.train_mask] == -1).all()
            assert (graph.y[graph.train_mask] >= 0).all()
            if protocol == "inductive":
                assert indices == train
            else:
                assert indices == list(range(len(data.split)))
            edges = {(indices[i], indices[j]) for i, j in graph.edge_index.t().tolist()}
            assert edges == {
                (u, v)
                for i, j in data.pairs
                if i in indices and j in indices
                for u, v in ((i, j), (j, i))
            }
            torch.manual_seed(7)
            classes = len({data.data.rows[i].target for i in train})
            layer = GCNConv(graph.num_node_features, classes)
            logits = layer(graph.x, graph.edge_index)
            assert (
                logits.shape == (len(indices), classes) and torch.isfinite(logits).all()
            )
            loss = torch.nn.functional.cross_entropy(
                logits[graph.train_mask], graph.y[graph.train_mask]
            )
            loss.backward()
            assert torch.isfinite(loss)
            assert all(
                p.grad is not None and torch.isfinite(p.grad).all()
                for p in layer.parameters()
            )
            print(name, protocol, len(indices), "nodes", len(edges), "CPU messages")


if __name__ == "__main__":
    run()
