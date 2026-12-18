from __future__ import annotations

import csv
import io
import json
import math
import re
import xml.etree.ElementTree as ET
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, cast

from pydantic import ValidationError

from backend.graph import Edge, Graph, GraphSettings, Node, Position
from backend.graph_io.models import (
    Diagnostic,
    ImportFormat,
    ImportPreview,
    ImportRequest,
    ImportResult,
    PreviewOptions,
)

MAX_IMPORT_BYTES = 16 * 1024 * 1024
MAX_TOTAL_IMPORT_BYTES = 20 * 1024 * 1024
MAX_PREVIEW_ROWS = 100
MAX_DIAGNOSTICS = 1_000
_ENTITY_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$")
_XML_TOKEN = re.compile(r"<!\s*(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)


class _ImportProblem(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        record: int | None = None,
        line: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.record = record
        self.line = line


class _DuplicateJsonKey(ValueError):
    pass


class _DiagnosticList(list[Diagnostic]):
    def __init__(self) -> None:
        super().__init__()
        self.omitted = 0

    def append(self, item: Diagnostic) -> None:
        if len(self) < MAX_DIAGNOSTICS - 1:
            super().append(item)
        else:
            self.omitted += 1

    def merge(self, other: _DiagnosticList) -> None:
        for item in other:
            self.append(item)
        self.omitted += other.omitted

    def as_list(self) -> list[Diagnostic]:
        items = list(self)
        if self.omitted:
            items.append(
                Diagnostic(
                    severity="warning",
                    code="diagnostics.truncated",
                    message=f"Omitted {self.omitted} additional diagnostic entries.",
                )
            )
        return items


@dataclass(slots=True)
class _PendingEdge:
    id: str
    source: str
    target: str
    raw_weight: float | None
    attributes: dict[str, Any]
    record: int | None = None
    line: int | None = None


class _EdgeCollector:
    def __init__(self, request: ImportRequest) -> None:
        self.request = request
        self.edges: list[_PendingEdge] = []
        self.pairs: set[tuple[str, str]] = set()
        self.ids: set[str] = set()
        self.warnings = _DiagnosticList()

    def pair(self, source: str, target: str) -> tuple[str, str]:
        if not self.request.directed and source > target:
            source, target = target, source
        return (source, target)

    def has_pair(self, source: str, target: str) -> bool:
        return self.pair(source, target) in self.pairs

    def add(
        self,
        source: str,
        target: str,
        weight: float | None,
        attributes: dict[str, Any],
        *,
        edge_id: str | None = None,
        record: int | None = None,
        line: int | None = None,
    ) -> bool:
        pair = self.pair(source, target)
        if pair in self.pairs:
            policy = self.request.duplicate_policy
            if policy == "error":
                raise _ImportProblem(
                    "edge.duplicate",
                    f"An edge between '{source}' and '{target}' appears more "
                    "than once. Choose skip or allow parallel edges.",
                    record=record,
                    line=line,
                )
            if policy == "skip":
                self.warnings.append(
                    Diagnostic(
                        severity="warning",
                        code="edge.duplicate_skipped",
                        message=(
                            f"Skipped a repeated edge between '{source}' "
                            f"and '{target}'."
                        ),
                        record=record,
                        line=line,
                    )
                )
                return False
            if not self.request.multigraph:
                raise _ImportProblem(
                    "edge.parallel_requires_multigraph",
                    "Allowing repeated endpoint pairs requires multigraph=true.",
                    record=record,
                    line=line,
                )

        if len(self.edges) >= 200_000:
            raise _ImportProblem(
                "graph.edge_limit",
                "The import exceeds the graph limit of 200,000 edges.",
                record=record,
                line=line,
            )

        if edge_id is None:
            edge_id = self._new_id(len(self.edges) + 1)
        elif not _ENTITY_ID.fullmatch(edge_id):
            raise _ImportProblem(
                "edge.invalid_id",
                f"Edge ID '{edge_id}' is not valid for this graph.",
                record=record,
                line=line,
            )
        if edge_id in self.ids:
            raise _ImportProblem(
                "edge.duplicate_id",
                f"Edge ID '{edge_id}' appears more than once.",
                record=record,
                line=line,
            )

        self.ids.add(edge_id)
        self.pairs.add(pair)
        self.edges.append(
            _PendingEdge(
                id=edge_id,
                source=source,
                target=target,
                raw_weight=weight,
                attributes=attributes,
                record=record,
                line=line,
            )
        )
        return True

    def _new_id(self, number: int) -> str:
        candidate = f"e{number}"
        suffix = 2
        while candidate in self.ids:
            candidate = f"e{number}-{suffix}"
            suffix += 1
        return candidate


def parse_graph(
    data: str | bytes,
    request: ImportRequest,
    *,
    node_data: str | bytes | None = None,
) -> ImportResult:
    """Parse one bounded graph document into the shared validated Graph model.

    Errors are returned as structured diagnostics so an API can show them beside
    an upload form without having to interpret parser exceptions.
    """
    total_bytes = 0
    diagnostics: list[Diagnostic] = []
    if node_data is not None and request.format != "csv":
        return _failed(
            request.format,
            "import.unexpected_node_file",
            "A separate node file is only supported with CSV edge imports.",
        )

    try:
        text, size = _read_text(data, request.encoding, "graph")
        total_bytes += size
        node_text: str | None = None
        if node_data is not None:
            node_text, node_size = _read_text(node_data, request.encoding, "node")
            total_bytes += node_size
            if total_bytes > MAX_TOTAL_IMPORT_BYTES:
                raise _ImportProblem(
                    "input.total_too_large",
                    f"The combined upload exceeds the "
                    f"{MAX_TOTAL_IMPORT_BYTES}-byte limit.",
                )

        if request.format == "json":
            graph = _parse_json(text)
        elif request.format == "csv":
            graph, emitted = _parse_csv(text, node_text, request)
            diagnostics = emitted.as_list()
        elif request.format == "edge_list":
            graph, emitted = _parse_edge_list(text, request)
            diagnostics = emitted.as_list()
        elif request.format == "adjacency_list":
            graph, emitted = _parse_adjacency_list(text, request)
            diagnostics = emitted.as_list()
        elif request.format == "graphml":
            graph, emitted = _parse_graphml(text, request)
            diagnostics = emitted.as_list()
        elif request.format == "gexf":
            graph, emitted = _parse_gexf(text, request)
            diagnostics = emitted.as_list()
        else:
            raise _ImportProblem(
                "format.unsupported", "This import format is not supported."
            )
        return ImportResult(
            format=request.format,
            graph=graph,
            diagnostics=diagnostics,
            bytes_received=total_bytes,
        )
    except _ImportProblem as exc:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code=exc.code,
                message=exc.message,
                record=exc.record,
                line=exc.line,
            )
        )
    except ValidationError as exc:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="graph.invalid",
                message=_validation_message(exc),
            )
        )
    except (csv.Error, UnicodeError) as exc:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="input.malformed",
                message=f"The uploaded text could not be decoded: {str(exc)[:500]}",
            )
        )
    except (json.JSONDecodeError, _DuplicateJsonKey) as exc:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="json.malformed",
                message=f"The JSON document is malformed: {str(exc)[:500]}",
                line=exc.lineno if isinstance(exc, json.JSONDecodeError) else None,
            )
        )
    except RecursionError:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="input.nesting_limit",
                message="The uploaded document is nested too deeply to parse safely.",
            )
        )
    except ET.ParseError as exc:
        line = exc.position[0] if exc.position else None
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="xml.malformed",
                message=f"The XML document is malformed: {str(exc)[:500]}",
                line=line,
            )
        )
    except (ValueError, TypeError, OverflowError) as exc:
        diagnostics.append(
            Diagnostic(
                severity="error",
                code="input.invalid",
                message=str(exc)[:2000] or "The uploaded graph is invalid.",
            )
        )

    return ImportResult(
        format=request.format,
        graph=None,
        diagnostics=diagnostics,
        bytes_received=total_bytes,
    )


