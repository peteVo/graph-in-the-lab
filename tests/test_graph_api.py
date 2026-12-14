import pytest
from httpx import AsyncClient

pytestmark = pytest.mark.anyio


async def test_graph_crud_and_round_trip(api_client: AsyncClient) -> None:
    payload = {
        "name": "  Weighted multigraph  ",
        "schema_version": 1,
        "settings": {"weighted": True, "multigraph": True, "allow_self_loops": True},
        "nodes": [
            {"id": "isolate", "label": "Isolated node"},
            {"id": "b", "attributes": {"rank": 4, "active": True}},
            {"id": "a", "attributes": {"group": "α", "missing": None}},
        ],
        "edges": [
            {"id": "e2", "source": "a", "target": "b", "weight": 0},
            {"id": "loop", "source": "a", "target": "a", "weight": 1e20},
            {"id": "e1", "source": "b", "target": "a", "weight": -0.5},
        ],
        "positions": {"b": {"x": 2, "y": -3}, "a": {"x": 0, "y": 1}},
        "attributes": {"z": "study", "a": False},
    }

    creation = await api_client.post("/api/graphs", json=payload)
    assert creation.status_code == 201
    initial = creation.json()
    endpoint = creation.headers["location"]
    assert endpoint == f"/api/graphs/{initial['id']}"
    assert initial["revision"] == 1
    graph = initial["graph"]
    assert graph["name"] == "Weighted multigraph"
    assert graph["schema_version"] == 1
    assert [node["id"] for node in graph["nodes"]] == ["a", "b", "isolate"]
    assert graph["nodes"][0]["attributes"] == {"group": "α", "missing": None}
    assert graph["nodes"][1]["attributes"]["active"] is True
    assert graph["nodes"][1]["attributes"]["rank"] == 4
    assert [edge["id"] for edge in graph["edges"]] == ["e1", "e2", "loop"]
    assert graph["edges"][0]["source"] == "a"
    assert graph["edges"][0]["target"] == "b"
    assert [edge["weight"] for edge in graph["edges"]] == [-0.5, 0, 1e20]
    assert list(graph["attributes"]) == ["a", "z"]
    assert list(graph["positions"]) == ["a", "b"]

    head = await api_client.get(endpoint)
    assert head.json() == initial
    replacement = await api_client.put(
        endpoint, json={"expected_revision": 1, "graph": {**graph, "name": "Revised"}}
    )
    assert replacement.status_code == 200
    assert replacement.json()["revision"] == 2
    assert replacement.json()["graph"] == {**graph, "name": "Revised"}
    assert (await api_client.get(endpoint)).json() == replacement.json()
    old_revision = await api_client.get(f"{endpoint}/revisions/1")
    assert old_revision.json() == initial

    history = await api_client.get(f"{endpoint}/revisions")
    summaries = [
        {"id": initial["id"], "name": "Weighted multigraph", "revision": 1},
        {"id": initial["id"], "name": "Revised", "revision": 2},
    ]
    assert history.json() == summaries
    assert (await api_client.get("/api/graphs")).json() == summaries[-1:]

    stale_update = await api_client.put(
        endpoint, json={"expected_revision": 1, "graph": graph}
    )
    assert stale_update.status_code == 409
    assert "current revision is 2" in stale_update.json()["detail"]
    assert (
        await api_client.delete(f"{endpoint}?expected_revision=1")
    ).status_code == 409

    deletion = await api_client.delete(f"{endpoint}?expected_revision=2")
    assert deletion.status_code == 204
    assert deletion.content == b""
    assert (await api_client.get(endpoint)).status_code == 404
    assert (await api_client.get("/api/graphs")).json() == []
    assert (await api_client.get(f"{endpoint}/revisions/1")).json() == initial
    assert (await api_client.get(f"{endpoint}/revisions")).json() == summaries


@pytest.mark.parametrize(
    ("content", "error"),
    [
        (b'{"name": ', "json_invalid"),
        (b'{"name": "bad", "attributes": {"heavy": 1e999}}', "finite_number"),
        (
            b'{"name": "bad", "attributes": {"\\ud800": null}}',
            "string_unicode",
        ),
        (b'{"name": "bad", "nodes": [{"id": "a"}, {"id": "a"}]}', "value_error"),
    ],
)
async def test_validation_errors_return_safe_json(
    api_client: AsyncClient, content: bytes, error: str
) -> None:
    response = await api_client.post(
        "/api/graphs", content=content, headers={"content-type": "application/json"}
    )
    assert response.status_code == 422
    details = response.json()["detail"]
    assert any(issue["type"] == error for issue in details)
    assert all(set(issue) == {"loc", "msg", "type"} for issue in details)
    assert (await api_client.get("/api/graphs")).json() == []
