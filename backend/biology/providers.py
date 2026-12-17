"""Normalize public annotations and associations into the graph contract."""

import json
import os
import re
from hashlib import sha256
from typing import Any

from backend.biology.models import (
    ORGANISMS,
    PREFIX,
    BiologyQuery,
    IdentifierMatch,
    SourceError,
)
from backend.biology.transport import Reply, Transport
from backend.graph import Attributes, Edge, Graph, GraphSettings, Node


class Lookup:
    def __init__(self, query: BiologyQuery, transport: Transport):
        self.query = query
        self.transport = transport
        self.ids = query.identifiers
        self.taxon = query.taxon
        self.release = ""
        self.digest = sha256()
        self.mapping: list[IdentifierMatch] = []
        self.warnings: list[str] = []

    def fetch(self, path: str, params: dict[str, str]) -> Reply:
        reply = self.transport.get(self.query.source, path, params)
        self.digest.update(sha256(reply.body).digest())
        return reply

    def species(self, taxon: object) -> None:
        if str(taxon) != self.taxon:
            raise SourceError("A source returned records for a different species.")

    def match(self, query: str, node: Node) -> None:
        self.mapping.append(
            IdentifierMatch(
                query=query, identifier=node.id, label=node.label or node.id
            )
        )

    def string(self) -> Graph:
        self.release = "12.5"
        params = {"species": self.taxon, "caller_identity": "graph-in-the-lab"}
        mapped = json.loads(
            self.fetch(
                "/api/json/get_string_ids",
                {**params, "identifiers": "\r".join(self.ids), "limit": "1"},
            ).body
        )
        nodes: dict[str, Node] = {}
        self.warnings.append(
            "Review the top STRING mapping for each input. Symbols can be ambiguous."
        )
        seen: set[int] = set()
        for item in mapped:
            self.species(item["ncbiTaxonId"])
            index = int(str(item["queryIndex"]))
            if not 0 <= index < len(self.ids) or index in seen:
                raise ValueError("Invalid source index")
            seen.add(index)
            if (
                item.get("queryItem", self.ids[index]).upper()
                != self.ids[index].upper()
            ):
                raise ValueError("Mismatched query item")
            identifier = item["stringId"]
            if not identifier.startswith(self.taxon + "."):
                raise SourceError("The STRING ID belongs to another species.")
            node = Node(
                id=identifier,
                label=item["preferredName"],
                attributes={"kind": "protein", "annotation": item.get("annotation")},
            )
            if node.id in nodes:
                self.warnings.append(
                    f"{self.ids[index]} is an alias. Aliases share one node."
                )
            nodes[node.id] = node
            self.match(self.ids[index], node)
        edges = []
        if len(nodes) > 1:
            links = json.loads(
                self.fetch(
                    "/api/json/network",
                    {
                        **params,
                        "identifiers": "\r".join(nodes),
                        "add_nodes": "0",
                        "network_type": "functional",
                        "required_score": "0",
                    },
                ).body
            )
            channels = {
                "nscore": "neighborhood",
                "fscore": "fusion",
                "pscore": "co-occurrence",
                "ascore": "coexpression",
                "escore": "experiment",
                "dscore": "database",
                "tscore": "text mining",
            }
            for i, item in enumerate(links):
                self.species(item["ncbiTaxonId"])
                attrs: Attributes = {"confidence": float(item["score"])}
                evidence = []
                for key, label in channels.items():
                    if key not in item:
                        continue
                    value = float(item[key])
                    attrs[key] = value
                    if value > 0:
                        evidence.append(label)
                if any(
                    not isinstance(x, float) or not 0 <= x <= 1 for x in attrs.values()
                ):
                    raise ValueError("Invalid confidence")
                attrs["evidence"] = ", ".join(evidence) or "unspecified"
                edges.append(
                    Edge(
                        id=f"string.{i}",
                        source=item["stringId_A"],
                        target=item["stringId_B"],
                        attributes=attrs,
                    )
                )
        return Graph(
            name="STRING associations", nodes=list(nodes.values()), edges=edges
        )

    def biogrid(self) -> Graph:
        key = os.environ.get("GRAPH_IN_THE_LAB_BIOGRID_KEY")
        if not key:
            raise SourceError(
                "Live BioGRID needs GRAPH_IN_THE_LAB_BIOGRID_KEY "
                "in the API environment. The example works offline."
            )
        auth = {"accesskey": key}
        version = self.fetch("/version", auth).body.decode().strip()
        match = re.search(r"\b\d+\.\d+\.\d+\b", version)
        if not match:
            raise ValueError("Unknown version")
        self.release = match[0]
        raw = self.fetch(
            "/interactions",
            {
                **auth,
                "geneList": "|".join(self.ids),
                "taxId": self.taxon,
                "format": "json",
                "searchNames": "true",
                "includeInteractors": "true",
                "interSpeciesExcluded": "true",
                "max": "101",
            },
        )
        items: dict[str, Any] = json.loads(raw.body)
        nodes: dict[str, Node] = {}
        edges = []
        if len(items) > 100:
            self.warnings.append("Showing only the first 100 BioGRID observations.")
        for item in list(items.values())[:100]:
            pair = []
            for suffix in ("A", "B"):
                self.species(item[f"ORGANISM_{suffix}"])
                node = Node(
                    id="biogrid." + str(item[f"BIOGRID_ID_{suffix}"]),
                    label=item[f"OFFICIAL_SYMBOL_{suffix}"],
                    attributes={"kind": "gene"},
                )
                pair.append(node.id)
                if node.id not in nodes:
                    for symbol in self.ids:
                        if symbol.upper() == (node.label or "").upper():
                            self.match(symbol, node)
                    nodes[node.id] = node
            edges.append(
                Edge(
                    id="interaction." + str(item["BIOGRID_INTERACTION_ID"]),
                    source=pair[0],
                    target=pair[1],
                    attributes={
                        "evidence": item["EXPERIMENTAL_SYSTEM"],
                        "interaction_type": item["EXPERIMENTAL_SYSTEM_TYPE"],
                        "publication": str(item["PUBMED_ID"]),
                    },
                )
            )
        graph = Graph(
            name="BioGRID observations",
            nodes=list(nodes.values()),
            edges=edges,
            settings=GraphSettings(multigraph=True, allow_self_loops=True),
        )
        if key in graph.model_dump_json() or key in self.release:
            raise SourceError("The provider returned an unsafe response.")
        return graph

    def uniprot(self) -> Graph:
        accessions = " OR ".join(f"accession:{i.upper()}" for i in self.ids)
        reply = self.fetch(
            "/uniprotkb/search",
            {
                "query": f"({accessions}) AND organism_id:{self.taxon}",
                "format": "json",
                "fields": "accession,gene_primary,organism_id,protein_name",
                "size": "12",
            },
        )
        self.release = reply.release
        if not self.release:
            raise ValueError("Missing version")
        nodes: list[Node] = []
        for item in json.loads(reply.body)["results"]:
            self.species(item["organism"]["taxonId"])
            primary = item["primaryAccession"]
            description = item.get("proteinDescription", {})
            annotation = (
                description.get("recommendedName", {}).get("fullName", {}).get("value")
            )
            genes = item.get("genes", [])
            symbol = genes[0].get("geneName", {}).get("value") if genes else None
            node = Node(
                id=primary,
                label=symbol or primary,
                attributes={
                    "kind": "protein",
                    "annotation": annotation,
                    "review_status": item["entryType"],
                },
            )
            for value in self.ids:
                if value.upper() == primary:
                    self.match(value, node)
            nodes.append(node)
        self.warnings.append("UniProt annotations are nodes without inferred links.")
        return Graph(name="UniProtKB annotations", nodes=nodes)

    def reactome(self) -> Graph:
        self.release = (
            self.fetch("/ContentService/data/database/version", {})
            .body.decode()
            .strip()
        )
        if not self.release.isdecimal():
            raise ValueError("Unknown release")
        item = json.loads(
            self.fetch("/ContentService/data/query/" + self.ids[0], {}).body
        )
        if item["stId"] != self.ids[0] or item["schemaClass"] not in (
            "TopLevelPathway",
            "Pathway",
        ):
            raise SourceError("Choose a Reactome pathway for the selected species.")
        children = item.get("hasEvent", [])
        if len(children) > 100:
            self.warnings.append("Showing only the first 100 contained events.")
        nodes: list[Node] = []
        edges = []
        for event in [item, *children[:100]]:
            if event["speciesName"] != ORGANISMS[self.taxon] or not event[
                "stId"
            ].startswith(PREFIX[self.taxon]):
                raise SourceError("A Reactome event belongs to another species.")
            node = Node(
                id=event["stId"],
                label=event["displayName"],
                attributes={
                    "kind": event["schemaClass"],
                    "inferred": event.get("isInferred"),
                    "record_version": event.get("stIdVersion"),
                },
            )
            if nodes:
                edges.append(
                    Edge(
                        id=f"contains.{len(nodes)}",
                        source=nodes[0].id,
                        target=node.id,
                        attributes={"evidence": "contains"},
                    )
                )
            else:
                self.match(self.ids[0], node)
            nodes.append(node)
        return Graph(
            name="Reactome pathway events",
            settings=GraphSettings(directed=True),
            nodes=nodes,
            edges=edges,
        )
