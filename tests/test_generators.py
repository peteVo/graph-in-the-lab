import json
from math import comb, sqrt
from platform import python_version
from statistics import mean

import pytest
from httpx import AsyncClient
from pydantic import TypeAdapter, ValidationError

from backend.generators import GeneratorRequest, generate_graph
from backend.graph import Graph

request_adapter = TypeAdapter(GeneratorRequest)


def build(fields: dict[str, object]) -> Graph:
    return generate_graph(request_adapter.validate_python(fields))


@pytest.mark.parametrize(
    ("fields", "expected"),
    [
        (
            {"kind": "erdos-renyi-probability", "n": 5, "p": 0.35},
            [(1, 3), (2, 3), (2, 5)],
        ),
        (
            {"kind": "erdos-renyi-edges", "n": 5, "m": 4},
            [(1, 3), (2, 3), (2, 5), (4, 5)],
        ),
        (
            {"kind": "barabasi-albert", "n": 6, "m": 2},
            [(1, 2), (1, 3), (1, 4), (1, 5), (2, 4), (2, 6), (3, 5), (5, 6)],
        ),
        (
            {"kind": "watts-strogatz", "n": 6, "k": 2, "p": 0.5},
            [(1, 3), (1, 6), (2, 3), (2, 5), (3, 4), (4, 5)],
        ),
        (
            {
                "kind": "stochastic-block",
                "sizes": [3, 2],
                "probabilities": [[0.6, 0.1], [0.1, 0.4]],
            },
            [(1, 2), (1, 3), (1, 4)],
        ),
    ],
)
def test_seeded_generators_have_stable_golden_edges(
    fields: dict[str, object], expected: list[tuple[int, int]]
) -> None:
    fields = {**fields, "seed": 172}
    graph = build(fields)
    assert [
        (int(edge.source[1:]), int(edge.target[1:])) for edge in graph.edges
    ] == expected
    assert graph.model_dump_json() == build(fields).model_dump_json()
    assert graph.attributes["generator"] == fields["kind"]
    parameters = graph.attributes["generator_parameters"]
    assert isinstance(parameters, str)
    assert json.loads(parameters) == {
        key: value for key, value in fields.items() if key != "kind"
    }
    assert graph.attributes["generator_seed"] == 172
    assert graph.attributes["generator_networkx"] == "3.6.1"
    assert graph.attributes["generator_python"] == python_version()
    assert len({edge.id for edge in graph.edges}) == len(graph.edges)
    assert all(edge.source < edge.target for edge in graph.edges)


@pytest.mark.parametrize(
    ("fields", "nodes", "edges"),
    [
        ({"kind": "erdos-renyi-probability", "n": 0, "p": 0.5}, 0, 0),
        ({"kind": "erdos-renyi-probability", "n": 4, "p": 0}, 4, 0),
        ({"kind": "erdos-renyi-probability", "n": 4, "p": 1}, 4, 6),
        ({"kind": "erdos-renyi-edges", "n": 1, "m": 0}, 1, 0),
        ({"kind": "grid", "rows": 2, "columns": 3}, 6, 7),
        ({"kind": "tree", "branching": 3, "depth": 2}, 13, 12),
        ({"kind": "tree", "branching": 1, "depth": 0}, 1, 0),
        ({"kind": "complete", "n": 8}, 8, 28),
        ({"kind": "barabasi-albert", "n": 15, "m": 3}, 15, 36),
        ({"kind": "watts-strogatz", "n": 8, "k": 4, "p": 1}, 8, 16),
    ],
)
def test_counts_for_deterministic_families_and_boundaries(
    fields: dict[str, object], nodes: int, edges: int
) -> None:
    graph = build(fields)
    assert len(graph.nodes) == nodes
    assert len(graph.edges) == edges
    assert graph.settings.model_dump() == {
        "directed": False,
        "weighted": False,
        "multigraph": False,
        "allow_self_loops": False,
        "weight_unit": None,
    }


def test_grid_positions_are_rectangular_with_open_boundaries() -> None:
    graph = build({"kind": "grid", "rows": 2, "columns": 3})
    assert [(position.x, position.y) for position in graph.positions.values()] == [
        (0, 0),
        (1, 0),
        (2, 0),
        (0, -1),
        (1, -1),
        (2, -1),
    ]
    for edge in graph.edges:
        start, end = graph.positions[edge.source], graph.positions[edge.target]
        assert abs(start.x - end.x) + abs(start.y - end.y) == 1


