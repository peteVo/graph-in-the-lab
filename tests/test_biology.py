import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.biology.models import BiologyQuery, RateLimit, Source, SourceError
from backend.biology.service import BiologyService
from backend.biology.transport import LIMIT, Reply, Transport

API = "/api/biology/preview"


class MockSource(Transport):
    def __init__(self, *responses: object):
        super().__init__()
        self.responses = iter(responses)
        self.calls: list[tuple[str, dict[str, str]]] = []

    def get(self, source: Source, path: str, params: dict[str, str]) -> Reply:
        self.calls.append((path, params))
        data = next(self.responses)
        if isinstance(data, Exception):
            raise data
        return Reply(json.dumps(data).encode(), "demo-release")


def query(source: Source, *ids: str) -> BiologyQuery:
    return BiologyQuery(source=source, taxon="9606", live=True, identifiers=list(ids))


@pytest.mark.parametrize("source", ["string", "biogrid", "reactome", "uniprot"])
def test_offline_never_connects(source: Source) -> None:
    client = MockSource()
    service = BiologyService(client)
    result = service.preview(BiologyQuery(source=source, taxon="10090"))
    assert not result.live and result.graph.attributes["synthetic"] is True
    assert result.graph.attributes["taxon"] == "10090"
    assert result.graph.settings.directed == (source == "reactome")
    assert bool(result.graph.edges) == (source != "uniprot")
    assert len(result.mapping) == len(result.graph.nodes)
    assert not client.calls and not service.cache


def test_string_order_mapping_and_cache(monkeypatch: pytest.MonkeyPatch) -> None:
    ids = [
        {
            "queryIndex": i,
            "ncbiTaxonId": 9606,
            "stringId": f"9606.DEMO{i}",
            "preferredName": s,
            "annotation": "invented",
        }
        for i, s in enumerate(["X", "Y"])
    ]
    edges = [
        {
            "stringId_A": "9606.DEMO0",
            "stringId_B": "9606.DEMO1",
            "ncbiTaxonId": "9606",
            "score": 0.83,
            "escore": 0.48,
            "tscore": 0.15,
        }
    ]
    client = MockSource(ids[::-1], edges, ids, edges)
    service = BiologyService(client)
    spec = query("string", "A", "B", "C")
    result = service.preview(spec)
    assert result.mapping[0].query == "B"
    assert "C" in result.warnings[-1]
    assert client.calls[1][1]["add_nodes"] == "0"
    assert result.graph.edges[0].attributes == {
        "confidence": 0.83,
        "escore": 0.48,
        "tscore": 0.15,
        "evidence": "experiment, text mining",
    }
    assert result.graph.attributes["source_version"] == "12.5"
    result.graph.nodes.clear()
    cached = service.preview(spec)
    assert cached.cached and len(cached.graph.nodes) == 2 and len(client.calls) == 2
    monkeypatch.setattr("backend.biology.service.monotonic", lambda: float("inf"))
    assert not service.preview(spec).cached and len(client.calls) == 4


def test_biogrid_evidence_and_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GRAPH_IN_THE_LAB_BIOGRID_KEY", raising=False)
    spec = query("biogrid", "ALDER")
    with pytest.raises(SourceError, match="BIOGRID_KEY"):
        BiologyService(MockSource()).preview(spec)
    monkeypatch.setenv("GRAPH_IN_THE_LAB_BIOGRID_KEY", "test-only-secret")
    observation = {
        "ORGANISM_A": 9606,
        "ORGANISM_B": "9606",
        "BIOGRID_ID_A": 1,
        "BIOGRID_ID_B": 2,
        "OFFICIAL_SYMBOL_A": "ALDER",
        "OFFICIAL_SYMBOL_B": "BIRCH",
        "EXPERIMENTAL_SYSTEM": "demo",
        "EXPERIMENTAL_SYSTEM_TYPE": "physical",
        "PUBMED_ID": "dummy",
    }
    client = MockSource(
        "4.1.123", {str(i): dict(observation, BIOGRID_INTERACTION_ID=i) for i in [1, 2]}
    )
    result = BiologyService(client).preview(spec)
    assert result.graph.settings.multigraph and len(result.graph.edges) == 2
    assert result.graph.attributes["source_version"] == "4.1.123"
    assert result.graph.edges[0].attributes["publication"] == "dummy"
    assert "confidence" not in result.graph.edges[0].attributes
    assert "test-only-secret" not in result.model_dump_json()
    assert client.calls[0][1]["accesskey"] == "test-only-secret"


