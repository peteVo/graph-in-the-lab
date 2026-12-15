import pytest
from httpx import AsyncClient

pytestmark = pytest.mark.anyio


async def test_compute_metrics_for_analytical_fixture(api_client: AsyncClient) -> None:
    graph = {
        "name": "Three-node path",
        "nodes": [{"id": node} for node in "abc"],
        "edges": [
            {"id": "ab", "source": "a", "target": "b"},
            {"id": "bc", "source": "b", "target": "c"},
        ],
    }
    result = await api_client.post("/api/analytics/preview", json={"graph": graph})
    assert result.status_code == 200
    assert result.json()["paths"]["diameter"] == 2
    assert result.json()["nodes"][1]["betweenness"] == 1
    assert result.json()["degree_distribution"]["total"] == [
        {"degree": 1, "nodes": 2},
        {"degree": 2, "nodes": 1},
    ]
    assert (await api_client.get("/api/graphs")).json() == []


async def test_reject_invalid_analytics_requests(api_client: AsyncClient) -> None:
    path = "/api/analytics/preview"
    result = await api_client.post(
        path,
        json={
            "graph": {"name": "No weights"},
            "path_mode": "distance",
        },
    )
    assert result.status_code == 400
    assert "requires a weighted graph" in result.json()["detail"]
    malformed = await api_client.post(
        path,
        json={
            "graph": {"name": "Invalid mode"},
            "path_mode": "invalid",
        },
    )
    assert malformed.status_code == 422
