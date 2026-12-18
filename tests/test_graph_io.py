import json

import pytest
from pydantic import ValidationError

from backend.graph import Edge, Graph, GraphSettings, Node, Position
from backend.graph_io import (
    MAX_IMPORT_BYTES,
    CsvColumnMapping,
    ImportRequest,
    PreviewOptions,
    export_graph,
    parse_graph,
    preview_graph,
)


def _rich_graph() -> Graph:
    return Graph(
        name="Lab graph — α",
        settings=GraphSettings(
            directed=True,
            weighted=True,
            multigraph=True,
            allow_self_loops=True,
            weight_unit="km",
        ),
        nodes=[
            Node(
                id="b",
                label="β node",
                attributes={
                    "kind": "sample",
                    "active": True,
                    "score": 2.5,
                    "nullable": None,
                },
            ),
            Node(id="a", label="", attributes={"index": 1}),
            Node(id="isolated", label="unconnected"),
        ],
        edges=[
            Edge(
                id="e-two",
                source="b",
                target="a",
                weight=-0.25,
                attributes={"evidence": "curated", "count": 2},
            ),
            Edge(
                id="e-loop",
                source="a",
                target="a",
                weight=0.0,
                attributes={"active": False},
            ),
        ],
        positions={
            "a": Position(x=1.25, y=-2.0),
            "b": Position(x=0.0, y=4.5),
        },
        attributes={"source": "synthetic", "verified": False},
    )


@pytest.mark.parametrize("format", ["json", "graphml", "gexf"])
def test_full_formats_round_trip_the_complete_graph(format: str) -> None:
    graph = _rich_graph()

    document = export_graph(graph, format)  # type: ignore[arg-type]
    first = parse_graph(document.text, ImportRequest(format=format))  # type: ignore[arg-type]
    second = parse_graph(document.text, ImportRequest(format=format))  # type: ignore[arg-type]

    assert first.ok
    assert first.graph == graph
    assert first.diagnostics == []
    assert document.text == export_graph(graph, format).text  # type: ignore[arg-type]
    assert second.graph == first.graph


def test_json_is_versioned_and_rejects_duplicate_properties() -> None:
    document = export_graph(_rich_graph(), "json")
    assert json.loads(document.text)["schema_version"] == 1

    duplicate = parse_graph(
        '{"schema_version":1,"schema_version":1}',
        ImportRequest(format="json"),
    )
    assert not duplicate.ok
    assert duplicate.diagnostics[0].code == "json.malformed"

    wrong_version = parse_graph(
        '{"schema_version":2,"name":"bad"}',
        ImportRequest(format="json"),
    )
    assert not wrong_version.ok
    assert wrong_version.diagnostics[0].code == "graph.invalid"


def test_csv_export_and_import_preserve_row_data_with_companion_nodes() -> None:
    graph = _rich_graph()
    document = export_graph(graph, "csv")
    assert document.filename == "edges.csv"
    assert document.companion_filename == "nodes.csv"
    assert document.companion_text is not None
    assert document.warnings[0].code == "csv.lossy_graph_metadata"

    imported = parse_graph(
        document.text,
        ImportRequest(
            format="csv",
            directed=True,
            weighted=True,
            multigraph=True,
            allow_self_loops=True,
            weight_unit="km",
        ),
        node_data=document.companion_text,
    )

    assert imported.ok
    assert imported.graph is not None
    assert imported.graph.nodes == graph.nodes
    assert imported.graph.edges == graph.edges
    assert imported.graph.positions == graph.positions
    assert imported.graph.settings == graph.settings
    assert imported.graph.attributes == {}
    assert imported.graph.name == "Imported graph"


