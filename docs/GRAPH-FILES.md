# Graph file import and export

Open **Graph files** in the workbench to import a local file or paste graph data. Choose the format and the file encoding, then select **Preview import**. Check any diagnostics and inspect the preview on the canvas or data table. **Use imported graph** opens the result as an unsaved draft. To export the current graph, choose **Export**, select a format, and use **Prepare export**. Review any compatibility warning before downloading.

| Format | Supported data |
| --- | --- |
| Graph JSON | The versioned [graph document](GRAPH-SCHEMA.md) preserves the graph settings, node and edge IDs, attributes, and positions. |
| GraphML and GEXF | Workbench exports preserve the graph document through application metadata. Imports from other applications support static graphs with one edge direction policy, scalar attributes, and compatible weights. Unsupported XML features receive diagnostics. |
| CSV | The edge file and optional companion node file preserve IDs, labels, scalar attributes, positions and weights using the default mapping. Set the graph name, direction, duplicate policy, self-loops and weight unit when reimporting as needed. Use a standalone node CSV to import isolated nodes. |
| Plain edge list | Each nonempty line contains a source ID, a target ID and an optional weight separated by whitespace. |
| Plain adjacency list | Each nonempty line starts with a node ID followed by adjacent node IDs. Use `target=weight` for weighted entries. A line containing only the node ID preserves an isolated node. In an undirected import, mirrored adjacency entries are reported and skipped. |

Use Graph JSON when the file needs to preserve the entire document. The plain list formats omit attributes, labels, positions and other metadata. The edge list also omits isolated nodes. CSV requires import settings to restore graph-level metadata. Export messages describe these limitations before download.

## CSV mapping

The default edge columns are `source`, `target`, `edge_id`, `weight` and `attributes`. The default node columns are `id`, `label`, `x`, `y` and `attributes`. Source, target and node ID are required on the corresponding nonempty rows. The other columns are optional. The `attributes` field supports scalar attributes in a JSON object. Map other columns by entering one `attribute=column` line per attribute. Mapped column values are read as text.

Choose comma, tab, semicolon or pipe as the separator. Use the same column names as the file headers. Choose whether duplicate endpoint pairs produce an error, keep the first edge, or become parallel edges. A weighted import requires a finite weight for each retained edge. Node positions require both coordinates.

## Limits and API

Each input file can be up to 16 MiB, with up to 20 MiB across CSV companions. The preview route bounds the encoded HTTP request body at 32 MiB. The XML importer rejects DTD and entity declarations. File parsing and downloads run locally.

`POST /api/graph-io/preview` takes import options, a `data` object with textual `content`, and an optional `nodes` object with the companion content. Set `base64` on either object to send the bytes of a file in the selected encoding. The response provides a validated graph on success, counts, a bounded row sample and diagnostics. `POST /api/graph-io/export` takes a graph, a format and export options, then returns the text and filename of each output file with any compatibility warnings.