def preview_graph(
    result: ImportResult, options: PreviewOptions | None = None
) -> ImportPreview:
    """Return a capped row sample and counts suitable for an accessible preview."""
    selected = options or PreviewOptions()
    limit = min(selected.limit, MAX_PREVIEW_ROWS)
    graph = result.graph
    nodes = graph.nodes[:limit] if graph is not None else []
    edges = graph.edges[:limit] if graph is not None else []
    return ImportPreview(
        format=result.format,
        ok=result.ok,
        node_count=len(graph.nodes) if graph is not None else 0,
        edge_count=len(graph.edges) if graph is not None else 0,
        directed=graph.settings.directed if graph is not None else None,
        weighted=graph.settings.weighted if graph is not None else None,
        multigraph=graph.settings.multigraph if graph is not None else None,
        nodes=nodes,
        edges=edges,
        nodes_truncated=graph is not None and len(graph.nodes) > limit,
        edges_truncated=graph is not None and len(graph.edges) > limit,
        diagnostics=result.diagnostics,
    )


def _failed(format_: ImportFormat, code: str, message: str) -> ImportResult:
    return ImportResult(
        format=format_,
        diagnostics=[Diagnostic(severity="error", code=code, message=message)],
    )


def _read_text(data: str | bytes, encoding: str, part: str) -> tuple[str, int]:
    if isinstance(data, bytes):
        size = len(data)
        if size > MAX_IMPORT_BYTES:
            raise _ImportProblem(
                "input.too_large",
                f"The {part} file exceeds the {MAX_IMPORT_BYTES}-byte limit.",
            )
        try:
            return data.decode(encoding, errors="strict"), size
        except (UnicodeDecodeError, LookupError) as exc:
            raise _ImportProblem(
                "input.encoding",
                f"The {part} file is not valid {encoding} text: {str(exc)[:400]}",
            ) from exc
    if isinstance(data, str):
        try:
            size = len(data.encode("utf-8", errors="strict"))
        except UnicodeEncodeError as exc:
            raise _ImportProblem(
                "input.encoding", "The uploaded text contains invalid Unicode."
            ) from exc
        if size > MAX_IMPORT_BYTES:
            raise _ImportProblem(
                "input.too_large",
                f"The {part} file exceeds the {MAX_IMPORT_BYTES}-byte limit.",
            )
        return data, size
    raise _ImportProblem("input.type", "The upload must be text or bytes.")


def _parse_json(text: str) -> Graph:
    def unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
        result: dict[str, Any] = {}
        for key, value in pairs:
            if key in result:
                raise _DuplicateJsonKey(f"Property '{key}' appears more than once.")
            result[key] = value
        return result

    def reject_constant(value: str) -> None:
        raise ValueError(f"Non-finite JSON number '{value}' is not supported.")

    value = json.loads(
        text,
        object_pairs_hook=unique_object,
        parse_constant=reject_constant,
    )
    if not isinstance(value, dict):
        raise _ImportProblem(
            "json.graph_required", "Versioned JSON must contain a graph object."
        )
    return Graph.model_validate(value)


