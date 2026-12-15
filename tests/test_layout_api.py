import pytest
from httpx import AsyncClient

pytestmark = pytest.mark.anyio


async def test_layout_preview_is_repeatable_and_keeps_graphs_unsaved(
    api_client: AsyncClient,
) -> None:
    request = {
        "graph": {
            "name": "Small graph",
            "nodes": [{"id": "a"}, {"id": "b"}],
            "edges": [{"id": "ab", "source": "a", "target": "b"}],
        },
        "method": "force_directed",
        "seed": 123,
    }
    first = await api_client.post("/api/layouts/preview", json=request)
    repeat = await api_client.post("/api/layouts/preview", json=request)
    assert first.status_code == repeat.status_code == 200
    assert first.json() == repeat.json()
    assert set(first.json()["positions"]) == {"a", "b"}
    assert first.json()["seed"] == 123
    assert (await api_client.get("/api/graphs")).json() == []


async def test_layout_api_explains_the_method_limit(api_client: AsyncClient) -> None:
    graph = {"name": "Too large", "nodes": [{"id": f"n{i}"} for i in range(301)]}
    response = await api_client.post(
        "/api/layouts/preview", json={"graph": graph, "method": "force_directed"}
    )
    assert response.status_code == 400
    assert "300 nodes" in response.json()["detail"]