def test_csv_column_mapping_custom_columns_and_encoding() -> None:
    request = ImportRequest(
        format="csv",
        encoding="cp1252",
        directed=True,
        weighted=True,
        csv=CsvColumnMapping(
            source="from",
            target="to",
            edge_id="key",
            weight="cost",
            node_id="gene",
            node_label="symbol",
            node_attributes_json=None,
            edge_attributes_json=None,
            node_position_x=None,
            node_position_y=None,
            node_attributes={"kind": "group"},
            edge_attributes={"confidence": "score"},
        ),
    )
    result = parse_graph(
        "key,from,to,cost,score\nedge-z,g1,g2,1.5,high\n".encode("cp1252"),
        request,
        node_data="gene,symbol,group\ng1,café,west\ng2,B,east\n".encode("cp1252"),
    )

    assert result.ok
    assert result.graph is not None
    assert result.graph.nodes[0].label == "café"
    assert result.graph.nodes[0].attributes == {"kind": "west"}
    assert result.graph.edges[0].id == "edge-z"
    assert result.graph.edges[0].attributes == {"confidence": "high"}
    assert result.graph.edges[0].weight == 1.5


def test_csv_accepts_node_only_upload_with_empty_edge_text() -> None:
    result = parse_graph(
        "",
        ImportRequest(format="csv"),
        node_data='id,label,label_present,attributes,x,y\nsolo,Alone,true,"{""flag"":true}",1,2\n',
    )

    assert result.ok
    assert result.graph is not None
    assert len(result.graph.nodes) == 1
    assert result.graph.nodes[0].attributes == {"flag": True}
    assert result.graph.positions == {"solo": Position(x=1.0, y=2.0)}
    assert result.graph.edges == []
    assert result.diagnostics == []


@pytest.mark.parametrize(
    ("policy", "multigraph", "ok", "edge_count", "warning"),
    [
        ("error", False, False, 0, None),
        ("skip", False, True, 1, "edge.duplicate_skipped"),
        ("allow_parallel", True, True, 2, None),
    ],
)
def test_csv_duplicate_handling(
    policy: str,
    multigraph: bool,
    ok: bool,
    edge_count: int,
    warning: str | None,
) -> None:
    result = parse_graph(
        "source,target\nA,B\nA,B\n",
        ImportRequest(
            format="csv",
            duplicate_policy=policy,  # type: ignore[arg-type]
            multigraph=multigraph,
        ),
    )

    assert result.ok is ok
    assert (
        len(result.graph.edges) == edge_count
        if result.graph is not None
        else edge_count == 0
    )
    if warning is not None:
        assert any(item.code == warning for item in result.diagnostics)
    if not ok:
        assert result.diagnostics[0].code == "edge.duplicate"


def test_csv_parallel_handling_requires_multigraph_and_duplicate_ids_stay_invalid() -> (
    None
):
    not_multigraph = parse_graph(
        "source,target\nA,B\nA,B\n",
        ImportRequest(format="csv", duplicate_policy="allow_parallel"),
    )
    duplicate_ids = parse_graph(
        "edge_id,source,target\ne1,A,B\ne1,A,C\n",
        ImportRequest(
            format="csv",
            duplicate_policy="allow_parallel",
            multigraph=True,
        ),
    )

    assert not_multigraph.diagnostics[0].code == "edge.parallel_requires_multigraph"
    assert duplicate_ids.diagnostics[0].code == "edge.duplicate_id"


def test_csv_reports_bad_rows_with_record_number() -> None:
    result = parse_graph(
        "source,target,weight\nA,B,nope\n",
        ImportRequest(format="csv"),
    )

    assert not result.ok
    assert result.diagnostics[0].code == "number.invalid"
    assert result.diagnostics[0].record == 2


def test_default_optional_csv_columns_are_quiet_but_explicit_mappings_warn() -> None:
    ordinary = parse_graph(
        "source,target\nA,B\n",
        ImportRequest(format="csv"),
    )
    explicit = parse_graph(
        "from,to\nA,B\n",
        ImportRequest(
            format="csv",
            csv=CsvColumnMapping(source="from", target="to", edge_id="id"),
        ),
    )

    assert ordinary.ok
    assert ordinary.diagnostics == []
    assert explicit.ok
    assert any(
        item.code == "csv.optional_column_missing" for item in explicit.diagnostics
    )


