from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import pytest
from httpx import ASGITransport, AsyncClient

from backend.app import create_app

pytestmark = pytest.mark.anyio


@pytest.mark.parametrize(
    "headers",
    [
        {"host": "outside.invalid"},
        {"host": "localhost.outside.invalid"},
        {"origin": "http://127.0.0.1:7777"},
        {"origin": "null"},
        {"origin": "https://outside.invalid"},
        {"referer": "http://127.0.0.1.outside.invalid/"},
        {"sec-fetch-site": "cross-site"},
        {"sec-fetch-site": "same-site"},
    ],
)
async def test_untrusted_web_context_has_no_access(
    api_client: AsyncClient, headers: dict[str, str]
) -> None:
    for method in ("GET", "POST", "OPTIONS"):
        response = await api_client.request(
            method, "/api/graphs", headers=headers, json={"name": "Unwanted"}
        )
        assert response.status_code == 403
        assert "access-control-allow-origin" not in response.headers
    assert (await api_client.get("/api/graphs")).json() == []


async def test_local_api_policy(api_client: AsyncClient) -> None:
    response = await api_client.get(
        "/api/health",
        headers={"origin": "http://127.0.0.1", "sec-fetch-site": "same-origin"},
    )
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["cross-origin-resource-policy"] == "same-origin"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    repeated = await api_client.get(
        "/api/graphs",
        headers=[("origin", "http://127.0.0.1"), ("origin", "null")],
    )
    assert repeated.status_code == 403
    transport = ASGITransport(app=create_app(), client=("192.0.2.1", 8765))
    async with AsyncClient(transport=transport, base_url="http://localhost") as remote:
        assert (await remote.get("/api/graphs")).status_code == 403


async def test_reject_binary_and_executable_imports(tmp_path: Path) -> None:
    app = create_app(tmp_path / "test.sqlite3")
    async with (
        app.router.lifespan_context(app),
        AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://127.0.0.1",
        ) as api_client,
    ):
        await check_imports(api_client)


async def check_imports(api_client: AsyncClient) -> None:
    archive = BytesIO()
    with ZipFile(archive, "w") as bundle:
        bundle.writestr("../outside.json", "{}")
    for content in [archive.getvalue(), b"\x80\x04N.", b'{"cells":[],"nbformat":4}']:
        result = await api_client.post(
            "/api/projects/import",
            content=content,
            headers={"content-type": "application/json"},
        )
        assert result.status_code in {400, 422}
    assert (await api_client.get("/api/graphs")).json() == []
    oversized = await api_client.post(
        "/api/projects/import",
        content=b"{}",
        headers={
            "content-type": "application/json",
            "content-length": str(32 * 2**20 + 1),
        },
    )
    assert oversized.status_code == 413


@pytest.mark.parametrize("kind", ["graphml", "gexf"])
async def test_xml_declarations_blocked_before_parsing(
    api_client: AsyncClient, kind: str
) -> None:
    response = await api_client.post(
        "/api/graph-io/preview",
        json={
            "options": {"format": kind},
            "data": {
                "content": '<!DOCTYPE graph [<!ENTITY x "value">]><graph>&x;</graph>'
            },
        },
    )
    assert response.json()["graph"] is None
    assert response.json()["preview"]["diagnostics"][0]["code"] == "xml.dtd_forbidden"