def _parse_csv(
    edge_text: str, node_text: str | None, request: ImportRequest
) -> tuple[Graph, _DiagnosticList]:
    mapping = request.csv
    configured_columns = mapping.model_fields_set
    warnings = _DiagnosticList()
    node_only = node_text is not None and not edge_text.strip()
    if node_only:
        edge_headers: list[str] = [mapping.source, mapping.target]
        edge_rows: list[dict[str, str | None]] = []
    else:
        edge_headers, edge_rows = _read_csv(edge_text, request.delimiter, "edge")
    if mapping.source not in edge_headers or mapping.target not in edge_headers:
        missing = [
            item
            for item in (mapping.source, mapping.target)
            if item not in edge_headers
        ]
        raise _ImportProblem(
            "csv.required_column",
            f"Required edge column(s) missing: {', '.join(missing)}.",
        )
    edge_id_column = (
        None
        if node_only
        else _optional_column(
            mapping.edge_id,
            edge_headers,
            "edge ID",
            warnings,
            warn_if_missing="edge_id" in configured_columns,
        )
    )
    weight_column = (
        None
        if node_only
        else _optional_column(
            mapping.weight,
            edge_headers,
            "weight",
            warnings,
            warn_if_missing="weight" in configured_columns,
        )
    )
    edge_attr_json = (
        None
        if node_only
        else _optional_column(
            mapping.edge_attributes_json,
            edge_headers,
            "edge attributes",
            warnings,
            warn_if_missing="edge_attributes_json" in configured_columns,
        )
    )
    edge_attr_columns = (
        {}
        if node_only
        else _mapped_columns(
            mapping.edge_attributes, edge_headers, "edge attribute", warnings
        )
    )

    nodes: dict[str, Node] = {}
    positions: dict[str, Position] = {}
    if node_text is not None:
        node_headers, node_rows = _read_csv(node_text, request.delimiter, "node")
        if mapping.node_id not in node_headers:
            raise _ImportProblem(
                "csv.required_column",
                f"Required node column '{mapping.node_id}' is missing.",
            )
        label_column = _optional_column(
            mapping.node_label,
            node_headers,
            "node label",
            warnings,
            warn_if_missing="node_label" in configured_columns,
        )
        label_present_column = _optional_column(
            mapping.node_label_present,
            node_headers,
            "node label presence",
            warnings,
            warn_if_missing="node_label_present" in configured_columns,
        )
        x_column = _optional_column(
            mapping.node_position_x,
            node_headers,
            "x position",
            warnings,
            warn_if_missing="node_position_x" in configured_columns,
        )
        y_column = _optional_column(
            mapping.node_position_y,
            node_headers,
            "y position",
            warnings,
            warn_if_missing="node_position_y" in configured_columns,
        )
        node_attr_json = _optional_column(
            mapping.node_attributes_json,
            node_headers,
            "node attributes",
            warnings,
            warn_if_missing="node_attributes_json" in configured_columns,
        )
        node_attr_columns = _mapped_columns(
            mapping.node_attributes, node_headers, "node attribute", warnings
        )
        for row_number, row in enumerate(node_rows, start=2):
            node_id = _required_cell(row, mapping.node_id, "node ID", row_number)
            if node_id in nodes:
                if request.duplicate_policy == "skip":
                    warnings.append(
                        Diagnostic(
                            severity="warning",
                            code="node.duplicate_skipped",
                            message=f"Skipped duplicate node ID '{node_id}'.",
                            record=row_number,
                        )
                    )
                    continue
                raise _ImportProblem(
                    "node.duplicate_id",
                    f"Node ID '{node_id}' appears more than once.",
                    record=row_number,
                )
            if len(nodes) >= 50_000:
                raise _ImportProblem(
                    "graph.node_limit",
                    "The import exceeds the graph limit of 50,000 nodes.",
                    record=row_number,
                )
            attrs = _row_attributes(row, node_attr_json, node_attr_columns, row_number)
            label_value = row.get(label_column) if label_column else None
            if (
                label_column == "label"
                and row.get("gitl_label_escaped") == "true"
                and label_value
                and label_value.startswith("'")
            ):
                label_value = label_value[1:]
            label_present = _cell(row, label_present_column)
            if label_present is not None:
                if label_present.lower() not in ("true", "false"):
                    raise _ImportProblem(
                        "csv.invalid_label_presence",
                        "The node label presence column must contain true or false.",
                        record=row_number,
                    )
                node_label = (
                    label_value or "" if label_present.lower() == "true" else None
                )
            else:
                node_label = label_value or None
            node = Node(id=node_id, label=node_label, attributes=attrs)
            nodes[node_id] = node
            x_value = _cell(row, x_column)
            y_value = _cell(row, y_column)
            if bool(x_value) != bool(y_value):
                raise _ImportProblem(
                    "csv.incomplete_position",
                    f"Node '{node_id}' must have both x and y position values, "
                    "or neither.",
                    record=row_number,
                )
            if x_value and y_value:
                positions[node_id] = Position(
                    x=_parse_float(x_value, "x position", row_number),
                    y=_parse_float(y_value, "y position", row_number),
                )

    collector = _EdgeCollector(request)
    raw_weights: list[float | None] = []
    for row_number, row in enumerate(edge_rows, start=2):
        source = _required_cell(row, mapping.source, "source", row_number)
        target = _required_cell(row, mapping.target, "target", row_number)
        weight_text = _cell(row, weight_column)
        weight = (
            _parse_float(weight_text, "edge weight", row_number)
            if weight_text
            else None
        )
        attrs = _row_attributes(row, edge_attr_json, edge_attr_columns, row_number)
        edge_id = _cell(row, edge_id_column) or None
        added = collector.add(
            source,
            target,
            weight,
            attrs,
            edge_id=edge_id,
            record=row_number,
        )
        if added:
            raw_weights.append(weight)
            if node_text is None:
                _ensure_node(nodes, source, row_number)
                _ensure_node(nodes, target, row_number)

    warnings.merge(collector.warnings)
    return (
        _assemble_graph(
            request,
            nodes,
            positions,
            collector.edges,
            raw_weights,
        ),
        warnings,
    )


def _read_csv(
    text: str, delimiter: str, part: str
) -> tuple[list[str], list[dict[str, str | None]]]:
    reader = csv.DictReader(
        io.StringIO(text, newline=""), delimiter=delimiter, strict=True
    )
    if reader.fieldnames is None:
        raise _ImportProblem(
            "csv.header_required", f"The {part} CSV needs a header row."
        )
    headers = reader.fieldnames
    if any(not header or not header.strip() for header in headers):
        raise _ImportProblem(
            "csv.empty_header", f"The {part} CSV has an empty column name."
        )
    if len(set(headers)) != len(headers):
        raise _ImportProblem(
            "csv.duplicate_header", f"The {part} CSV has duplicate column names."
        )
    rows: list[dict[str, str | None]] = []
    for record_number, raw in enumerate(reader, start=2):
        if None in raw:
            raise _ImportProblem(
                "csv.extra_fields",
                f"The {part} CSV row has more values than its header.",
                record=record_number,
            )
        if len(rows) >= 200_000:
            raise _ImportProblem(
                "csv.row_limit",
                f"The {part} CSV exceeds the 200,000-row import limit.",
                record=record_number,
            )
        rows.append(cast(dict[str, str | None], raw))
    return list(headers), rows