def test_many_skipped_duplicate_rows_keep_graph_and_cap_diagnostics() -> None:
    rows = "source,target\n" + "A,B\n" * 1_200
    result = parse_graph(
        rows,
        ImportRequest(format="csv", duplicate_policy="skip"),
    )

    assert result.ok
    assert result.graph is not None
    assert len(result.graph.edges) == 1
    assert len(result.diagnostics) == 1_000
    assert result.diagnostics[-1].code == "diagnostics.truncated"
    assert "omitted" in result.diagnostics[-1].message.lower()


def test_edge_list_supports_weights_and_directed_antiparallel_edges() -> None:
    result = parse_graph(
        "a b -1\nb a 0\n",
        ImportRequest(format="edge_list", directed=True),
    )

    assert result.ok
    assert result.graph is not None
    assert result.graph.settings.directed
    assert result.graph.settings.weighted
    assert [(edge.source, edge.target, edge.weight) for edge in result.graph.edges] == [
        ("a", "b", -1.0),
        ("b", "a", 0.0),
    ]


def test_adjacency_list_accepts_weighted_edges_and_skips_mirrored_undirected_rows() -> (
    None
):
    result = parse_graph(
        "a b=-2\nb a=-2\nisolate\n",
        ImportRequest(format="adjacency_list"),
    )

    assert result.ok
    assert result.graph is not None
    assert result.graph.settings.weighted
    assert len(result.graph.edges) == 1
    assert {node.id for node in result.graph.nodes} == {"a", "b", "isolate"}
    assert any(item.code == "adjacency.mirror_skipped" for item in result.diagnostics)


@pytest.mark.parametrize("format", ["edge_list", "adjacency_list"])
def test_plain_list_export_has_explicit_loss_warning(format: str) -> None:
    document = export_graph(_rich_graph(), format)  # type: ignore[arg-type]

    assert document.warnings
    assert document.warnings[0].severity == "warning"
    assert "omits" in document.warnings[0].message


def test_bounded_preview_reports_counts_and_truncates_rows() -> None:
    graph = Graph(name="many", nodes=[Node(id=f"n{index}") for index in range(110)])
    result = parse_graph(export_graph(graph, "json").text, ImportRequest(format="json"))

    preview = preview_graph(result, PreviewOptions(limit=3))

    assert preview.ok
    assert preview.format == "json"
    assert preview.node_count == 110
    assert preview.edge_count == 0
    assert len(preview.nodes) == 3
    assert preview.nodes_truncated
    assert not preview.edges_truncated
    with pytest.raises(ValidationError):
        PreviewOptions(limit=101)


def test_input_limits_and_encoding_failures_are_diagnostics() -> None:
    oversized = parse_graph(
        b"x" * (MAX_IMPORT_BYTES + 1),
        ImportRequest(format="json"),
    )
    bad_encoding = parse_graph(
        b"\xff",
        ImportRequest(format="json", encoding="utf-8"),
    )

    assert oversized.diagnostics[0].code == "input.too_large"
    assert bad_encoding.diagnostics[0].code == "input.encoding"


