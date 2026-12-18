"""Small CPU exercises. See docs/LINKS-AND-GRAPHS.md."""

from collections.abc import Callable
from copy import deepcopy
from importlib import import_module
from platform import python_version
from typing import Any, Literal

import networkx as nx

from backend.ml.task_types import LinkReport, PooledReport, TaskReport, TaskRequest
from backend.ml.tensors import packages
from backend.ml.training_types import Epoch, Weight


def optimize(
    request: TaskRequest,
    progress: Callable[[Epoch], None],
    digest: str,
    model: Any,
    loss: Callable[[Literal["train", "validation"]], Any],
    evaluate: Callable[[], LinkReport | PooledReport],
) -> TaskReport:
    torch = import_module("torch")
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
    history: list[Epoch] = []
    best: Epoch | None = None
    state = None
    for step in range(1, request.epochs + 1):
        optimizer.zero_grad()
        loss("train").backward()
        optimizer.step()
        with torch.no_grad():
            training, validation = loss("train"), loss("validation")
            row = Epoch(epoch=step, train=training.item(), validation=validation.item())
        if best is None or row.validation < best.validation:
            best = row
            state = deepcopy(model.state_dict())
        history.append(row)
        progress(row)
    if best is None or state is None:
        raise ValueError("No checkpoint was selected.")
    model.load_state_dict(state)
    model.eval()
    with torch.no_grad():
        result = evaluate()
    return TaskReport(
        request=request,
        input_sha256=digest,
        history=history,
        best_epoch=best.epoch,
        checkpoint={
            name: Weight(shape=list(param.shape), values=param.flatten().tolist())
            for name, param in state.items()
        },
        result=result,
        packages=packages(),
        python_version=python_version(),
        networkx_version=nx.__version__,
    )