def _optional_column(
    column: str | None,
    headers: list[str],
    label: str,
    warnings: _DiagnosticList,
    *,
    warn_if_missing: bool = True,
) -> str | None:
    if column is None or column in headers:
        return column
    if warn_if_missing:
        warnings.append(
            Diagnostic(
                severity="warning",
                code="csv.optional_column_missing",
                message=(
                    f"The mapped {label} column '{column}' was not found and "
                    "will be ignored."
                ),
            )
        )
    return None


def _mapped_columns(
    mapping: Mapping[str, str],
    headers: list[str],
    label: str,
    warnings: _DiagnosticList,
) -> dict[str, str]:
    result: dict[str, str] = {}
    for attribute, column in mapping.items():
        if column in headers:
            result[attribute] = column
        else:
            warnings.append(
                Diagnostic(
                    severity="warning",
                    code="csv.optional_column_missing",
                    message=(
                        f"The mapped {label} column '{column}' was not found "
                        "and will be ignored."
                    ),
                )
            )
    return result


def _row_attributes(
    row: Mapping[str, str | None],
    json_column: str | None,
    mapped_columns: Mapping[str, str],
    record: int,
) -> dict[str, Any]:
    result: dict[str, Any] = {}
    json_text = _cell(row, json_column)
    if json_text:
        value = _load_json_object(json_text, "CSV attributes", record=record)
        result.update(value)
    for attribute, column in mapped_columns.items():
        if attribute in result:
            raise _ImportProblem(
                "csv.attribute_collision",
                f"Attribute '{attribute}' is present in the JSON attributes "
                "column and the mapped columns.",
                record=record,
            )
        mapped_value = _cell(row, column)
        if mapped_value is not None:
            result[attribute] = mapped_value
    return result


def _load_json_object(
    text: str, what: str, *, record: int | None = None
) -> dict[str, Any]:
    def unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
        result: dict[str, Any] = {}
        for key, value in pairs:
            if key in result:
                raise _DuplicateJsonKey(f"Property '{key}' appears more than once.")
            result[key] = value
        return result

    value = json.loads(text, object_pairs_hook=unique_object)
    if not isinstance(value, dict):
        raise _ImportProblem(
            "csv.attributes_object",
            f"{what} must be a JSON object.",
            record=record,
        )
    return value


def _parse_edge_list(
    text: str, request: ImportRequest
) -> tuple[Graph, _DiagnosticList]:
    collector = _EdgeCollector(request)
    nodes: dict[str, Node] = {}
    raw_weights: list[float | None] = []
    for line_number, raw in enumerate(text.splitlines(), start=1):
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        fields = stripped.split()
        if len(fields) not in (2, 3):
            raise _ImportProblem(
                "edge_list.columns",
                "Each edge-list line must contain source, target, and optional "
                "weight fields.",
                line=line_number,
            )
        source, target = fields[0], fields[1]
        weight = (
            _parse_float(fields[2], "edge weight", line_number)
            if len(fields) == 3
            else None
        )
        if collector.add(source, target, weight, {}, line=line_number):
            raw_weights.append(weight)
            _ensure_node(nodes, source, line_number)
            _ensure_node(nodes, target, line_number)
    return (
        _assemble_graph(request, nodes, {}, collector.edges, raw_weights),
        collector.warnings,
    )


def _parse_adjacency_list(
    text: str, request: ImportRequest
) -> tuple[Graph, _DiagnosticList]:
    collector = _EdgeCollector(request)
    nodes: dict[str, Node] = {}
    raw_weights: list[float | None] = []
    warnings = _DiagnosticList()
    orientations: set[tuple[str, str]] = set()
    for line_number, raw in enumerate(text.splitlines(), start=1):
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        fields = stripped.split()
        source = fields[0]
        _ensure_node(nodes, source, line_number)
        for token in fields[1:]:
            target, separator, weight_text = token.partition("=")
            if not target:
                raise _ImportProblem(
                    "adjacency_list.target",
                    "An adjacency target cannot be empty.",
                    line=line_number,
                )
            weight = (
                _parse_float(weight_text, "edge weight", line_number)
                if separator
                else None
            )
            _ensure_node(nodes, target, line_number)
            if not request.directed and collector.has_pair(source, target):
                reverse = (target, source)
                forward = (source, target)
                if reverse in orientations and forward not in orientations:
                    orientations.add(forward)
                    warnings.append(
                        Diagnostic(
                            severity="warning",
                            code="adjacency.mirror_skipped",
                            message=(
                                f"Skipped the mirrored undirected adjacency "
                                f"'{source} {target}'."
                            ),
                            line=line_number,
                        )
                    )
                    continue
            added = collector.add(source, target, weight, {}, line=line_number)
            orientations.add((source, target))
            if added:
                raw_weights.append(weight)
    warnings.merge(collector.warnings)
    return (
        _assemble_graph(request, nodes, {}, collector.edges, raw_weights),
        warnings,
    )


