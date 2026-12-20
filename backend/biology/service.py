from datetime import UTC, datetime
from hashlib import sha256
from threading import Lock
from time import monotonic

from backend.biology.examples import example
from backend.biology.models import (
    ORGANISMS,
    BiologyPreview,
    BiologyQuery,
    IdentifierMatch,
    SourceError,
)
from backend.biology.providers import Lookup
from backend.biology.transport import Transport
from backend.graph import Attributes, Graph

SOURCES = {
    "string": (
        "STRING",
        "CC BY 4.0",
        "https://string-db.org/",
        "https://creativecommons.org/licenses/by/4.0/",
        "Selected functional associations do not establish physical binding.",
    ),
    "biogrid": (
        "BioGRID",
        "MIT",
        "https://thebiogrid.org/",
        "https://wiki.thebiogrid.org/doku.php/terms_and_conditions",
        "Genetic and physical observations have different interpretations.",
    ),
    "uniprot": (
        "UniProt Consortium",
        "CC BY 4.0",
        "https://www.uniprot.org/",
        "https://creativecommons.org/licenses/by/4.0/",
        "Selected protein annotations without sequences.",
    ),
    "reactome": (
        "Reactome",
        "CC0",
        "https://reactome.org/",
        "https://reactome.org/license/",
        "Edges indicate containment. They do not imply causation or order.",
    ),
}


class BiologyService:
    def __init__(self, transport: Transport | None = None) -> None:
        self.transport = transport or Transport()
        self.cache: dict[str, tuple[float, BiologyPreview]] = {}
        self.lock = Lock()

    def preview(self, query: BiologyQuery) -> BiologyPreview:
        key = sha256(query.model_dump_json().encode()).hexdigest()
        if query.live:
            with self.lock:
                now = monotonic()
                self.cache = {k: v for k, v in self.cache.items() if v[0] > now}
                if key in self.cache:
                    return self.cache[key][1].model_copy(
                        deep=True, update={"cached": True}
                    )
        try:
            result = self._resolve(query)
        except SourceError:
            raise
        except (
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            IndexError,
            OverflowError,
            RecursionError,
        ):
            raise SourceError(
                "The provider returned an unsupported record. Try the offline example."
            ) from None
        if query.live:
            with self.lock:
                if len(self.cache) >= 32:
                    del self.cache[next(iter(self.cache))]
                self.cache[key] = (monotonic() + 900, result.model_copy(deep=True))
        return result

    def _resolve(self, query: BiologyQuery) -> BiologyPreview:
        lookup = Lookup(query, self.transport)
        credit, license_name, source_url, license_url, note = SOURCES[query.source]
        if query.live:
            graph = {
                "string": lookup.string,
                "uniprot": lookup.uniprot,
                "biogrid": lookup.biogrid,
                "reactome": lookup.reactome,
            }[query.source]()
            if not graph.nodes or not lookup.mapping:
                raise SourceError(
                    "No matching records for this species. "
                    "Check the names and identifiers."
                )
            missing = [
                i
                for i in query.identifiers
                if not any(m.query == i for m in lookup.mapping)
            ]
            if missing:
                lookup.warnings.append("Unmatched inputs: " + ", ".join(missing))
            digest = lookup.digest.hexdigest()
        else:
            graph = example(query)
            lookup.mapping = [
                IdentifierMatch(
                    query=n.label or n.id, identifier=n.id, label=n.label or n.id
                )
                for n in graph.nodes
            ]
            digest = sha256(graph.model_dump_json().encode()).hexdigest()
            lookup.release = "teaching-1"
            credit = "graph-in-the-lab"
            license_name = "Original fictional example"
            source_url = license_url = ""
            lookup.warnings.append(
                "Invented teaching records. No provider data. The organism and taxon "
                "only set the example context. These records have no real species."
            )
        if len(graph.nodes) > 201 or len(graph.edges) > 100:
            raise SourceError("Narrow the lookup to fewer records.")
        for node in graph.nodes:
            node.attributes["taxon"] = query.taxon
        attrs: Attributes = {
            "source": query.source,
            "taxon": query.taxon,
            "organism": ORGANISMS[query.taxon],
            "synthetic": not query.live,
            "source_version": lookup.release,
            "source_url": source_url,
            "attribution": credit,
            "license": license_name,
            "license_url": license_url,
            "retrieved_at": datetime.now(UTC).isoformat(),
            "source_digest": digest,
            "source_digest_scope": (
                "provider response digest sequence"
                if query.live
                else "original example graph before metadata"
            ),
            "normalization": "graph-in-the-lab metadata v1",
            "inputs": ", ".join(query.identifiers),
            "mapping": "\n".join(f"{m.query} → {m.identifier}" for m in lookup.mapping),
            "interpretation": note,
            "warnings": "\n".join(lookup.warnings),
        }
        graph = Graph(**graph.model_dump(exclude={"attributes"}), attributes=attrs)
        return BiologyPreview(
            source=query.source,
            taxon=query.taxon,
            live=query.live,
            mapping=lookup.mapping,
            graph=graph,
            warnings=lookup.warnings,
        )
