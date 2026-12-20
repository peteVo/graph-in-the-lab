# Graph schema and API

A graph has a name, settings, nodes, edges, optional positions and scalar attributes. Its wire schema version is `1`. The Pydantic definitions in `backend/graph.py` are the source for `packages/contracts/openapi.json` and the generated TypeScript types. Run `npm run contracts` after changing the API or data models. CI checks the committed artifacts with `npm run contracts:check`. The local API also serves its OpenAPI document at `/openapi.json`.

## Graph semantics

- Each graph has a server-generated UUID. Node and edge IDs are stable across revisions when the caller preserves them. IDs are unique within each collection, 1–80 characters long, start with an ASCII letter or digit, and may also contain periods, underscores, colons, and hyphens.
- Edges must link existing nodes. Directed edges preserve source and target order. Undirected edges use ascending endpoint IDs. A simple graph rejects parallel edges, including reversed duplicates in an undirected graph. A multigraph accepts parallel edges with distinct IDs. Self-loops are controlled separately.
- Weighted graphs require a finite numeric weight on every edge. Negative and zero weights are valid at the schema level. Algorithms specify their own weight domains. An unweighted edge omits its weight or uses `null`. The optional graph-wide weight unit is recorded as provided.
- Graphs, nodes and edges can each hold up to 64 named attributes. The values are strings, finite binary64 numbers, booleans or `null`. Use strings for exact identifiers or integers outside the safe JavaScript integer range. Positions are separate from topology, keyed by node ID with finite `x` and `y` coordinates in canvas units.
- Empty and disconnected graphs are supported. Schema validation limits one graph to 50,000 nodes and 200,000 edges. These are input limits. See [measured rendering performance](PERFORMANCE.md) and individual method limits before loading large graphs.
- Revision responses sort nodes and edges by ID, and order position and attribute keys lexicographically. Missing optional input fields are filled with defaults in responses.

## Revision API

| Method and path | Behavior |
| --- | --- |
| `POST /api/graphs` | Accept a graph body. Return revision 1, HTTP 201 and a `Location` header. |
| `GET /api/graphs` | List current graph summaries in graph-ID order. |
| `GET /api/graphs/{id}` | Read the current graph revision. |
| `PUT /api/graphs/{id}` | Accept an `expected_revision` integer and a complete `graph` body. Append a revision. |
| `DELETE /api/graphs/{id}?expected_revision=N` | Remove the graph from the current list and return HTTP 204. |
| `GET /api/graphs/{id}/revisions` | List revision summaries from oldest to newest. |
| `GET /api/graphs/{id}/revisions/{revision}` | Read an immutable snapshot. |

## Try the revision API

The running app stores saved graphs in [SQLite](PROJECT-STORAGE.md). The following example creates a two-node project and renames it. Use a disposable library for experiments. Start the development API and run the code with Python 3.14. For a running portable app, change port 8000 to 17341. The client uses only the standard library.

```python
import json
from urllib.request import Request, urlopen

base = "http://127.0.0.1:8000"


def call(method, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = Request(
        base + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    with urlopen(request, timeout=10) as response:
        return json.load(response)


assert call("GET", "/api/health") == {"status": "ok"}
first = call(
    "POST",
    "/api/graphs",
    {
        "name": "Footpath",
        "nodes": [{"id": "a"}, {"id": "b"}],
        "edges": [{"id": "walk", "source": "a", "target": "b"}],
    },
)
path = "/api/graphs/" + first["id"]
second = call(
    "PUT",
    path,
    {
        "expected_revision": first["revision"],
        "graph": {**first["graph"], "name": "Morning walk"},
    },
)
assert second["revision"] == 2
assert call("GET", path + "/revisions/1") == first
print(second["id"], second["graph"]["name"])
```

A stale write returns HTTP 409. Fetch the latest revision and reconcile edits before saving again. A missing graph or revision returns 404. Invalid input returns 422 with field locations and messages. The delete endpoint hides a project from current listings and retains its saved revisions. Anyone with local access can still read its history by ID. Consult [data controls](SECURITY.md) before sharing a library.

Use the API origin for `/openapi.json`. In development the Vite proxy forwards only `/api` paths. Client code in the browser must use the workbench origin. A local script can contact the API directly. Keep the listener on loopback.