def _assemble_graph(
    request: ImportRequest,
    nodes: Mapping[str, Node],
    positions: Mapping[str, Position],
    edges: Iterable[_PendingEdge],
    weights: list[float | None],
    *,
    name: str | None = None,
    graph_attributes: dict[str, Any] | None = None,
    settings: GraphSettings | None = None,
) -> Graph:
    selected_edges = list(edges)
    if settings is None:
        has_weight = any(weight is not None for weight in weights)
        if request.weighted is None:
            weighted = has_weight
            if weighted and any(weight is None for weight in weights):
                raise _ImportProblem(
                    "edge.incomplete_weights",
                    "Some edges have weights and others do not; choose a "
                    "consistent weighted representation.",
                )
        else:
            weighted = request.weighted
            if weighted and any(edge.raw_weight is None for edge in selected_edges):
                raise _ImportProblem(
                    "edge.weight_required",
                    "A weighted graph requires a finite weight for every edge.",
                )
            if not weighted and has_weight:
                raise _ImportProblem(
                    "edge.weight_unexpected",
                    "Weights were provided but the import settings declare "
                    "an unweighted graph.",
                )
        if request.weight_unit is not None and not weighted:
            raise _ImportProblem(
                "graph.weight_unit_unweighted",
                "A weight unit can only be used with a weighted graph.",
            )
        settings = GraphSettings(
            directed=request.directed,
            weighted=weighted,
            multigraph=request.multigraph,
            allow_self_loops=request.allow_self_loops,
            weight_unit=request.weight_unit,
        )
    else:
        weighted = settings.weighted
        if weighted and any(edge.raw_weight is None for edge in selected_edges):
            raise _ImportProblem(
                "edge.weight_required",
                "A weighted graph requires a finite weight for every edge.",
            )
        if not weighted and any(edge.raw_weight is not None for edge in selected_edges):
            raise _ImportProblem(
                "edge.weight_unexpected",
                "The graph declares unweighted edges but contains edge weights.",
            )

    node_ids = set(nodes)
    seen_pairs: set[tuple[str, str]] = set()
    for edge in selected_edges:
        if edge.source not in node_ids or edge.target not in node_ids:
            missing = edge.source if edge.source not in node_ids else edge.target
            raise _ImportProblem(
                "edge.missing_node",
                f"Edge '{edge.id}' refers to missing node '{missing}'. "
                "Include that node in the node CSV.",
                record=edge.record,
                line=edge.line,
            )
        if edge.source == edge.target and not settings.allow_self_loops:
            raise _ImportProblem(
                "edge.self_loop_disabled",
                f"Self-loop '{edge.id}' is disabled in this graph.",
                record=edge.record,
                line=edge.line,
            )
        pair = (edge.source, edge.target)
        if not settings.directed and pair[0] > pair[1]:
            pair = (pair[1], pair[0])
        if pair in seen_pairs and not settings.multigraph:
            raise _ImportProblem(
                "edge.parallel_disabled",
                f"Parallel edge '{edge.id}' requires multigraph=true.",
                record=edge.record,
                line=edge.line,
            )
        seen_pairs.add(pair)

    final_edges = [
        Edge(
            id=edge.id,
            source=edge.source,
            target=edge.target,
            weight=edge.raw_weight if weighted else None,
            attributes=edge.attributes,
        )
        for edge in selected_edges
    ]
    return Graph(
        name=name or request.graph_name,
        settings=settings,
        nodes=list(nodes.values()),
        edges=final_edges,
        positions=dict(positions),
        attributes=graph_attributes or {},
    )


def _ensure_node(nodes: dict[str, Node], node_id: str, record: int) -> None:
    if not _ENTITY_ID.fullmatch(node_id):
        raise _ImportProblem(
            "node.invalid_id",
            f"Node ID '{node_id}' is not valid for this graph.",
            record=record,
            line=record,
        )
    if node_id not in nodes:
        if len(nodes) >= 50_000:
            raise _ImportProblem(
                "graph.node_limit",
                "The import exceeds the graph limit of 50,000 nodes.",
            )
        nodes[node_id] = Node(id=node_id)


def _required_cell(
    row: Mapping[str, str | None], column: str, label: str, record: int
) -> str:
    value = row.get(column)
    if value is None or not value.strip():
        raise _ImportProblem(
            "csv.required_value", f"{label.capitalize()} is empty.", record=record
        )
    return value.strip()


def _cell(row: Mapping[str, str | None], column: str | None) -> str | None:
    if column is None:
        return None
    value = row.get(column)
    return value.strip() if value is not None else None


def _parse_float(value: str | None, label: str, record: int) -> float:
    if value is None or not value.strip():
        raise _ImportProblem(
            "number.required",
            f"{label.capitalize()} is empty.",
            record=record,
            line=record,
        )
    try:
        number = float(value)
    except ValueError as exc:
        raise _ImportProblem(
            "number.invalid",
            f"{label.capitalize()} '{value[:100]}' is not a number.",
            record=record,
            line=record,
        ) from exc
    if not math.isfinite(number):
        raise _ImportProblem(
            "number.non_finite",
            f"{label.capitalize()} must be a finite number.",
            record=record,
            line=record,
        )
    return number


def _validation_message(exc: ValidationError) -> str:
    parts: list[str] = []
    errors = exc.errors()
    for error in errors[:8]:
        path = ".".join(str(item) for item in error.get("loc", ()))
        message = str(error.get("msg", "Invalid graph value"))
        parts.append(f"{path}: {message}" if path else message)
    if len(errors) > 8:
        parts.append("Additional validation errors were omitted.")
    return " ".join(parts)[:2000]


