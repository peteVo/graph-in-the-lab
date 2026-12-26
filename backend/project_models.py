from hashlib import sha256
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints, model_validator

from backend.graph import EntityId, Graph, GraphModel

ViewName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
PositiveRevision = Annotated[int, Field(ge=1)]


class ViewScope(GraphModel):
    kind: Literal["ego", "component"]
    anchor: EntityId


class Bookmark(GraphModel):
    revision: PositiveRevision
    nodes: list[EntityId] = Field(default_factory=list, max_length=500)
    edges: list[EntityId] = Field(default_factory=list, max_length=500)
    note: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def check_targets(self) -> Bookmark:
        if not (self.nodes or self.edges):
            raise ValueError("A bookmark needs a node or edge.")
        if any(len(ids) != len(set(ids)) for ids in (self.nodes, self.edges)):
            raise ValueError("A bookmark cannot repeat an ID.")
        return self


class ViewState(GraphModel):
    bookmark: Bookmark | None = None
    pins: list[EntityId] = Field(default_factory=list, max_length=500)

    @model_validator(mode="after")
    def check_pins(self) -> ViewState:
        if len(set(self.pins)) != len(self.pins):
            raise ValueError("A landmark cannot be pinned twice.")
        return self

    query: str = Field(default="", max_length=256)
    minimum_weight: float | None = None
    scope: ViewScope | None = None
    radius: int = Field(default=1, ge=0, le=5)
    direction: Literal["both", "outgoing", "incoming"] = "both"
    labels: bool = True
    weights: bool = True
    color: str = Field(default="", max_length=128)
    size: str = Field(default="", max_length=138)
    display: Literal["canvas", "table"] = "canvas"


class SavedView(GraphModel):
    name: ViewName
    state: ViewState


class DraftData(GraphModel):
    graph: Graph
    project_id: Annotated[UUID, Field(strict=False)] | None = None
    base_revision: PositiveRevision | None = None

    @model_validator(mode="after")
    def matched_revision(self) -> DraftData:
        if (self.project_id is None) != (self.base_revision is None):
            raise ValueError(
                "A project draft needs both its graph ID and base revision."
            )
        return self


class DraftUpdate(GraphModel):
    expected_version: int = Field(ge=0)
    data: DraftData | None


class DraftRecord(GraphModel):
    version: int = Field(ge=0)
    data: DraftData | None


def graph_digest(graph: Graph) -> str:
    wire = graph.canonical_copy().model_dump_json()
    return sha256(wire.encode("utf-8")).hexdigest()


class BundleRevision(GraphModel):
    revision: PositiveRevision
    graph: Graph
    sha256: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


class ProjectBundle(GraphModel):
    schema_version: Literal[1] = 1
    format: Literal["graph-in-the-lab-project"] = "graph-in-the-lab-project"
    description: str = Field(default="", max_length=4000)
    revisions: list[BundleRevision] = Field(min_length=1)
    views: list[SavedView] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_revisions(self) -> ProjectBundle:
        for expected, revision in enumerate(self.revisions, start=1):
            if revision.revision != expected:
                raise ValueError("Bundle revisions must be consecutive, starting at 1.")
            if graph_digest(revision.graph) != revision.sha256:
                raise ValueError(
                    f"Bundle revision {expected} failed its SHA-256 integrity check."
                )
        for view in self.views:
            if view.state.bookmark and view.state.bookmark.revision > len(
                self.revisions
            ):
                raise ValueError("Bookmark references an unknown revision.")
        if len({view.name for view in self.views}) != len(self.views):
            raise ValueError("Bundle contains duplicate saved view names.")
        return self
