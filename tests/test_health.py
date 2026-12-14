import pytest
from httpx import AsyncClient


@pytest.mark.anyio
async def test_health_returns_json_status(api_client: AsyncClient) -> None:
    response = await api_client.get("/api/health")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {"status": "ok"}
