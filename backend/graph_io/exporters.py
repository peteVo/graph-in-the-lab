from __future__ import annotations

import csv
import io
import json
import xml.etree.ElementTree as ET
from typing import Any, cast

from pydantic import ValidationError

from backend.graph import Graph
from backend.graph_io.importers import _validation_message
from backend.graph_io.models import (
    Diagnostic,
    ExportDocument,
    ExportFormat,
    ExportOptions,
)

_GRAPHML_NS = "http://graphml.graphdrawing.org/xmlns"
_GEXF_NS = "http://www.gexf.net/1.3"
_GEXF_VIZ_NS = "http://www.gexf.net/1.3/viz"


def export_graph(
    graph: Graph,
    format: ExportFormat,
    options: ExportOptions | None = None,
) -> ExportDocument:
    """Serialize a validated graph to a deterministic UTF-8 text document."""
    selected = options or ExportOptions()
    try:
        graph = Graph.model_validate(graph.model_dump(mode="python"))
    except ValidationError as exc:
        raise ValueError(
            f"Cannot export an invalid graph: {_validation_message(exc)}"
        ) from exc

    warnings: list[Diagnostic] = []
    if format == "json":
        text = json.dumps(
            graph.model_dump(mode="json"),
            ensure_ascii=False,
            allow_nan=False,
            indent=2,
            sort_keys=True,
        )
        return ExportDocument(
            format=format,
            filename="graph.json",
            media_type="application/json",
            text=f"{text}\n",
        )
    if format == "graphml":
        return ExportDocument(
            format=format,
            filename="graph.graphml",
            media_type="application/graphml+xml",
            text=_graphml_text(graph),
        )
    if format == "gexf":
        return ExportDocument(
            format=format,
            filename="graph.gexf",
            media_type="application/gexf+xml",
            text=_gexf_text(graph),
        )
    if format == "csv":
        edge_text, node_text = _csv_text(graph, selected.delimiter)
        warnings.append(
            Diagnostic(
                severity="warning",
                code="csv.lossy_graph_metadata",
                message=(
                    "The edge and node CSV files preserve node and edge IDs, labels, "
                    "scalar attributes, positions and weights. "
                    "Graph name, graph attributes, direction, multigraph, self-loop "
                    "settings and weight units are not encoded; "
                    "set those import options when reloading."
                ),
            )
        )
        return ExportDocument(
            format=format,
            filename="edges.csv",
            media_type="text/csv; charset=utf-8",
            text=edge_text,
            companion_filename="nodes.csv",
            companion_media_type="text/csv; charset=utf-8",
            companion_text=node_text,
            warnings=warnings,
        )
    if format == "edge_list":
        text = _edge_list_text(graph)
        warnings.append(
            Diagnostic(
                severity="warning",
                code="edge_list.lossy_data",
                message=(
                    "The edge list preserves endpoints and optional weights only. "
                    "It omits edge IDs, attributes, labels, positions, isolated nodes, "
                    "graph metadata, direction and weight units. Reimport with graph "
                    "settings selected explicitly; parallel pairs require "
                    "multigraph=true and duplicate handling allow_parallel."
                ),
            )
        )
        return ExportDocument(
            format=format,
            filename="edges.txt",
            media_type="text/plain; charset=utf-8",
            text=text,
            warnings=warnings,
        )
    if format == "adjacency_list":
        text = _adjacency_list_text(graph)
        warnings.append(
            Diagnostic(
                severity="warning",
                code="adjacency_list.lossy_data",
                message=(
                    "The adjacency list preserves node IDs, endpoints and optional "
                    "weights only. It omits edge IDs, attributes, labels, positions, "
                    "graph metadata, direction and weight units. Reimport with graph "
                    "settings selected explicitly; parallel pairs require "
                    "multigraph=true and duplicate handling allow_parallel."
                ),
            )
        )
        return ExportDocument(
            format=format,
            filename="adjacency.txt",
            media_type="text/plain; charset=utf-8",
            text=text,
            warnings=warnings,
        )
    raise ValueError(f"Unsupported graph export format: {format}")