def _parse_graphml(text: str, request: ImportRequest) -> tuple[Graph, _DiagnosticList]:
    _reject_unsafe_xml(text)
    root = ET.fromstring(text)
    graphs = [child for child in list(root) if _local_name(child.tag) == "graph"]
    if len(graphs) != 1:
        raise _ImportProblem(
            "graphml.graph_count", "GraphML must contain exactly one top-level graph."
        )
    graph_element = graphs[0]
    warnings = _DiagnosticList()
    keys: dict[str, dict[str, str]] = {}
    key_defaults: dict[str, str] = {}
    for element in root.iter():
        if _local_name(element.tag) != "key":
            continue
        key_id = element.attrib.get("id")
        if not key_id:
            continue
        keys[key_id] = {
            "scope": element.attrib.get("for", "all"),
            "name": element.attrib.get("attr.name", key_id),
            "type": element.attrib.get("attr.type", "string"),
        }
        default = next(
            (
                child.text or ""
                for child in list(element)
                if _local_name(child.tag) == "default"
            ),
            None,
        )
        if default is not None:
            key_defaults[key_id] = default

    graph_data = _xml_data(graph_element, keys, "graph", key_defaults)
    metadata_value = graph_data.pop("graph-in-the-lab:metadata", None)
    metadata = _metadata_object(metadata_value)
    edgedefault = graph_element.attrib.get("edgedefault", "undirected")
    if edgedefault not in ("directed", "undirected"):
        raise _ImportProblem(
            "graphml.edge_type", "GraphML has an unsupported default edge type."
        )
    directed_from_file = edgedefault == "directed"
    if metadata is None:
        warnings.append(_external_xml_warning("GraphML"))
        directed = directed_from_file
        name = graph_element.attrib.get("id", request.graph_name)
        graph_attributes = graph_data
        requested_settings: GraphSettings | None = None
    else:
        name, requested_settings, graph_attributes = _settings_from_metadata(
            metadata, request.graph_name
        )
        if requested_settings.directed != directed_from_file:
            raise _ImportProblem(
                "graphml.metadata_conflict",
                "GraphML edge direction conflicts with its graph-in-the-lab metadata.",
            )
        directed = requested_settings.directed

    node_values: dict[str, Node] = {}
    node_id_map: dict[str, str] = {}
    positions: dict[str, Position] = {}
    node_elements = [
        child for child in list(graph_element) if _local_name(child.tag) == "node"
    ]
    for index, element in enumerate(node_elements, start=1):
        raw_id = element.attrib.get("id")
        if raw_id is None:
            raise _ImportProblem("graphml.node_id", "A GraphML node is missing its ID.")
        node_id = _safe_xml_id(raw_id, "n", index, set(node_values), warnings)
        node_id_map[raw_id] = node_id
        values = _xml_data(element, keys, "node", key_defaults)
        label = values.pop("label", element.attrib.get("label"))
        x = values.pop("graph-in-the-lab:x", values.pop("x", None))
        y = values.pop("graph-in-the-lab:y", values.pop("y", None))
        attr_value = values.pop("graph-in-the-lab:attributes", None)
        attributes = _metadata_object(attr_value) if attr_value is not None else values
        if attributes is None:
            raise _ImportProblem(
                "graphml.attributes", "Node attributes must be a JSON object."
            )
        node_values[node_id] = Node(id=node_id, label=label, attributes=attributes)
        if (x is None) != (y is None):
            warnings.append(
                Diagnostic(
                    severity="warning",
                    code="graphml.position_incomplete",
                    message=f"Ignored the incomplete position for node '{node_id}'.",
                )
            )
        elif x is not None and y is not None:
            positions[node_id] = Position(
                x=_xml_float(x, "x position"), y=_xml_float(y, "y position")
            )

    collector = _EdgeCollector(
        request.model_copy(
            update={
                "directed": directed,
                "duplicate_policy": "allow_parallel",
                "multigraph": True,
            }
        )
    )
    edge_weights: list[float | None] = []
    edge_elements = [
        child for child in list(graph_element) if _local_name(child.tag) == "edge"
    ]
    for index, element in enumerate(edge_elements, start=1):
        raw_source = element.attrib.get("source")
        raw_target = element.attrib.get("target")
        if raw_source is None or raw_target is None:
            raise _ImportProblem(
                "graphml.edge_endpoint", "A GraphML edge is missing an endpoint."
            )
        source = node_id_map.get(raw_source, raw_source)
        target = node_id_map.get(raw_target, raw_target)
        edge_directed = element.attrib.get("directed")
        if edge_directed is not None and (edge_directed.lower() == "true") != directed:
            raise _ImportProblem(
                "graphml.mixed_direction",
                "Per-edge directedness cannot be represented in one "
                "directed or undirected graph.",
            )
        values = _xml_data(element, keys, "edge", key_defaults)
        weight_text = values.pop("weight", None)
        if weight_text is None:
            weight_text = values.pop("graph-in-the-lab:weight", None)
        attr_value = values.pop("graph-in-the-lab:attributes", None)
        attributes = _metadata_object(attr_value) if attr_value is not None else values
        if attributes is None:
            raise _ImportProblem(
                "graphml.attributes", "Edge attributes must be a JSON object."
            )
        weight = (
            _xml_float(weight_text, "edge weight") if weight_text is not None else None
        )
        edge_id = _safe_xml_id(
            element.attrib.get("id", ""), "e", index, collector.ids, warnings
        )
        collector.add(source, target, weight, attributes, edge_id=edge_id)
        edge_weights.append(weight)

    if requested_settings is None:
        weighted = any(weight is not None for weight in edge_weights)
        if weighted and any(weight is None for weight in edge_weights):
            raise _ImportProblem(
                "graphml.incomplete_weights",
                "Some GraphML edges have weights and others do not; the graph "
                "cannot be represented as weighted.",
            )
        pairs = [collector.pair(edge.source, edge.target) for edge in collector.edges]
        loops = any(edge.source == edge.target for edge in collector.edges)
        settings = GraphSettings(
            directed=directed,
            weighted=weighted,
            multigraph=len(set(pairs)) < len(pairs),
            allow_self_loops=loops,
        )
        if settings.multigraph:
            warnings.append(
                _inferred_warning(
                    "Parallel edges were found; imported as a multigraph."
                )
            )
        if loops:
            warnings.append(_inferred_warning("Self-loops were found and enabled."))
    else:
        settings = requested_settings

    _warn_ignored_xml_features(
        root, {"graphml", "graph", "key", "data", "node", "edge", "default"}, warnings
    )
    graph = _assemble_graph(
        request,
        node_values,
        positions,
        collector.edges,
        edge_weights,
        name=name,
        graph_attributes=graph_attributes,
        settings=settings,
    )
    return graph, warnings


