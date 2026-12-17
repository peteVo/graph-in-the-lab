"""Local interaction projections. See docs/PROTEIN-INTERACTIONS.md."""

import re
from importlib.metadata import version

import networkx as nx
from pydantic import Field, ValidationError
from scipy.stats import hypergeom  # type: ignore[import-untyped]

from backend.biology.examples import example
from backend.biology.models import ORGANISMS, BiologyQuery, SourceError
from backend.graph import Edge, EntityId, Graph, GraphModel
from backend.project_models import graph_digest
from backend.structure import CommunityPartition, StructureRequest, analyze_structure


class InteractionFilters(GraphModel):
    minimum: float = Field(default=0, ge=0, le=1)
    evidence: str | None = Field(default=None, min_length=1, max_length=256)
    focus: EntityId | None = None
    hops: int = Field(default=1, ge=1, le=2)


class InteractionRequest(GraphModel):
    graph: Graph
    filters: InteractionFilters


class InteractionMember(GraphModel):
    id: str
    neighbors: int
    distance: int | None
    community: int


class CategoryTest(GraphModel):
    community: int
    category: str
    size: int
    overlap: int
    background_size: int
    background_matches: int
    p: float
    adjusted_p: float


class InteractionAnalysis(GraphModel):
    graph: Graph
    filters: InteractionFilters
    input_sha256: str
    output_sha256: str
    members: list[InteractionMember]
    partition: CommunityPartition
    enrichment: list[CategoryTest]
    excluded_nonphysical: int
    seed: int
    resolution: float
    networkx_version: str
    scipy_version: str
    method_version: str


def _check_input(graph: Graph) -> None:
    a = graph.attributes
    source, taxon = a.get("source"), a.get("taxon")
    if (
        source not in ("string", "biogrid")
        or graph.settings.directed
        or graph.settings.weighted
        or not 1 <= len(graph.nodes) <= 201
        or len(graph.edges) > 100
    ):
        raise SourceError("Choose a STRING or BioGRID graph from Biology.")
    if (
        not isinstance(taxon, str)
        or ORGANISMS.get(taxon) != a.get("organism")
        or taxon not in ORGANISMS
    ):
        raise SourceError("Check the organism and taxon in the graph.")
    if not isinstance(a.get("synthetic"), bool) or not all(
        isinstance(a.get(key), str) and a[key]
        for key in ("source_version", "source_digest", "license", "attribution")
    ):
        raise SourceError("Missing source provenance. Import the original graph.")
    if not re.fullmatch(r"[a-f0-9]{64}", str(a["source_digest"])):
        raise SourceError("Invalid source digest. Import the original graph.")
    pattern = (
        re.escape(taxon) + r"\.[a-zA-Z0-9._-]+"
        if source == "string"
        else r"biogrid\.[0-9]+"
    )
    kind = "protein" if source == "string" else "gene"
    if a["synthetic"]:
        pattern, kind = r"demo\.[0-7]", "protein"
    for node in graph.nodes:
        if (
            node.attributes.get("taxon") != taxon
            or node.attributes.get("kind") != kind
            or not re.fullmatch(pattern, node.id)
        ):
            raise SourceError(
                f"Check the identifier, record type and taxon of {node.id}."
            )


def _select(graph: Graph, filters: InteractionFilters) -> tuple[list[Edge], int]:
    string = graph.attributes["source"] == "string"
    if not string and filters.minimum:
        raise SourceError("BioGRID observations have no combined confidence score.")
    selected = []
    excluded = 0
    known = set()
    for edge in graph.edges:
        a = edge.attributes
        if not string and a.get("interaction_type") != "physical":
            excluded += 1
            continue
        evidence = a.get("evidence")
        if not isinstance(evidence, str) or not evidence.strip():
            raise SourceError(f"Missing evidence for {edge.id}.")
        channels = evidence.split(", ") if string else [evidence]
        known.update(channels)
        if string:
            score = a.get("confidence")
            if not isinstance(score, float) or not 0 <= score <= 1:
                raise SourceError(f"Missing or invalid confidence for {edge.id}.")
            if score < filters.minimum:
                continue
        if filters.evidence is None or filters.evidence in channels:
            selected.append(edge)
    if filters.evidence and filters.evidence not in known:
        raise SourceError("Choose an evidence type present in this source.")
    return selected, excluded


def _enrichment(graph: Graph, groups: list[list[str]]) -> list[CategoryTest]:
    a = graph.attributes
    if not a["synthetic"] or a["source_version"] != "teaching-1":
        return []
    fixture = example(
        BiologyQuery.model_validate({"source": a["source"], "taxon": a["taxon"]})
    )
    for node in fixture.nodes:
        node.attributes["taxon"] = a["taxon"]
    original = fixture.canonical_copy()
    if graph.nodes != original.nodes or graph.edges != original.edges:
        return []
    categories: dict[str, set[str]] = {}
    for node in original.nodes:
        categories.setdefault(str(node.attributes["group"]), set()).add(node.id)
    tests = []
    total = len(original.nodes)
    for index, group in enumerate(groups, 1):
        for name, ids in categories.items():
            overlap = len(ids.intersection(group))
            p = float(hypergeom.sf(overlap - 1, total, len(ids), len(group)))
            tests.append(
                CategoryTest(
                    community=index,
                    category=name,
                    size=len(group),
                    overlap=overlap,
                    background_size=total,
                    background_matches=len(ids),
                    p=p,
                    adjusted_p=min(1, p * len(groups) * len(categories)),
                )
            )
    return tests


def analyze_interactions(request: InteractionRequest) -> InteractionAnalysis:
    _check_input(request.graph)
    graph = request.graph.canonical_copy()
    filters = request.filters
    edges, excluded = _select(graph, filters)
    topology: nx.Graph[str] = nx.Graph()
    topology.add_nodes_from(node.id for node in graph.nodes)
    topology.add_edges_from((e.source, e.target) for e in edges if e.source != e.target)
    distances: dict[str, int] = {}
    if filters.focus is not None:
        if filters.focus not in topology:
            raise SourceError("The selected identifier is absent from the source.")
        distances = dict(
            nx.single_source_shortest_path_length(
                topology, filters.focus, cutoff=filters.hops
            )
        )
        topology = topology.subgraph(distances).copy()

    digest = graph_digest(graph)
    try:
        view = Graph(
            name=graph.name,
            settings=graph.settings,
            nodes=[n for n in graph.nodes if n.id in topology],
            edges=[e for e in edges if e.source in topology and e.target in topology],
            positions={k: v for k, v in graph.positions.items() if k in topology},
            attributes={
                **graph.attributes,
                "interaction_input": digest,
                "interaction_filters": filters.model_dump_json(),
            },
        )
    except ValidationError:
        raise SourceError(
            "Leave room for two analysis attributes on the graph."
        ) from None
    structure = analyze_structure(StructureRequest(graph=view, seed=1, resolution=1))
    partition = structure.partitions[0]
    members = [
        InteractionMember(
            id=key,
            neighbors=topology.degree[key],
            community=index,
            distance=distances.get(key),
        )
        for index, group in enumerate(partition.groups, 1)
        for key in group
    ]
    return InteractionAnalysis(
        graph=view,
        filters=filters,
        input_sha256=digest,
        output_sha256=graph_digest(view),
        members=sorted(members, key=lambda x: (-x.neighbors, x.id)),
        partition=partition,
        enrichment=_enrichment(graph, partition.groups),
        excluded_nonphysical=excluded,
        seed=structure.seed,
        resolution=structure.resolution,
        networkx_version=structure.networkx_version,
        scipy_version=version("scipy"),
        method_version="interactions-1",
    )