def _json_text(value: Any) -> str:
    return json.dumps(
        value,
        ensure_ascii=False,
        allow_nan=False,
        sort_keys=True,
        separators=(",", ":"),
    )


def _metadata(graph: Graph) -> str:
    return _json_text(
        {
            "schema_version": graph.schema_version,
            "name": graph.name,
            "settings": graph.settings.model_dump(mode="json"),
            "attributes": graph.attributes,
        }
    )


def _xml_text(root: ET.Element) -> str:
    ET.indent(root, space="  ")
    encoded = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    return cast(str, encoded.decode("utf-8")) + "\n"


def _q(namespace: str, tag: str) -> str:
    return f"{{{namespace}}}{tag}"


def _graphml_text(graph: Graph) -> str:
    root = ET.Element(_q(_GRAPHML_NS, "graphml"))
    key_specs = [
        ("g_metadata", "graph", "graph-in-the-lab:metadata", "string"),
        ("n_label", "node", "label", "string"),
        ("n_attributes", "node", "graph-in-the-lab:attributes", "string"),
        ("n_x", "node", "graph-in-the-lab:x", "double"),
        ("n_y", "node", "graph-in-the-lab:y", "double"),
        ("e_weight", "edge", "weight", "double"),
        ("e_attributes", "edge", "graph-in-the-lab:attributes", "string"),
    ]
    for key_id, scope, name, type_name in key_specs:
        ET.SubElement(
            root,
            _q(_GRAPHML_NS, "key"),
            {
                "id": key_id,
                "for": scope,
                "attr.name": name,
                "attr.type": type_name,
            },
        )
    graph_element = ET.SubElement(
        root,
        _q(_GRAPHML_NS, "graph"),
        {
            "id": "graph",
            "edgedefault": "directed" if graph.settings.directed else "undirected",
        },
    )
    _data(graph_element, "g_metadata", _metadata(graph))
    for node in graph.nodes:
        element = ET.SubElement(graph_element, _q(_GRAPHML_NS, "node"), {"id": node.id})
        if node.label is not None:
            _data(element, "n_label", node.label)
        _data(element, "n_attributes", _json_text(node.attributes))
        position = graph.positions.get(node.id)
        if position is not None:
            _data(element, "n_x", repr(position.x))
            _data(element, "n_y", repr(position.y))
    for edge in graph.edges:
        element = ET.SubElement(
            graph_element,
            _q(_GRAPHML_NS, "edge"),
            {"id": edge.id, "source": edge.source, "target": edge.target},
        )
        if edge.weight is not None:
            _data(element, "e_weight", repr(edge.weight))
        _data(element, "e_attributes", _json_text(edge.attributes))
    return _xml_text(root)


def _data(parent: ET.Element, key: str, value: str) -> None:
    element = ET.SubElement(parent, _q(_GRAPHML_NS, "data"), {"key": key})
    element.text = value


def _gexf_text(graph: Graph) -> str:
    root = ET.Element(_q(_GEXF_NS, "gexf"), {"version": "1.3"})
    meta = ET.SubElement(root, _q(_GEXF_NS, "meta"))
    creator = ET.SubElement(meta, _q(_GEXF_NS, "creator"))
    creator.text = "graph-in-the-lab"
    description = ET.SubElement(meta, _q(_GEXF_NS, "description"))
    description.text = f"graph-in-the-lab:v1:{_metadata(graph)}"
    graph_element = ET.SubElement(
        root,
        _q(_GEXF_NS, "graph"),
        {
            "mode": "static",
            "defaultedgetype": "directed" if graph.settings.directed else "undirected",
        },
    )
    _gexf_attribute_spec(graph_element, "node")
    _gexf_attribute_spec(graph_element, "edge")
    nodes_element = ET.SubElement(graph_element, _q(_GEXF_NS, "nodes"))
    for node in graph.nodes:
        attributes = {"id": node.id}
        if node.label is not None:
            attributes["label"] = node.label
        element = ET.SubElement(nodes_element, _q(_GEXF_NS, "node"), attributes)
        _gexf_attributes(element, node.attributes)
        position = graph.positions.get(node.id)
        if position is not None:
            ET.SubElement(
                element,
                _q(_GEXF_VIZ_NS, "position"),
                {"x": repr(position.x), "y": repr(position.y)},
            )
    edges_element = ET.SubElement(graph_element, _q(_GEXF_NS, "edges"))
    for edge in graph.edges:
        attributes = {"id": edge.id, "source": edge.source, "target": edge.target}
        if edge.weight is not None:
            attributes["weight"] = repr(edge.weight)
        element = ET.SubElement(edges_element, _q(_GEXF_NS, "edge"), attributes)
        _gexf_attributes(element, edge.attributes)
    return _xml_text(root)