def _parse_gexf(text: str, request: ImportRequest) -> tuple[Graph, _DiagnosticList]:
    _reject_unsafe_xml(text)
    root = ET.fromstring(text)
    graphs = [element for element in root.iter() if _local_name(element.tag) == "graph"]
    if len(graphs) != 1:
        raise _ImportProblem("gexf.graph_count", "GEXF must contain exactly one graph.")
    graph_element = graphs[0]
    if graph_element.attrib.get("mode", "static") != "static":
        raise _ImportProblem(
            "gexf.dynamic_unsupported",
            "Dynamic GEXF graphs change over time and cannot be represented "
            "by this graph model.",
        )
    warnings = _DiagnosticList()
    metadata_text = None
    title = None
    for element in root.iter():
        local = _local_name(element.tag)
        if local == "title":
            title = element.text
        elif local == "description" and (element.text or "").startswith(
            "graph-in-the-lab:v1:"
        ):
            metadata_text = (element.text or "")[len("graph-in-the-lab:v1:") :]
    metadata = _metadata_object(metadata_text)
    edge_type = graph_element.attrib.get("defaultedgetype", "undirected")
    if edge_type == "mutual":
        raise _ImportProblem(
            "gexf.mutual_unsupported",
            "GEXF mutual edges do not have a supported representation in "
            "this graph model.",
        )
    if edge_type not in ("directed", "undirected"):
        raise _ImportProblem(
            "gexf.edge_type", "GEXF has an unsupported default edge type."
        )
    directed_from_file = edge_type == "directed"
    if metadata is None:
        warnings.append(_external_xml_warning("GEXF"))
        name = title or request.graph_name
        graph_attributes: dict[str, Any] = {}
        requested_settings: GraphSettings | None = None
        directed = directed_from_file
    else:
        name, requested_settings, graph_attributes = _settings_from_metadata(
            metadata, title or request.graph_name
        )
        if requested_settings.directed != directed_from_file:
            raise _ImportProblem(
                "gexf.metadata_conflict",
                "GEXF edge direction conflicts with its graph-in-the-lab metadata.",
            )
        directed = requested_settings.directed

    attribute_specs: dict[tuple[str, str], tuple[str, str]] = {}
    for element in root.iter():
        if _local_name(element.tag) != "attribute":
            continue
        attr_id = element.attrib.get("id")
        if attr_id is not None:
            attribute_specs[(element.attrib.get("class", "node"), attr_id)] = (
                element.attrib.get("title", attr_id),
                element.attrib.get("type", "string"),
            )

    node_container = next(
        (
            element
            for element in list(graph_element)
            if _local_name(element.tag) == "nodes"
        ),
        None,
    )
    node_elements = (
        [
            element
            for element in list(node_container)
            if _local_name(element.tag) == "node"
        ]
        if node_container is not None
        else []
    )
    node_values: dict[str, Node] = {}
    node_id_map: dict[str, str] = {}
    positions: dict[str, Position] = {}
    for index, element in enumerate(node_elements, start=1):
        raw_id = element.attrib.get("id")
        if raw_id is None:
            raise _ImportProblem("gexf.node_id", "A GEXF node is missing its ID.")
        node_id = _safe_xml_id(raw_id, "n", index, set(node_values), warnings)
        node_id_map[raw_id] = node_id
        attrs, custom = _gexf_attributes(element, "node", attribute_specs)
        attributes = custom if custom is not None else attrs
        label = element.attrib.get("label")
        node_values[node_id] = Node(id=node_id, label=label, attributes=attributes)
        position_element = next(
            (child for child in list(element) if _local_name(child.tag) == "position"),
            None,
        )
        if position_element is not None:
            x = position_element.attrib.get("x")
            y = position_element.attrib.get("y")
            if x is None or y is None:
                warnings.append(
                    Diagnostic(
                        severity="warning",
                        code="gexf.position_incomplete",
                        message=(
                            f"Ignored the incomplete position for node '{node_id}'."
                        ),
                    )
                )
            else:
                positions[node_id] = Position(
                    x=_xml_float(x, "x position"), y=_xml_float(y, "y position")
                )

    collector = _EdgeCollector(
        request.model_copy(
            update={
                "directed": directed,
                "duplicate_policy": "allow_parallel",
                "multigraph": True,
            }
        )
    )
    edge_container = next(
        (
            element
            for element in list(graph_element)
            if _local_name(element.tag) == "edges"
        ),
        None,
    )
    edge_elements = (
        [
            element
            for element in list(edge_container)
            if _local_name(element.tag) == "edge"
        ]
        if edge_container is not None
        else []
    )
    edge_weights: list[float | None] = []
    for index, element in enumerate(edge_elements, start=1):
        raw_source = element.attrib.get("source")
        raw_target = element.attrib.get("target")
        if raw_source is None or raw_target is None:
            raise _ImportProblem(
                "gexf.edge_endpoint", "A GEXF edge is missing an endpoint."
            )
        source = node_id_map.get(raw_source, raw_source)
        target = node_id_map.get(raw_target, raw_target)
        per_edge = element.attrib.get("type")
        if per_edge is not None and per_edge != edge_type:
            raise _ImportProblem(
                "gexf.mixed_direction",
                "Per-edge directedness cannot be represented in one "
                "directed or undirected graph.",
            )
        attrs, custom = _gexf_attributes(element, "edge", attribute_specs)
        attributes = custom if custom is not None else attrs
        raw_weight = element.attrib.get("weight")
        weight = (
            _xml_float(raw_weight, "edge weight") if raw_weight is not None else None
        )
        edge_id = _safe_xml_id(
            element.attrib.get("id", ""), "e", index, collector.ids, warnings
        )
        collector.add(source, target, weight, attributes, edge_id=edge_id)
        edge_weights.append(weight)

    if requested_settings is None:
        weighted = any(weight is not None for weight in edge_weights)
        if weighted and any(weight is None for weight in edge_weights):
            raise _ImportProblem(
                "gexf.incomplete_weights",
                "Some GEXF edges have weights and others do not; the graph "
                "cannot be represented as weighted.",
            )
        pairs = [collector.pair(edge.source, edge.target) for edge in collector.edges]
        loops = any(edge.source == edge.target for edge in collector.edges)
        settings = GraphSettings(
            directed=directed,
            weighted=weighted,
            multigraph=len(set(pairs)) < len(pairs),
            allow_self_loops=loops,
        )
        if settings.multigraph:
            warnings.append(
                _inferred_warning(
                    "Parallel edges were found; imported as a multigraph."
                )
            )
        if loops:
            warnings.append(_inferred_warning("Self-loops were found and enabled."))
    else:
        settings = requested_settings

    graph = _assemble_graph(
        request,
        node_values,
        positions,
        collector.edges,
        edge_weights,
        name=name,
        graph_attributes=graph_attributes,
        settings=settings,
    )
    return graph, warnings


