import asyncio
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from backend import layout_api
from backend.app import create_app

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
    assert float(first.headers["server-timing"].removeprefix("worker;dur=")) > 0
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


async def test_cancel_only_matching_layout_reaps_child_and_allows_retry() -> None:
    app = create_app()
    worker = app.state.layouts
    job = uuid4()
    path = "/api/layouts/preview"
    spec = {
        "graph": {"name": "Busy", "nodes": [{"id": f"n{i}"} for i in range(300)]},
        "method": "force_directed",
    }
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://127.0.0.1"
    ) as api:
        running = asyncio.create_task(api.post(f"{path}?job={job}", json=spec))
        async with asyncio.timeout(5):
            while worker.process is None:
                await asyncio.sleep(0.005)
        process = worker.process
        assert (await api.delete(f"{path}/{uuid4()}")).json() is False
        assert (await api.post(path, json=spec)).status_code == 409
        assert (await api.get("/api/health")).json() == {"status": "ok"}
        assert (await api.delete(f"{path}/{job}")).json() is True
        result = await running
        assert result.status_code == 409 and "cancelled" in result.json()["detail"]
        assert process.poll() is not None
        assert worker.process is None
        assert (await api.get("/api/graphs")).json() == []
        assert (await api.post(path, json={**spec, "method": "grid"})).is_success


async def test_layout_timeout_and_body_budget(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = "/api/layouts/preview"
    spec = {"graph": {"name": "Timeout"}, "method": "grid"}
    with monkeypatch.context() as patch:
        patch.setattr(layout_api, "TIMEOUT_SECONDS", 0.001)
        assert (await api_client.post(path, json=spec)).status_code == 504
    assert (await api_client.post(path, json=spec)).is_success
    oversized = await api_client.post(
        path,
        content=b" " * (layout_api.MAX_LAYOUT_BYTES + 1),
        headers={"content-type": "application/json"},
    )
    assert oversized.status_code == 413
