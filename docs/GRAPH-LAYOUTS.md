# Graph layout previews

`backend.layouts.preview_layout(LayoutPreviewRequest)` is a pure, read-only
positioning operation. It returns `LayoutPreviewResponse` with the selected
method, seed and a position for each input node ID. The response has no graph or
edge fields, so a client applies the returned coordinates to the current graph
only after checking its own revision. Coordinates are finite floats; the input
graph, topology, attributes and any existing positions are left unchanged.

The workbench **Explore** panel applies layouts through `POST /api/layouts/preview`. Applying coordinates updates the draft and can be undone. The API accepts a graph and a method.

```json
{
  "graph": { "name": "Example", "nodes": [{ "id": "node-id" }], "edges": [] },
  "method": "force_directed",
  "seed": 0
}
```

The response is shaped as follows:

```json
{
  "method": "force_directed",
  "seed": 0,
  "positions": { "node-id": { "x": 0.0, "y": 0.0 } }
}
```

## Methods and conventions

All methods visit nodes in sorted stable-ID order. Circular and grid methods
depend only on those IDs. Force-directed layout uses the seed to initialize a
fixed-iteration Fruchterman–Reingold simulation. Community layout uses
NetworkX 3.6.1 greedy modularity maximization on a deterministic projection.
The algorithm is a visual aid and its communities are not ground-truth labels.

| Method | Positioning rule | Directed edges | Numeric weights | Parallel edges |
| --- | --- | --- | --- | --- |
| `circular` | Sorted IDs around a unit circle | Ignored for position | Ignored | Ignored |
| `grid` | Sorted IDs in a compact row-major grid | Ignored for position | Ignored | Ignored |
| `force_directed` | 40 deterministic force iterations | Direction ignored; each arc is a symmetric spring | Ignored, including negative values | Each edge adds one spring |
| `hierarchical` | Directed graphs use SCC condensation and longest-path layers. Undirected graphs use breadth-first forest layers. | Sources appear above downstream targets on the canvas | Ignored | Repeated arcs leave layers unchanged |
| `community` | Greedy modularity groups placed around a circle, with members on small inner circles | Each arc contributes to an undirected projection | Ignored, including negative values | Multiplicity contributes to projected edge strength |

Self-loops do not move nodes in force-directed layout, change hierarchy, or
affect community detection. Circular and grid layouts ignore all edges. For
undirected graphs, hierarchy starts a BFS tree at the lowest-ID unvisited node
in each connected component. For directed graphs, every strongly connected
component becomes one hierarchy unit; edges between those units form a DAG.
Within a nontrivial strongly connected component, nodes are arranged on a small
circle. Multiple source components and isolated nodes start at the top layer.
In all layouts the returned graph keeps its original directedness and edge
orientation because the operation returns positions only.

Disconnected components are positioned together in the same coordinate frame.
Force-directed layout repels every node pair, including pairs in separate
components, while only edges attract. Community isolates remain singleton
groups. Empty graphs return `{}`; a one-node graph returns `(0, 0)`.

## Bounds and reproducibility

The graph schema permits up to 50,000 nodes and 200,000 edges, but a layout
request has tighter resource limits to keep request cost predictable:

| Method | Maximum nodes | Maximum edges | Bounded work |
| --- | ---: | ---: | --- |
| `circular`, `grid`, `hierarchical` | 10,000 | 50,000 | Linear or near-linear in nodes and edges |
| `force_directed` | 300 | 10,000 | 40 iterations; pairwise repulsion is O(n²) per iteration |
| `community` | 1,000 | 10,000 | Greedy modularity runs only within the stated input cap |

Exceeding a method limit raises `LayoutLimitError` with `method`, `resource`,
`actual`, `maximum`, and a clear message. The API can map it to a typed client
error without catching general implementation failures. `seed` is an integer
from 0 through 4,294,967,295. It affects force-directed initialization; the
other methods are deterministic without it. Community tie behavior is tied to
the pinned NetworkX version and sorted node insertion order. Reproducibility is
within the pinned runtime and implementation, not a promise that layouts stay
pixel-identical across algorithm or dependency changes.

The API runs the layout in a separate process. Include a fresh UUID as the
`job` query parameter to enable `DELETE /api/layouts/preview/{job}`.
**Cancel layout** discards the result even if the operation finishes while
the cancellation request is in flight. A second request while the worker is
busy or a cancelled preview returns HTTP 409. A timeout returns HTTP 504.
Force-directed work remains quadratic per iteration. See the [request budgets
and measured performance](PERFORMANCE.md).

## Filters and styling

The view combines node search, an optional minimum edge weight, and an optional component or ego scope. Search matches IDs, labels and attribute values. A directed component uses weak connectivity. A directed ego scope can follow outgoing arcs, incoming arcs, or both. The filtered view keeps eligible edges between visible nodes and retains their stored positions. Filters leave the saved graph intact.

Node coloring distinguishes typed attribute categories. Missing values and categories beyond the displayed palette have separate legend entries. Node size can follow a numeric attribute or total degree from the full graph. Each self-loop contributes two to total degree. Canvas controls can show or hide labels and edge weights. The data table shows the underlying values and supports sorting and paging.

## References

- Fruchterman and Reingold, “Graph Drawing by Force-directed Placement,”
  *Software: Practice and Experience* 21(11), 1129–1164 (1991),
  [doi:10.1002/spe.4380211102](https://doi.org/10.1002/spe.4380211102). The
  [NetworkX 3.6.1 spring-layout documentation](https://networkx.org/documentation/networkx-3.6.1/reference/generated/networkx.drawing.layout.spring_layout.html)
  describes the spring and repulsion model.
- Clauset, Newman and Moore, “Finding community structure in very large
  networks,” *Physical Review E* 70, 066111 (2004),
  [doi:10.1103/PhysRevE.70.066111](https://doi.org/10.1103/PhysRevE.70.066111).
  NetworkX exposes the greedy modularity method in its
  [community algorithm reference](https://networkx.org/documentation/networkx-3.6.1/reference/algorithms/community.html).
- NetworkX documents
  [strongly connected components](https://networkx.org/documentation/networkx-3.6.1/reference/algorithms/generated/networkx.algorithms.components.strongly_connected_components.html)
  as the directed-graph primitive used by the hierarchical layout.