def _metadata_object(value: Any) -> dict[str, Any] | None:
    if value is None:
        return None
    if isinstance(value, dict):
        return value
    if not isinstance(value, str):
        raise _ImportProblem("xml.metadata", "Graph metadata must be a JSON object.")
    if not value:
        return None
    return _load_json_object(value, "Graph metadata")


def _settings_from_metadata(
    metadata: Mapping[str, Any], fallback_name: str
) -> tuple[str, GraphSettings, dict[str, Any]]:
    try:
        if (
            type(metadata.get("schema_version")) is not int
            or metadata.get("schema_version") != 1
        ):
            raise _ImportProblem(
                "xml.metadata_version",
                "The graph-in-the-lab XML metadata version is unsupported.",
            )
        settings = GraphSettings.model_validate(metadata.get("settings", {}))
        attributes = metadata.get("attributes", {})
        if not isinstance(attributes, dict):
            raise _ImportProblem(
                "xml.metadata_attributes", "Graph attributes must be a JSON object."
            )
        name = metadata.get("name", fallback_name)
        if not isinstance(name, str):
            raise _ImportProblem(
                "xml.metadata_name", "Graph name metadata must be text."
            )
        return name, settings, attributes
    except ValidationError as exc:
        raise _ImportProblem("xml.metadata_invalid", _validation_message(exc)) from exc


def _xml_data(
    element: ET.Element,
    keys: Mapping[str, Mapping[str, str]],
    scope: str,
    defaults: Mapping[str, str],
) -> dict[str, Any]:
    values: dict[str, Any] = {}
    present: set[str] = set()
    for child in list(element):
        if _local_name(child.tag) != "data":
            continue
        key_id = child.attrib.get("key")
        if key_id is None or key_id not in keys:
            continue
        spec = keys[key_id]
        if spec["scope"] not in ("all", scope):
            continue
        name = spec["name"]
        raw = child.text or ""
        if name in present:
            raise _ImportProblem(
                "xml.attribute_duplicate",
                f"XML attribute '{name}' appears more than once.",
            )
        present.add(name)
        values[name] = _xml_scalar(raw, spec["type"])
    for key_id, raw in defaults.items():
        default_spec = keys.get(key_id)
        if default_spec is None or default_spec["scope"] not in ("all", scope):
            continue
        name = default_spec["name"]
        if name not in present:
            values[name] = _xml_scalar(raw, default_spec["type"])
    return values


def _xml_scalar(raw: str, type_name: str) -> Any:
    normalized = type_name.lower()
    if normalized in ("boolean", "bool"):
        if raw.lower() not in ("true", "false", "1", "0"):
            raise _ImportProblem(
                "xml.boolean", f"'{raw[:100]}' is not a boolean XML attribute."
            )
        return raw.lower() in ("true", "1")
    if normalized in ("int", "integer", "long", "float", "double"):
        return _xml_float(raw, "numeric attribute")
    return raw


def _gexf_attributes(
    element: ET.Element,
    scope: str,
    specs: Mapping[tuple[str, str], tuple[str, str]],
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    values: dict[str, Any] = {}
    custom: dict[str, Any] | None = None
    for container in list(element):
        if _local_name(container.tag) != "attvalues":
            continue
        for child in list(container):
            if _local_name(child.tag) != "attvalue":
                continue
            attr_id = child.attrib.get("for")
            raw = child.attrib.get("value", "")
            if attr_id == "graphlab_attributes":
                custom = _metadata_object(raw)
                continue
            if attr_id is None:
                continue
            name, type_name = specs.get((scope, attr_id), (attr_id, "string"))
            values[name] = _xml_scalar(raw, type_name)
    return values, custom


def _safe_xml_id(
    raw: str, prefix: str, number: int, seen: set[str], warnings: _DiagnosticList
) -> str:
    if raw and _ENTITY_ID.fullmatch(raw) and raw not in seen:
        return raw
    if raw and raw in seen:
        raise _ImportProblem(
            "xml.duplicate_id", f"XML ID '{raw}' appears more than once."
        )
    candidate = f"{prefix}{number}"
    suffix = 2
    while candidate in seen:
        candidate = f"{prefix}{number}-{suffix}"
        suffix += 1
    warnings.append(
        Diagnostic(
            severity="warning",
            code="xml.id_normalized",
            message=(
                f"Replaced missing or unsupported XML ID '{raw[:80]}' "
                f"with '{candidate}'."
            ),
        )
    )
    return candidate


def _xml_float(value: str, label: str) -> float:
    try:
        number = float(value)
    except ValueError as exc:
        raise _ImportProblem(
            "xml.number", f"{label.capitalize()} '{value[:100]}' is not a number."
        ) from exc
    if not math.isfinite(number):
        raise _ImportProblem(
            "xml.number_non_finite", f"{label.capitalize()} must be finite."
        )
    return number


def _reject_unsafe_xml(text: str) -> None:
    if _XML_TOKEN.search(text):
        raise _ImportProblem(
            "xml.dtd_forbidden",
            "DTD and entity declarations are not allowed in uploaded XML.",
        )


def _local_name(tag: str) -> str:
    if "}" in tag:
        return tag.rsplit("}", 1)[1]
    return tag.split(":", 1)[-1]


def _warn_ignored_xml_features(
    root: ET.Element, supported: set[str], warnings: _DiagnosticList
) -> None:
    unsupported = sorted(
        {
            _local_name(element.tag)
            for element in root.iter()
            if _local_name(element.tag) not in supported
        }
    )
    if unsupported:
        warnings.append(
            Diagnostic(
                severity="warning",
                code="xml.unsupported_features",
                message=(
                    "Ignored unsupported XML feature(s): "
                    f"{', '.join(unsupported[:12])}."
                ),
            )
        )


def _external_xml_warning(format_name: str) -> Diagnostic:
    return Diagnostic(
        severity="warning",
        code="xml.external_subset",
        message=(
            f"This {format_name} file has no graph-in-the-lab metadata. "
            "Imported scalar topology, labels, attributes and positions "
            "where available; richer format features may be omitted."
        ),
    )


def _inferred_warning(message: str) -> Diagnostic:
    return Diagnostic(
        severity="warning", code="graph.setting_inferred", message=message
    )
