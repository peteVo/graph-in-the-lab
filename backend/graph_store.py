from dataclasses import dataclass
from threading import Lock
from uuid import UUID, uuid4

from pydantic import BaseModel

from backend.graph import Graph


class GraphSummary(BaseModel):
    id: UUID
    name: str
    revision: int


class GraphRevision(BaseModel):
    id: UUID
    revision: int
    graph: Graph

    def summary(self) -> GraphSummary:
        return GraphSummary(id=self.id, name=self.graph.name, revision=self.revision)


class GraphNotFound(LookupError):
    """The requested graph or revision does not exist."""


class RevisionConflict(ValueError):
    """A graph changed since the caller last read it."""


@dataclass
class _History:
    revisions: list[GraphRevision]
    deleted: bool = False


class GraphStore:
    """Keep revision snapshots in memory until project storage is introduced."""

    def __init__(self) -> None:
        self._histories: dict[UUID, _History] = {}
        self._lock = Lock()

    def create(self, graph: Graph) -> GraphRevision:
        canonical = graph.canonical_copy()
        with self._lock:
            graph_id = uuid4()
            while graph_id in self._histories:
                graph_id = uuid4()
            snapshot = GraphRevision(id=graph_id, revision=1, graph=canonical)
            self._histories[graph_id] = _History([snapshot])
        return snapshot.model_copy(deep=True)

    def list_current(self) -> list[GraphSummary]:
        with self._lock:
            return [
                history.revisions[-1].summary()
                for _, history in sorted(self._histories.items())
                if not history.deleted
            ]

    def read(self, graph_id: UUID, revision: int | None = None) -> GraphRevision:
        with self._lock:
            history = self._find(graph_id, include_deleted=revision is not None)
            if revision is None:
                snapshot = history.revisions[-1]
            elif 1 <= revision <= len(history.revisions):
                snapshot = history.revisions[revision - 1]
            else:
                raise GraphNotFound(
                    f"Revision {revision} does not exist for graph {graph_id}."
                )
        return snapshot.model_copy(deep=True)

    def history(self, graph_id: UUID) -> list[GraphSummary]:
        with self._lock:
            history = self._find(graph_id, include_deleted=True)
            return [revision.summary() for revision in history.revisions]

    def replace(
        self, graph_id: UUID, expected_revision: int, graph: Graph
    ) -> GraphRevision:
        canonical = graph.canonical_copy()
        with self._lock:
            history = self._find(graph_id)
            self._check_revision(history, expected_revision)
            snapshot = GraphRevision(
                id=graph_id, revision=expected_revision + 1, graph=canonical
            )
            history.revisions.append(snapshot)
        return snapshot.model_copy(deep=True)

    def delete(self, graph_id: UUID, expected_revision: int) -> None:
        with self._lock:
            history = self._find(graph_id)
            self._check_revision(history, expected_revision)
            history.deleted = True

    def _find(self, graph_id: UUID, *, include_deleted: bool = False) -> _History:
        history = self._histories.get(graph_id)
        if history is None or (history.deleted and not include_deleted):
            raise GraphNotFound(f"Graph {graph_id} does not exist.")
        return history

    @staticmethod
    def _check_revision(history: _History, expected_revision: int) -> None:
        current = history.revisions[-1].revision
        if expected_revision != current:
            raise RevisionConflict(
                f"Expected revision {expected_revision}; current revision is {current}."
            )