def test_combined_csv_upload_limit_applies_to_both_files(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("backend.graph_io.importers.MAX_TOTAL_IMPORT_BYTES", 10)
    result = parse_graph(
        "source,target\n",
        ImportRequest(format="csv"),
        node_data="id\n",
    )

    assert result.diagnostics[0].code == "input.total_too_large"


def test_xml_round_trip_preserves_settings_attributes_and_positions() -> None:
    graph = _rich_graph()
    for format in ("graphml", "gexf"):
        document = export_graph(graph, format)
        result = parse_graph(document.text, ImportRequest(format=format))
        assert result.ok
        assert result.graph == graph
        assert result.diagnostics == []


def test_xml_rejects_dtd_and_reports_malformed_xml() -> None:
    malicious = (
        '<!DOCTYPE graphml [<!ENTITY x SYSTEM "file:///etc/passwd">]>'
        '<graphml><graph edgedefault="undirected"></graph></graphml>'
    )
    rejected = parse_graph(malicious, ImportRequest(format="graphml"))
    malformed = parse_graph("<graphml><graph>", ImportRequest(format="graphml"))

    assert rejected.diagnostics[0].code == "xml.dtd_forbidden"
    assert malformed.diagnostics[0].code == "xml.malformed"
    assert malformed.diagnostics[0].line == 1


def test_external_graphml_maps_invalid_ids_and_warns_about_subset() -> None:
    document = """<?xml version="1.0"?>
    <graphml xmlns="http://graphml.graphdrawing.org/xmlns">
      <key id="label" for="node" attr.name="label" attr.type="string"/>
      <key id="weight" for="edge" attr.name="weight" attr.type="double"/>
      <graph id="external" edgedefault="directed">
        <node id="a b"><data key="label">renamed</data></node>
        <node id="c"/>
        <edge id="e" source="a b" target="c"><data key="weight">1.25</data></edge>
      </graph>
    </graphml>"""
    result = parse_graph(document, ImportRequest(format="graphml"))

    assert result.ok
    assert result.graph is not None
    assert result.graph.name == "external"
    assert result.graph.settings.directed
    assert result.graph.settings.weighted
    assert result.graph.nodes[0].id == "n1"
    assert result.graph.edges[0].source == "n1"
    assert result.graph.edges[0].weight == 1.25
    assert any(item.code == "xml.external_subset" for item in result.diagnostics)
    assert any(item.code == "xml.id_normalized" for item in result.diagnostics)


def test_external_gexf_infers_parallel_edges_and_warns() -> None:
    document = """<gexf xmlns="http://www.gexf.net/1.3" version="1.3">
      <graph mode="static" defaultedgetype="undirected">
        <nodes><node id="a"/><node id="b"/></nodes>
        <edges>
          <edge id="one" source="a" target="b"/>
          <edge id="two" source="b" target="a"/>
        </edges>
      </graph>
    </gexf>"""
    result = parse_graph(document, ImportRequest(format="gexf"))

    assert result.ok
    assert result.graph is not None
    assert result.graph.settings.multigraph
    assert len(result.graph.edges) == 2
    assert any(item.code == "xml.external_subset" for item in result.diagnostics)
    assert any(item.code == "graph.setting_inferred" for item in result.diagnostics)


def test_external_xml_rejects_mixed_weights_and_dynamic_gexf() -> None:
    graphml = """<graphml xmlns="http://graphml.graphdrawing.org/xmlns">
      <key id="w" for="edge" attr.name="weight" attr.type="double"/>
      <graph edgedefault="undirected"><node id="a"/><node id="b"/><node id="c"/>
        <edge id="e1" source="a" target="b"><data key="w">1</data></edge>
        <edge id="e2" source="b" target="c"/>
      </graph>
    </graphml>"""
    dynamic_gexf = """<gexf xmlns="http://www.gexf.net/1.3" version="1.3">
      <graph mode="dynamic" defaultedgetype="undirected"><nodes/><edges/></graph>
    </gexf>"""

    incomplete = parse_graph(graphml, ImportRequest(format="graphml"))
    dynamic = parse_graph(dynamic_gexf, ImportRequest(format="gexf"))

    assert incomplete.diagnostics[0].code == "graphml.incomplete_weights"
    assert dynamic.diagnostics[0].code == "gexf.dynamic_unsupported"


@pytest.mark.parametrize("label", ["=1+1", " +2", "-1", "@label", "'=original", "＝1"])
def test_csv_neutralizes_formula_labels_and_round_trips(label: str) -> None:
    import csv
    import io

    graph = Graph(name="Example", nodes=[Node(id="a", label=label)])
    document = export_graph(graph, "csv")
    assert document.companion_text is not None
    row = next(csv.DictReader(io.StringIO(document.companion_text)))
    assert row["label"].startswith("'")
    loaded = parse_graph(
        document.text, ImportRequest(format="csv"), node_data=document.companion_text
    )
    assert loaded.graph is not None and loaded.graph.nodes == graph.nodes
