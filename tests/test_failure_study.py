from copy import deepcopy
from typing import Any
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from backend.app import create_app

pytestmark = pytest.mark.anyio
ROUTE = "/api/experiments/failures/"
GRAPH: dict[str, Any] = {
    "name": "Two communities",
    "nodes": [{"id": str(i)} for i in range(8)],
    "edges": [
        {"id": a + b, "source": a, "target": b}
        for a, b in ("01", "02", "12", "13", "23", "34", "45", "46", "47", "56", "67")
    ],
    "attributes": {"measurement": -0.0, "source": "Übung · Bài tập"},
}


async def test_study_round_trip_in_an_empty_library(api_client: AsyncClient) -> None:
    created = (await api_client.post("/api/graphs", json=GRAPH)).json()
    path = "/api/graphs/" + created["id"]
    improved = deepcopy(GRAPH)
    improved["edges"].append({"id": "15", "source": "1", "target": "5"})
    assert (
        await api_client.put(path, json={"expected_revision": 1, "graph": improved})
    ).is_success
    design = {
        "sources": [{"id": created["id"], "revision": revision} for revision in (1, 2)],
        "target": "edge",
        "note": "Compare every link. Δ",
    }
    result = await api_client.post(ROUTE + "evaluate", json=design)
    assert result.status_code == 200, result.text
    data = result.json()
    a, b = data["snapshots"]
    assert a["report"]["splits"] == 1 and b["report"]["splits"] == 0
    assert a["report"]["baseline"]["reachable_pairs"] == 28
    case = next(row for row in a["report"]["cases"] if row["id"] == "34")
    assert case["metrics"] == dict(
        nodes=8, edges=10, components=2, largest=4, reachable_pairs=12
    )
    assert (await api_client.get(path)).json()["revision"] == 2
    assert (
        await api_client.post(ROUTE + "evaluate", json=design)
    ).content == result.content
    async with AsyncClient(
        transport=ASGITransport(app=create_app()), base_url="http://127.0.0.1"
    ) as clean:
        verified = await clean.post(
            ROUTE + "verify",
            content=result.content,
            headers={"content-type": "application/json"},
        )
        assert verified.status_code == 200, verified.text
        assert verified.content == result.content
        assert (await clean.get("/api/graphs")).json() == []
    for field in ("note", "graph", "case", "digest", "order"):
        tampered = deepcopy(data)
        first = tampered["snapshots"][0]
        if field == "note":
            tampered["note"] = "edited"
        elif field == "graph":
            first["graph"]["nodes"][0]["label"] = "edited"
        elif field == "case":
            first["report"]["cases"][0]["metrics"]["largest"] = 0
        elif field == "digest":
            first["report"]["result_sha256"] = "0" * 64
        else:
            tampered["snapshots"].reverse()
        response = await api_client.post(ROUTE + "verify", json=tampered)
        assert response.status_code == 400, (field, response.text)
    data["execute"] = "never accept extra fields"
    assert (await api_client.post(ROUTE + "verify", json=data)).status_code == 422


async def test_study_limits_and_missing_source(api_client: AsyncClient) -> None:
    ref = {"id": str(uuid4()), "revision": 1}
    for sources, status in (
        ([], 422),
        ([ref], 404),
        ([ref, ref], 400),
        ([ref] * 3, 422),
    ):
        res = await api_client.post(
            ROUTE + "evaluate", json={"sources": sources, "target": "node", "note": ""}
        )
        assert res.status_code == status


async def test_exact_study_size_limit(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    sources = []
    for name in ("First", "Second"):
        graph = dict(GRAPH, name=name, attributes={"notes": "Đ" * 8192})
        created = (await api_client.post("/api/graphs", json=graph)).json()
        sources.append({"id": created["id"], "revision": 1})
    design = {"target": "node", "sources": sources, "note": "Überprüfung"}
    result = await api_client.post(ROUTE + "evaluate", json=design)
    assert result.status_code == 200
    size = len(result.content)
    monkeypatch.setattr("backend.failure_study.MAX_STUDY_BYTES", size)
    assert (
        await api_client.post(ROUTE + "evaluate", json=design)
    ).content == result.content
    monkeypatch.setattr("backend.failure_study.MAX_STUDY_BYTES", size - 1)
    rejected = await api_client.post(ROUTE + "evaluate", json=design)
    assert rejected.status_code == 400
    assert "16 MiB" in rejected.json()["detail"]
