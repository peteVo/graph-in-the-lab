from base64 import b64decode

from fastapi import APIRouter
from pydantic import Field

from backend.graph import Graph
from backend.graph_io import (
    MAX_IMPORT_BYTES,
    Diagnostic,
    ExportDocument,
    ExportFormat,
    ExportOptions,
    ImportPreview,
    ImportRequest,
    ImportResult,
    export_graph,
    parse_graph,
    preview_graph,
)
from backend.graph_io.models import GraphIOModel

router = APIRouter(prefix="/api/graph-io", tags=["graph files"])
MAX_ENCODED_BYTES = 4 * ((MAX_IMPORT_BYTES + 2) // 3)
MAX_PREVIEW_REQUEST_BYTES = 32 * 1024 * 1024


class GraphFile(GraphIOModel):
    content: str = Field(max_length=MAX_ENCODED_BYTES)
    base64: bool = False

    def decode(self) -> str | bytes:
        if self.base64:
            return b64decode(self.content, validate=True)
        return self.content


class PreviewGraphFile(GraphIOModel):
    options: ImportRequest
    data: GraphFile
    nodes: GraphFile | None = None


class GraphFilePreview(GraphIOModel):
    graph: Graph | None
    preview: ImportPreview


class ExportGraphFile(GraphIOModel):
    graph: Graph
    format: ExportFormat
    options: ExportOptions = Field(default_factory=ExportOptions)


@router.post(
    "/preview",
    operation_id="previewGraphFile",
    max_body_size=MAX_PREVIEW_REQUEST_BYTES,
)
def preview_graph_file(request: PreviewGraphFile) -> GraphFilePreview:
    try:
        data = request.data.decode()
        nodes = request.nodes.decode() if request.nodes else None
    except ValueError:
        result = ImportResult(
            format=request.options.format,
            diagnostics=[
                Diagnostic(
                    severity="error",
                    code="input.invalid_base64",
                    message="The file could not be decoded. Select it again.",
                )
            ],
        )
    else:
        result = parse_graph(data, request.options, node_data=nodes)
    return GraphFilePreview(
        graph=result.graph if result.ok else None, preview=preview_graph(result)
    )


@router.post("/export", operation_id="exportGraphFile")
def export_graph_file(request: ExportGraphFile) -> ExportDocument:
    return export_graph(request.graph, request.format, request.options)
