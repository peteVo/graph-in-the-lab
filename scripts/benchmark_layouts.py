"""Measure sparse layouts with uv run -m scripts.benchmark_layouts."""

import gc
import platform
import tracemalloc
from statistics import median
from time import perf_counter

from backend.graph import Edge, Graph, Node
from backend.layouts import LayoutPreviewRequest, preview_layout


def grid(rows: int, columns: int) -> Graph:
    nodes = [Node(id=f"n{i}") for i in range(rows * columns)]
    edges: list[Edge] = []
    for i, node in enumerate(nodes):
        for other in (i - 1 if i % columns else -1, i - columns):
            if other >= 0:
                edges.append(
                    Edge(id=f"e{len(edges)}", source=nodes[other].id, target=node.id)
                )
    return Graph(name=f"{rows} × {columns}", nodes=nodes, edges=edges)


def measure(request: LayoutPreviewRequest) -> None:
    start = perf_counter()
    expected = preview_layout(request)
    first_ms = 1000 * (perf_counter() - start)
    times = []
    for _ in range(5):
        gc.collect()
        start = perf_counter()
        result = preview_layout(request)
        times.append(1000 * (perf_counter() - start))
        assert result == expected
        del result
    gc.collect()
    tracemalloc.start()
    try:
        result = preview_layout(request)
        peak = tracemalloc.get_traced_memory()[1] / 2**20
    finally:
        tracemalloc.stop()
    assert result == expected
    graph = request.graph
    print(
        f"{request.method} {len(graph.nodes)} nodes {len(graph.edges)} edges "
        f"first {first_ms:.2f} ms median {median(times):.2f} ms peak {peak:.2f} MiB",
        flush=True,
    )
    if peak >= 128:
        raise RuntimeError("Layout allocation budget exceeded")


if __name__ == "__main__":
    print(platform.platform(), platform.python_version())
    for rows, columns in [(15, 16), (25, 40), (100, 100)]:
        graph = grid(rows, columns)
        measure(LayoutPreviewRequest(graph=graph, method="hierarchical", seed=42))
        if rows == 15:
            measure(LayoutPreviewRequest(graph=graph, method="force_directed", seed=42))
