"""Public metadata adapters. Scope and source terms in docs/BIOLOGY-SOURCES.md."""

from typing import Annotated, Literal

from pydantic import Field, model_validator

from backend.graph import Graph, GraphModel

Source = Literal["string", "biogrid", "uniprot", "reactome"]
Species = Literal["9606", "10090"]
ORGANISMS = {"9606": "Homo sapiens", "10090": "Mus musculus"}
PREFIX = {"9606": "R-HSA-", "10090": "R-MMU-"}
Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$")]


class BiologyQuery(GraphModel):
    source: Source
    taxon: Species
    live: bool = False
    identifiers: list[Identifier] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def check_request(self) -> BiologyQuery:
        ids = self.identifiers
        if not self.live:
            if ids:
                raise ValueError("Offline examples use their own identifiers.")
            return self
        if not ids or len({i.upper() for i in ids}) != len(ids):
            raise ValueError("Supply 1–12 distinct public identifiers.")
        if self.source == "reactome":
            prefix = PREFIX[self.taxon]
            if (
                len(ids) != 1
                or not ids[0].startswith(prefix)
                or not ids[0][len(prefix) :].isdigit()
            ):
                raise ValueError(
                    f"Enter one Reactome pathway ID starting with {prefix}."
                )
        if self.source == "uniprot" and not all(
            s.isalnum() and len(s) in (6, 10) for s in ids
        ):
            raise ValueError("Enter UniProt primary accessions of 6 or 10 characters.")
        return self


class IdentifierMatch(GraphModel):
    query: str
    identifier: str
    label: str


class BiologyPreview(GraphModel):
    graph: Graph
    source: Source
    taxon: Species
    live: bool
    cached: bool = False
    mapping: list[IdentifierMatch]
    warnings: list[str]


class SourceError(ValueError):
    """Only public, credential-free messages may cross the API boundary."""


class RateLimit(SourceError):
    pass
