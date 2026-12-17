from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app import create_app
from backend.biology.interactions import (
    InteractionAnalysis,
    InteractionFilters,
    InteractionRequest,
    analyze_interactions,
)
from backend.biology.models import BiologyQuery, Source, SourceError
from backend.biology.service import BiologyService
from backend.graph import Edge, Graph, Position
from backend.project_models import graph_digest


def fixture(source: Source = "string") -> Graph:
    return BiologyService().preview(BiologyQuery(source=source, taxon="10090")).graph


def analyze(graph: Graph, **filters: Any) -> InteractionAnalysis:
    return analyze_interactions(
        InteractionRequest(graph=graph, filters=InteractionFilters(**filters))
    )


def test_teaching_partition_and_exact_tail() -> None:
    graph = fixture()
    before = graph_digest(graph)
    result = analyze(graph, minimum=0.7)
    assert graph_digest(graph) == before == result.input_sha256
    assert len(result.graph.edges) == 10
    assert result.partition.groups == [
        [f"demo.{i}" for i in range(start, start + 4)] for start in [0, 4]
    ]
    assert [m.id for m in result.members if m.neighbors == 3] == [
        "demo.0",
        "demo.2",
        "demo.4",
        "demo.6",
    ]
    assert len(result.enrichment) == 4
    for test in result.enrichment:
        assert test.background_size == 8 and test.background_matches == 4
        if test.overlap == 4:
            assert test.p == pytest.approx(1 / 70)
            assert test.adjusted_p == pytest.approx(4 / 70)
        else:
            assert test.overlap == 0 and test.p == test.adjusted_p == 1
    assert sum(t.overlap for t in result.enrichment) == 8
    graph.nodes.reverse()
    graph.edges.reverse()
    assert analyze(graph, minimum=0.7) == result


def test_neighborhood_after_filter_and_fixed_background() -> None:
    graph = fixture()
    graph.positions = {"demo.0": Position(x=0, y=0), "demo.4": Position(x=1, y=1)}
    result = analyze(graph, minimum=0.7, focus="demo.1")
    assert [m.distance for m in result.members] == [1, 0, 1]
    assert len(result.graph.edges) == 3 and list(result.graph.positions) == ["demo.0"]
    assert result.enrichment[0].background_size == 8
    assert result.enrichment[0].p == pytest.approx(4 / 56)
    assert len(analyze(graph, focus="demo.3", hops=2, minimum=0.7).members) == 4
    isolated = analyze(graph, minimum=1, focus="demo.3")
    assert len(isolated.members) == 1 and isolated.members[0].neighbors == 0
    assert isolated.partition.modularity is None
    assert (
        isolated.graph.attributes["source_digest"] == graph.attributes["source_digest"]
    )
    assert not analyze(result.graph).enrichment


def test_channels_and_invalid_parameters() -> None:
    graph = fixture()
    graph.edges[0].attributes["evidence"] = "experiment, text mining"
    assert len(analyze(graph, minimum=0.9, evidence="experiment").graph.edges) == 6
    assert len(analyze(graph, evidence="text mining").graph.edges) == 1
    invalid_filters: list[dict[str, object]] = [
        {"evidence": "text"},
        {"focus": "demo.9"},
        {"minimum": 1.1},
        {"hops": 3},
    ]
    for invalid in invalid_filters:
        with pytest.raises((ValidationError, SourceError)):
            analyze(graph, **invalid)
    for score in [None, "0.5", True, -0.5, 1.1]:
        graph.edges[0].attributes["confidence"] = score
        with pytest.raises(SourceError, match="confidence"):
            analyze(graph)


def test_physical_only_duplicate_records_and_loops() -> None:
    graph = fixture("biogrid")
    graph.settings.multigraph = graph.settings.allow_self_loops = True
    edge = graph.edges[0]
    graph.edges.extend(
        [
            edge.model_copy(update={"id": "copy"}),
            edge.model_copy(update={"id": "loop", "target": edge.source}),
        ]
    )
    result = analyze(graph)
    assert result.excluded_nonphysical == 1
    assert len(result.graph.edges) == 12
    assert result.members[0].id == "demo.0" and result.members[0].neighbors == 3
    assert all(e.attributes["publication"] for e in result.graph.edges)
    assert result.enrichment == []
    with pytest.raises(SourceError, match="confidence"):
        analyze(graph, minimum=0.1)


def test_imported_identifiers_and_taxon() -> None:
    graph = fixture()
    graph.attributes.update(synthetic=False, source_version="12.5")
    graph.nodes = graph.nodes[:2]
    graph.nodes[0].id, graph.nodes[1].id = "10090.A", "10090.B"
    graph.edges = [
        Edge(
            id="e",
            source="10090.A",
            target="10090.B",
            attributes={"confidence": 0.5, "evidence": "database"},
        )
    ]
    assert not analyze(graph).enrichment
    graph.nodes[0].attributes["taxon"] = "9606"
    with pytest.raises(SourceError, match="taxon"):
        analyze(graph)
    graph.nodes[0].attributes["taxon"] = "10090"
    graph.nodes[0].id = graph.edges[0].source = "9606.A"
    with pytest.raises(SourceError, match="identifier"):
        analyze(graph)


def test_modified_annotations_cannot_supply_background() -> None:
    graph = fixture()
    graph.nodes[0].attributes["group"] = "South"
    assert not analyze(graph).enrichment
    graph.attributes.pop("source_version")
    with pytest.raises(SourceError, match="provenance"):
        analyze(graph)


def test_api_accepts_only_interaction_graphs() -> None:
    with TestClient(create_app()) as client:
        cases: list[tuple[Source, int]] = [
            ("uniprot", 400),
            ("reactome", 400),
            ("string", 200),
            ("biogrid", 200),
        ]
        for source, code in cases:
            graph = fixture(source)
            response = client.post(
                "/api/biology/interactions",
                json={"graph": graph.model_dump(), "filters": {}},
            )
            assert response.status_code == code
            if code == 200:
                result = InteractionAnalysis.model_validate(response.json())
                assert result.output_sha256 == graph_digest(result.graph)