def _gexf_attribute_spec(parent: ET.Element, scope: str) -> None:
    attributes = ET.SubElement(
        parent,
        _q(_GEXF_NS, "attributes"),
        {"class": scope, "mode": "static"},
    )
    ET.SubElement(
        attributes,
        _q(_GEXF_NS, "attribute"),
        {
            "id": "graphlab_attributes",
            "title": "graph-in-the-lab:attributes",
            "type": "string",
        },
    )


def _gexf_attributes(parent: ET.Element, attributes: dict[str, Any]) -> None:
    values = ET.SubElement(parent, _q(_GEXF_NS, "attvalues"))
    ET.SubElement(
        values,
        _q(_GEXF_NS, "attvalue"),
        {"for": "graphlab_attributes", "value": _json_text(attributes)},
    )


def _csv_text(graph: Graph, delimiter: str) -> tuple[str, str]:
    edge_buffer = io.StringIO(newline="")
    edge_writer = csv.writer(edge_buffer, delimiter=delimiter, lineterminator="\r\n")
    edge_writer.writerow(["edge_id", "source", "target", "weight", "attributes"])
    for edge in graph.edges:
        edge_writer.writerow(
            [
                edge.id,
                edge.source,
                edge.target,
                "" if edge.weight is None else repr(edge.weight),
                _json_text(edge.attributes),
            ]
        )

    node_buffer = io.StringIO(newline="")
    node_writer = csv.writer(node_buffer, delimiter=delimiter, lineterminator="\r\n")
    node_writer.writerow(
        ["id", "label", "label_present", "attributes", "x", "y", "gitl_label_escaped"]
    )
    for node in graph.nodes:
        position = graph.positions.get(node.id)
        label = node.label or ""
        escape = label.lstrip().startswith(
            ("=", "+", "-", "@", "＝", "＋", "－", "＠")
        ) or label.startswith(("\t", "\r", "\n"))
        node_writer.writerow(
            [
                node.id,
                "'" + label if escape else label,
                "false" if node.label is None else "true",
                _json_text(node.attributes),
                "" if position is None else repr(position.x),
                "" if position is None else repr(position.y),
                "true" if escape else "false",
            ]
        )
    return edge_buffer.getvalue(), node_buffer.getvalue()


def _edge_list_text(graph: Graph) -> str:
    lines: list[str] = []
    for edge in graph.edges:
        values = [edge.source, edge.target]
        if graph.settings.weighted:
            values.append(repr(edge.weight))
        lines.append(" ".join(values))
    return "\n".join(lines) + ("\n" if lines else "")


def _adjacency_list_text(graph: Graph) -> str:
    adjacency: dict[str, list[str]] = {node.id: [] for node in graph.nodes}
    for edge in graph.edges:
        token = edge.target
        if graph.settings.weighted:
            token = f"{token}={edge.weight!r}"
        adjacency[edge.source].append(token)
    lines = [
        f"{source} {' '.join(targets)}".rstrip()
        for source, targets in adjacency.items()
    ]
    return "\n".join(lines) + ("\n" if lines else "")
