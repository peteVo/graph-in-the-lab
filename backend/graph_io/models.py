from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from backend.graph import Edge, Graph, Node

ImportFormat = Literal["json", "graphml", "gexf", "csv", "edge_list", "adjacency_list"]
ExportFormat = ImportFormat
DuplicatePolicy = Literal["error", "skip", "allow_parallel"]
EncodingName = Literal[
    "utf-8",
    "utf-8-sig",
    "utf-16",
    "utf-16-le",
    "utf-16-be",
    "latin-1",
    "cp1252",
    "ascii",
]
Delimiter = Literal[",", "\t", ";", "|"]
Severity = Literal["error", "warning", "info"]
ColumnName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=128),
]
AttributeName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=128),
]


class GraphIOModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)


class CsvColumnMapping(GraphIOModel):
    """Column names for an edge CSV and its optional companion node CSV."""

    source: ColumnName = "source"
    target: ColumnName = "target"
    edge_id: ColumnName | None = "edge_id"
    weight: ColumnName | None = "weight"
    node_id: ColumnName = "id"
    node_label: ColumnName | None = "label"
    node_label_present: ColumnName | None = "label_present"
    node_position_x: ColumnName | None = "x"
    node_position_y: ColumnName | None = "y"
    node_attributes_json: ColumnName | None = "attributes"
    edge_attributes_json: ColumnName | None = "attributes"
    node_attributes: dict[AttributeName, ColumnName] = Field(
        default_factory=dict, max_length=64
    )
    edge_attributes: dict[AttributeName, ColumnName] = Field(
        default_factory=dict, max_length=64
    )


class ImportRequest(GraphIOModel):
    """Validated, OpenAPI-friendly choices for an import operation."""

    format: ImportFormat
    encoding: EncodingName = "utf-8-sig"
    duplicate_policy: DuplicatePolicy = "error"
    graph_name: str = Field(default="Imported graph", min_length=1, max_length=120)
    directed: bool = False
    weighted: bool | None = None
    multigraph: bool = False
    allow_self_loops: bool = False
    weight_unit: str | None = Field(default=None, max_length=128)
    delimiter: Delimiter = ","
    csv: CsvColumnMapping = Field(default_factory=CsvColumnMapping)


class Diagnostic(GraphIOModel):
    severity: Severity
    code: str = Field(min_length=1, max_length=80)
    message: str = Field(min_length=1, max_length=2000)
    record: int | None = Field(default=None, ge=1)
    line: int | None = Field(default=None, ge=1)


class ImportResult(GraphIOModel):
    format: ImportFormat
    graph: Graph | None = None
    diagnostics: list[Diagnostic] = Field(default_factory=list, max_length=1000)
    bytes_received: int = Field(default=0, ge=0)

    @property
    def ok(self) -> bool:
        return self.graph is not None and not any(
            item.severity == "error" for item in self.diagnostics
        )


class PreviewOptions(GraphIOModel):
    limit: Annotated[int, Field(ge=0, le=100)] = 20


class ImportPreview(GraphIOModel):
    format: ImportFormat
    ok: bool
    node_count: int = Field(ge=0)
    edge_count: int = Field(ge=0)
    directed: bool | None = None
    weighted: bool | None = None
    multigraph: bool | None = None
    nodes: list[Node] = Field(default_factory=list, max_length=100)
    edges: list[Edge] = Field(default_factory=list, max_length=100)
    nodes_truncated: bool = False
    edges_truncated: bool = False
    diagnostics: list[Diagnostic] = Field(default_factory=list, max_length=1000)


class ExportOptions(GraphIOModel):
    delimiter: Delimiter = ","


class ExportDocument(GraphIOModel):
    """Text export plus an optional companion file, ready for API responses."""

    format: ExportFormat
    filename: str
    media_type: str
    text: str
    companion_filename: str | None = None
    companion_media_type: str | None = None
    companion_text: str | None = None
    warnings: list[Diagnostic] = Field(default_factory=list, max_length=1000)