def test_annotation_and_pathway_semantics() -> None:
    protein = {
        "primaryAccession": "X00001",
        "organism": {"taxonId": 9606},
        "entryType": "reviewed",
        "genes": [{"geneName": {"value": "ALDER"}}],
        "proteinDescription": {"recommendedName": {"fullName": {"value": "Example"}}},
    }
    result = BiologyService(MockSource({"results": [protein]})).preview(
        query("uniprot", "X00001")
    )
    assert not result.graph.edges and result.graph.nodes[0].label == "ALDER"
    assert result.graph.nodes[0].attributes["annotation"] == "Example"
    assert result.graph.attributes["source_version"] == "demo-release"
    record: dict[str, Any] = {
        "stId": "R-HSA-1",
        "speciesName": "Homo sapiens",
        "displayName": "Example",
        "schemaClass": "Pathway",
    }
    record["hasEvent"] = [{**record, "stId": "R-HSA-2", "isInferred": True}]
    network = (
        BiologyService(MockSource(100, record))
        .preview(query("reactome", "R-HSA-1"))
        .graph
    )
    assert network.settings.directed
    assert network.edges[0].attributes["evidence"] == "contains"
    assert network.nodes[1].attributes["inferred"] is True


def test_incompatible_or_malformed_response() -> None:
    with pytest.raises(SourceError, match="species"):
        BiologyService(MockSource([{"ncbiTaxonId": 10090}])).preview(
            query("string", "X")
        )
    malformed: list[object] = [{}, [{}], {"results": []}, None]
    for data in malformed:
        with pytest.raises(SourceError):
            BiologyService(MockSource(data)).preview(query("uniprot", "X00001"))


def test_api_requested_mode_and_failure() -> None:
    app = create_app()
    transport = MockSource(RateLimit("Try later"), SourceError("Unavailable"))
    app.state.biology = BiologyService(transport)
    with TestClient(app) as client:
        invalid: list[dict[str, object]] = [
            {"live": True},
            {"identifiers": ["A"]},
            {"live": True, "identifiers": ["../data"]},
            {"taxon": "other"},
            {"live": True, "identifiers": ["A", "a"]},
            {"source": "reactome", "identifiers": ["R-MMU-1"], "live": True},
        ]
        for bad in invalid:
            assert (
                client.post(
                    API, json={"source": "string", "taxon": "9606", **bad}
                ).status_code
                == 422
            )
        assert not transport.calls
        assert (
            client.post(API, json=query("string", "A").model_dump()).status_code == 429
        )
        assert (
            client.post(API, json=query("string", "A").model_dump()).status_code == 400
        )
        assert (
            client.post(API, json={"source": "string", "taxon": "9606"}).status_code
            == 200
        )


@pytest.mark.parametrize("status", [302, 429, 503, 200])
def test_transport_rejects_redirects_limits_and_oversize(
    status: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Response:
        def __init__(self, host: str, timeout: int) -> None:
            self.status = status
            assert host == "version-12-5.string-db.org" and timeout == 10

        def request(self, *args: Any, **kwargs: Any) -> None:
            pass

        def getresponse(self) -> Response:
            return self

        def getheader(self, *args: str) -> str:
            return "10"

        def read(self, limit: int) -> bytes:
            assert limit == LIMIT + 1
            return b"x" * limit

        def close(self) -> None:
            pass

    monkeypatch.setattr("backend.biology.transport.HTTPSConnection", Response)
    client = Transport()
    with pytest.raises(SourceError):
        client.get("string", "/test", {})
    if status in (429, 503):
        with pytest.raises(RateLimit, match="Retry in"):
            client.get("string", "/test", {})


def test_string_rejects_ambiguous_indices_and_reports_aliases() -> None:
    record = {
        "ncbiTaxonId": 9606,
        "queryIndex": 0,
        "stringId": "9606.DEMO",
        "preferredName": "X",
    }
    spec = query("string", "X", "Y")
    for bad in [record, dict(record, queryIndex=1, queryItem="X")]:
        with pytest.raises(SourceError):
            BiologyService(MockSource([record, bad])).preview(spec)
    result = BiologyService(MockSource([record, dict(record, queryIndex=1)])).preview(
        spec
    )
    assert len(result.mapping) == 2 and len(result.graph.nodes) == 1
    assert "Aliases" in result.warnings[-1]


def test_biogrid_discards_echoed_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GRAPH_IN_THE_LAB_BIOGRID_KEY", "dummy-value")
    client = MockSource(
        "4.1.123",
        {
            "1": {
                "ORGANISM_A": 9606,
                "ORGANISM_B": 9606,
                "BIOGRID_ID_A": 1,
                "BIOGRID_ID_B": 2,
                "OFFICIAL_SYMBOL_A": "ALDER",
                "OFFICIAL_SYMBOL_B": "BIRCH",
                "EXPERIMENTAL_SYSTEM": "dummy-value",
                "EXPERIMENTAL_SYSTEM_TYPE": "physical",
                "PUBMED_ID": "dummy",
                "BIOGRID_INTERACTION_ID": 1,
            }
        },
    )
    service = BiologyService(client)
    with pytest.raises(SourceError, match="unsafe"):
        service.preview(query("biogrid", "ALDER"))
    assert not service.cache