def test_block_model_includes_assignments_and_boundary_probabilities() -> None:
    graph = build(
        {
            "kind": "stochastic-block",
            "sizes": [3, 4],
            "probabilities": [[1, 0], [0, 1]],
            "seed": 7,
        }
    )
    blocks = {node.id: node.attributes["block"] for node in graph.nodes}
    assert list(blocks.values()) == [1, 1, 1, 2, 2, 2, 2]
    assert len(graph.edges) == comb(3, 2) + comb(4, 2)
    assert all(blocks[edge.source] == blocks[edge.target] for edge in graph.edges)


def test_gnp_empirical_density_and_mean_degree_across_independent_seeds() -> None:
    n, p, repetitions = 32, 0.25, 80
    opportunities = comb(n, 2) * repetitions
    graphs = [
        build({"kind": "erdos-renyi-probability", "n": n, "p": p, "seed": seed})
        for seed in range(repetitions)
    ]
    counts = [len(graph.edges) for graph in graphs]
    # Six binomial standard deviations of the aggregate edge fraction.
    density_tolerance = 6 * sqrt(p * (1 - p) / opportunities)
    assert sum(counts) / opportunities == pytest.approx(p, abs=density_tolerance)
    first_node_degrees = [
        sum(edge.source == "n0001" or edge.target == "n0001" for edge in graph.edges)
        for graph in graphs
    ]
    degree_tolerance = 6 * sqrt((n - 1) * p * (1 - p) / repetitions)
    assert mean(first_node_degrees) == pytest.approx((n - 1) * p, abs=degree_tolerance)
    assert len(set(counts)) > 1


@pytest.mark.parametrize(
    ("fields", "message"),
    [
        (
            {"kind": "erdos-renyi-probability", "n": 5, "p": 1.1},
            "less than or equal to 1",
        ),
        ({"kind": "erdos-renyi-edges", "n": 4, "m": 7}, "at most 6 edges"),
        ({"kind": "barabasi-albert", "n": 4, "m": 4}, "Attachments"),
        ({"kind": "watts-strogatz", "n": 8, "k": 3, "p": 0.1}, "must be even"),
        ({"kind": "grid", "rows": 20, "columns": 31}, "at most 600 nodes"),
        ({"kind": "tree", "branching": 3, "depth": 6}, "at most 600 nodes"),
        ({"kind": "complete", "n": 601}, "less than or equal to 600"),
        (
            {
                "kind": "stochastic-block",
                "sizes": [3, 2],
                "probabilities": [[0.1, 0.3], [0.2, 0.1]],
            },
            "must be symmetric",
        ),
        (
            {
                "kind": "stochastic-block",
                "sizes": [3, 2],
                "probabilities": [[0.1], [0.2]],
            },
            "one row",
        ),
    ],
)
def test_invalid_generator_parameters_return_actionable_errors(
    fields: dict[str, object], message: str
) -> None:
    with pytest.raises(ValidationError, match=message):
        build(fields)


@pytest.mark.anyio
async def test_preview_is_reproducible_without_saving_graphs(
    api_client: AsyncClient,
) -> None:
    request = {"kind": "erdos-renyi-edges", "n": 10, "m": 12, "seed": 42}
    first = await api_client.post("/api/generators/preview", json=request)
    second = await api_client.post("/api/generators/preview", json=request)
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert len(first.json()["nodes"]) == 10
    assert len(first.json()["edges"]) == 12
    assert (await api_client.get("/api/graphs")).json() == []
    error = await api_client.post("/api/generators/preview", json={**request, "m": 88})
    assert error.status_code == 422
    assert "at most 45 edges" in error.json()["detail"][0]["msg"]


@pytest.mark.anyio
async def test_custom_preview_preserves_graph_attributes(
    api_client: AsyncClient,
) -> None:
    response = await api_client.post(
        "/api/generators/preview",
        json={
            "kind": "custom",
            "graph": {
                "name": "Custom signed circuit",
                "settings": {
                    "directed": True,
                    "weighted": True,
                    "allow_self_loops": True,
                },
                "nodes": [{"id": "b"}, {"id": "a", "attributes": {"active": False}}],
                "edges": [{"id": "loop", "source": "a", "target": "a", "weight": -10}],
                "positions": {"a": {"x": 4, "y": -3}},
            },
        },
    )
    assert response.status_code == 200
    graph = response.json()
    assert graph["settings"]["directed"] is True
    assert [node["id"] for node in graph["nodes"]] == ["a", "b"]
    assert graph["nodes"][0]["attributes"]["active"] is False
    assert graph["edges"][0]["weight"] == -10
    assert graph["positions"]["a"] == {"x": 4, "y": -3}
