# Graph import and export core

The package operates on the validated backend.graph.Graph model. Its public
entry points are parse_graph, preview_graph, and export_graph. Import
errors are returned in ImportResult.diagnostics; each diagnostic has a
severity, stable code, message, and optional record or line number.

Uploads accept text or bytes. Byte uploads use the request's explicit
encoding (utf-8-sig by default). Each file is limited to 16 MiB and a
two-file CSV upload is limited to 20 MiB combined. Preview rows are capped at
100.

## Formats

- **JSON** reads and writes graph schema version 1. This is the lossless JSON
  representation.
- **GraphML** and **GEXF** preserve graph settings, attributes, IDs, labels and
  positions when exchanged with this package. The exports also provide ordinary
  GraphML/GEXF topology and weights. External XML imports support scalar node,
  edge and graph data, labels and positions where available. They return a
  warning that richer format features may be omitted. DTDs and entity
  declarations are rejected.
- **CSV** takes an edge table as data and an optional node table as node_data.
  Default edge headers are source, target, optional edge_id, weight, and a
  JSON-object attributes cell. Default node headers are id, optional label,
  label_present, JSON-object attributes, and x/y coordinates. Column names and
  per-attribute columns can be mapped through CsvColumnMapping. The node file
  preserves isolated nodes. Export returns edges.csv as the primary text and
  nodes.csv as its companion. CSV does not encode graph-level settings or
  attributes; its export includes a warning.
- **Edge list** uses one whitespace-separated source target pair per line,
  with an optional numeric weight as the third field. Lines starting with #
  are comments.
- **Adjacency list** uses one line per source node: source neighbor neighbor.
  A weighted neighbor uses neighbor=weight. A row containing only a source
  represents an isolated node. Comment lines start with #. Undirected input
  may list both directions; mirrored rows are collapsed with a warning.

Plain lists infer weightedness only when all edge rows carry a finite weight.
Direction, multigraph and self-loop behavior come from ImportRequest.
Duplicate edge pairs default to an error. skip drops repeated pairs with
warnings, and allow_parallel retains them only when multigraph=true.
