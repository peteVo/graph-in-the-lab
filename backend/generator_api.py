from fastapi import APIRouter

from backend.generators import GeneratorRequest, generate_graph
from backend.graph import Graph

router = APIRouter(prefix="/api/generators", tags=["generators"])


@router.post("/preview", operation_id="previewGenerator")
def preview_generator(model: GeneratorRequest) -> Graph:
    return generate_graph(model)
