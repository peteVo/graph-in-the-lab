from base64 import b64encode

import pytest
from httpx import AsyncClient

from backend.graph_io_api import MAX_PREVIEW_REQUEST_BYTES

pytestmark = pytest.mark.anyio


def encoded(text: str, encoding: str) -> dict[str, str | bool]:
    return {"content": b64encode(text.encode(encoding)).decode("ascii"), "base64": True}


async def test_csv_file_preview_preserves_encoding_and_mapped_data(
    api_client: AsyncClient,
) -> None:
    response = await api_client.post(
        "/api/graph-io/preview",
        json={
            "options": {
                "format": "csv",
                "encoding": "cp1252",
                "delimiter": ";",
                "graph_name": "Weighted records",
                "directed": True,
                "csv": {"source": "Von", "target": "Nach", "weight": "Last"},
            },
            "data": encoded("Von;Nach;Last\nalpha;beta;2.5\n", "cp1252"),
            "nodes": encoded(
                "id;label;x;y\nalpha;Müller;1;2\nbeta;Béta;3;4\n", "cp1252"
            ),
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["preview"]["ok"] is True
    assert result["preview"]["node_count"] == 2
    assert result["preview"]["edge_count"] == 1
    assert result["graph"]["settings"]["directed"] is True
    assert result["graph"]["nodes"][0]["label"] == "Müller"
    assert result["graph"]["nodes"][1]["label"] == "Béta"
    assert result["graph"]["positions"]["alpha"] == {"x": 1, "y": 2}
    assert result["graph"]["edges"][0]["weight"] == 2.5
    assert (await api_client.get("/api/graphs")).json() == []


async def test_file_preview_returns_a_diagnostic_for_invalid_base64(
    api_client: AsyncClient,
) -> None:
    response = await api_client.post(
        "/api/graph-io/preview",
        json={"options": {"format": "json"}, "data": {"content": "?", "base64": True}},
    )
    assert response.status_code == 200
    assert response.json()["graph"] is None
    assert (
        response.json()["preview"]["diagnostics"][0]["code"] == "input.invalid_base64"
    )


async def test_file_preview_bounds_the_http_body(api_client: AsyncClient) -> None:
    response = await api_client.post(
        "/api/graph-io/preview",
        headers={
            "content-length": str(MAX_PREVIEW_REQUEST_BYTES + 1),
            "content-type": "application/json",
        },
        content=b"{}",
    )
    assert response.status_code == 413


@pytest.mark.parametrize("format", ["json", "graphml", "gexf"])
async def test_supported_file_exports_round_trip_through_the_api(
    api_client: AsyncClient, format: str
) -> None:
    graph = {
        "name": "Field notes",
        "settings": {"weighted": True, "multigraph": True, "allow_self_loops": True},
        "attributes": {"estimated": False, "comment": "α-β"},
        "nodes": [{"id": "a", "label": "Site α"}, {"id": "b"}],
        "edges": [
            {"id": "loop", "source": "a", "target": "a", "weight": 0},
            {"id": "e1", "source": "a", "target": "b", "weight": -2},
            {"id": "e2", "source": "a", "target": "b", "weight": 3},
        ],
        "positions": {"a": {"x": 0.125, "y": -3}},
    }
    initial = await api_client.post("/api/graphs", json=graph)
    assert initial.status_code == 201
    saved = initial.json()["graph"]
    exported = await api_client.post(
        "/api/graph-io/export", json={"format": format, "graph": saved}
    )
    assert exported.status_code == 200

    media_type, document = exported.json()["media_type"], exported.json()["text"]
    assert media_type.startswith("application/")
    reimported = await api_client.post(
        "/api/graph-io/preview",
        json={"options": {"format": format}, "data": {"content": document}},
    )
    assert reimported.status_code == 200
    assert reimported.json()["preview"]["ok"] is True
    assert reimported.json()["graph"] == saved
