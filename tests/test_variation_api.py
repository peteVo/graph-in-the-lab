from pathlib import Path
from uuid import uuid4

import pytest
from httpx import AsyncClient

from backend.app import create_app
from backend.graph import Graph
from backend.project_models import graph_digest
from tests.loopback import TestClient

pytestmark = pytest.mark.anyio
REPAIRS = "/api/experiments/failures/repairs"
NESTED = "/api/experiments/nested"


async def test_damage_is_pinned_to_a_saved_revision(api_client: AsyncClient) -> None:
    graph = Graph.model_validate(
        {
            "name": "Disruption",
            "nodes": [{"id": node} for node in "abcd"],
            "edges": [
                {"id": pair, "source": pair[0], "target": pair[1]}
                for pair in ("ab", "bc", "cd")
            ],
        }
    )
    first = (await api_client.post("/api/graphs", json=graph.model_dump())).json()
    path = "/api/graphs/" + first["id"]
    design = {
        "source": {"id": first["id"], "revision": 1},
        "damage": ["bc", "ab"],
        "seed": 100,
        "draws": 5,
    }
    one = await api_client.post(REPAIRS, json=design)
    assert one.status_code == 200, one.text
    result = one.json()
    assert result["graph_sha256"] == graph_digest(graph)
    assert result["design"] == design
    assert [s["reachable_pairs"] for s in result["damage"]["states"]] == [6, 2, 1]
    assert result["reverse_repair"]["order"] == ["ab", "bc"]
    assert result["degree_repair"]["order"] == ["bc", "ab"]
    assert result["whole_area_reverse"] < result["whole_area_degree"]
    edited = await api_client.put(
        path, json={"expected_revision": 1, "graph": {"name": "Empty"}}
    )
    assert edited.is_success
    assert (await api_client.post(REPAIRS, json=design)).content == one.content
    invalid: list[tuple[dict[str, object], int]] = [
        ({"damage": ["ab", "ab"]}, 400),
        ({"draws": 101}, 422),
        ({"source": {"id": str(uuid4()), "revision": 1}}, 404),
        ({"source": {"id": first["id"], "revision": 2}}, 400),
    ]
    for changes, status in invalid:
        assert (
            await api_client.post(REPAIRS, json={**design, **changes})
        ).status_code == status
    assert (await api_client.get(path)).json() == edited.json()


def test_nested_endpoint_is_deterministic_without_library_writes(
    tmp_path: Path,
) -> None:
    with TestClient(create_app(tmp_path / "nested.db")) as api_client:
        design = {
            "family": "ws",
            "nodes": 20,
            "networks": 4,
            "repetitions": 3,
            "removals": 8,
            "seed": 12,
        }
        first = api_client.post(NESTED, json=design)
        assert first.status_code == 200, first.text
        data = first.json()
        assert data["design"] == design
        assert len(data["networks"]) == 4
        assert all(len(n["outcomes"]) == 3 for n in data["networks"])
        assert (api_client.post(NESTED, json=design)).content == first.content
        for changes in (
            {"removals": 20},
            {"networks": 13},
            {"repetitions": 17},
            {"family": "unknown"},
        ):
            assert (
                api_client.post(NESTED, json={**design, **changes})
            ).status_code == 422
        assert (api_client.get("/api/graphs")).json() == []
        assert (api_client.get("/api/experiments")).json() == []
