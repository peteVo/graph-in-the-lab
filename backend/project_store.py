import os
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import cast
from uuid import UUID, uuid4

from pydantic import Field, TypeAdapter, ValidationError

from backend.graph import Graph, GraphModel
from backend.graph_store import (
    GraphNotFound,
    GraphRevision,
    GraphStore,
    GraphSummary,
    RevisionConflict,
)
from backend.project_models import (
    BundleRevision,
    DraftData,
    DraftRecord,
    DraftUpdate,
    ProjectBundle,
    SavedView,
    ViewState,
    graph_digest,
)
from backend.simulation_schema import SIMULATION_MIGRATION

APPLICATION_ID = 0x474C4142
draft_adapter = TypeAdapter(DraftData | None)
MIGRATIONS: tuple[tuple[str, ...], ...] = (
    (
        """CREATE TABLE projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            current_revision INTEGER NOT NULL CHECK (current_revision >= 1),
            deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )""",
        """CREATE TABLE revisions (
            project_id TEXT NOT NULL REFERENCES projects(id),
            revision INTEGER NOT NULL CHECK (revision >= 1),
            graph_json TEXT NOT NULL,
            PRIMARY KEY (project_id, revision)
        )""",
    ),
    (
        "ALTER TABLE projects ADD COLUMN description TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE projects ADD COLUMN last_opened_at TEXT",
        """CREATE TABLE saved_views (
            project_id TEXT NOT NULL REFERENCES projects(id),
            name TEXT NOT NULL,
            state_json TEXT NOT NULL,
            PRIMARY KEY (project_id, name)
        )""",
        """CREATE TABLE drafts (
            id TEXT PRIMARY KEY,
            version INTEGER NOT NULL CHECK (version >= 1),
            payload TEXT NOT NULL
        )""",
    ),
    SIMULATION_MIGRATION,
    (
        """CREATE TABLE experiments (
            id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            name TEXT NOT NULL,
            plan_json TEXT NOT NULL,
            plan_sha256 TEXT NOT NULL
        )""",
        """CREATE TABLE experiment_runs (
            experiment_id TEXT NOT NULL REFERENCES experiments(id),
            ordinal INTEGER NOT NULL,
            run_id TEXT NOT NULL UNIQUE REFERENCES simulation_runs(id),
            PRIMARY KEY (experiment_id, ordinal)
        )""",
        "CREATE INDEX recent_experiments ON experiments(created_at DESC, id)",
    ),
    (
        """CREATE TABLE latest_training (
            slot INTEGER PRIMARY KEY CHECK (slot = 1),
            payload TEXT NOT NULL,
            digest TEXT NOT NULL
        )""",
    ),
)


class StorageError(RuntimeError):
    """Local project storage could not be read or written."""


class ProjectDetails(GraphSummary):
    description: str
    created_at: str
    updated_at: str
    last_opened_at: str | None


class ProjectMetadata(GraphModel):
    description: str = Field(max_length=4000)


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="microseconds")


def default_database_path() -> Path:
    override = os.environ.get("GRAPH_IN_THE_LAB_DATABASE")
    if override:
        return Path(override).expanduser().resolve()
    root = (
        os.environ.get("LOCALAPPDATA")
        if os.name == "nt"
        else os.environ.get("XDG_DATA_HOME")
    )
    data = Path(root) if root else Path.home() / ".local" / "share"
    return data / "graph-in-the-lab" / "projects.sqlite3"


class SQLiteGraphStore(GraphStore):
    """Persist graph revisions with atomic compare-and-swap writes."""

    def __init__(self, path: Path) -> None:
        self.path = path
        try:
            path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            self._initialize()
        except OSError as error:
            raise StorageError(f"Could not open project storage at {path}.") from error

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        try:
            with closing(
                sqlite3.connect(self.path, isolation_level=None, timeout=5)
            ) as db:
                db.row_factory = sqlite3.Row
                db.execute("PRAGMA foreign_keys = ON")
                yield db
        except sqlite3.DatabaseError as error:
            raise StorageError(
                f"Project storage error at {self.path}: {error}"
            ) from error

    @contextmanager
    def keep_open(self) -> Iterator[None]:
        """Keep SQLite's WAL open between short-lived worker transactions."""
        with self._connection() as db:
            # Touch the database without retaining a read transaction. Otherwise
            # the last connection to close can checkpoint and remove the WAL
            # on every job claim or progress write.
            db.execute("SELECT COUNT(*) FROM sqlite_schema").fetchone()
            yield

    @contextmanager
    def _transaction(self, *, write: bool = False) -> Iterator[sqlite3.Connection]:
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            try:
                yield db
                db.commit()
            except BaseException:
                db.rollback()
                raise

    def _initialize(self) -> None:
        with self._transaction(write=True) as db:
            identity = db.execute("PRAGMA application_id").fetchone()[0]
            version = db.execute("PRAGMA user_version").fetchone()[0]
            if identity not in (0, APPLICATION_ID) or not 0 <= version <= len(
                MIGRATIONS
            ):
                raise StorageError(f"Unsupported project database at {self.path}.")
            if identity == 0:
                tables = {
                    row[0]
                    for row in db.execute(
                        "SELECT name FROM sqlite_schema "
                        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
                    )
                }
                if version not in (0, 1) or tables != (
                    {"projects", "revisions"} if version == 1 else set()
                ):
                    raise StorageError(f"Unrecognized project database at {self.path}.")
                db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
            if db.execute("PRAGMA quick_check").fetchone()[0] != "ok":
                raise StorageError(
                    f"Project database integrity check failed at {self.path}."
                )
            for index in range(version, len(MIGRATIONS)):
                for statement in MIGRATIONS[index]:
                    db.execute(statement)
                db.execute(f"PRAGMA user_version = {index + 1}")
        with self._connection() as db:
            db.execute("PRAGMA journal_mode = WAL")

    @staticmethod
    def _project(
        db: sqlite3.Connection, graph_id: UUID, *, include_deleted: bool = False
    ) -> sqlite3.Row:
        row = db.execute(
            "SELECT * FROM projects WHERE id = ?", (str(graph_id),)
        ).fetchone()
        if row is None or (row["deleted"] and not include_deleted):
            raise GraphNotFound(f"Graph {graph_id} does not exist.")
        return cast(sqlite3.Row, row)

    @staticmethod
    def _assert_revision(row: sqlite3.Row, expected: int) -> None:
        current = row["current_revision"]
        if current != expected:
            raise RevisionConflict(
                f"Expected revision {expected}; current revision is {current}."
            )

    @staticmethod
    def _snapshot(graph_id: UUID, revision: int, data: str) -> GraphRevision:
        try:
            graph = Graph.model_validate_json(data)
        except ValidationError as error:
            raise StorageError(
                f"Graph {graph_id} revision {revision} contains invalid data."
            ) from error
        return GraphRevision(id=graph_id, revision=revision, graph=graph)

    @staticmethod
    def _insert(
        db: sqlite3.Connection, graph_id: UUID, revision: int, graph: Graph
    ) -> None:
        db.execute(
            "INSERT INTO revisions (project_id, revision, graph_json) VALUES (?, ?, ?)",
            (str(graph_id), revision, graph.model_dump_json()),
        )

    def create(self, graph: Graph) -> GraphRevision:
        graph_id = uuid4()
        canonical = graph.canonical_copy()
        now = _now()
        with self._transaction(write=True) as db:
            db.execute(
                """INSERT INTO projects
                (id, name, current_revision, created_at, updated_at, last_opened_at)
                VALUES (?, ?, 1, ?, ?, ?)""",
                (str(graph_id), canonical.name, now, now, now),
            )
            self._insert(db, graph_id, 1, canonical)
        return GraphRevision(id=graph_id, revision=1, graph=canonical)

    def list_current(self) -> list[GraphSummary]:
        with self._transaction() as db:
            return [
                GraphSummary(
                    id=UUID(row["id"]),
                    name=row["name"],
                    revision=row["current_revision"],
                )
                for row in db.execute(
                    "SELECT * FROM projects WHERE deleted = 0 ORDER BY id"
                )
            ]

    def read(self, graph_id: UUID, revision: int | None = None) -> GraphRevision:
        with self._transaction(write=revision is None) as db:
            row = self._project(db, graph_id, include_deleted=revision is not None)
            current = row["current_revision"] if revision is None else revision
            data = db.execute(
                "SELECT graph_json FROM revisions "
                "WHERE project_id = ? AND revision = ?",
                (str(graph_id), current),
            ).fetchone()
            if data is None:
                raise GraphNotFound(
                    f"Revision {current} does not exist for graph {graph_id}."
                )
            snapshot = self._snapshot(graph_id, current, data["graph_json"])
            if revision is None:
                db.execute(
                    "UPDATE projects SET last_opened_at = ? WHERE id = ?",
                    (_now(), str(graph_id)),
                )
            return snapshot

    def history(self, graph_id: UUID) -> list[GraphSummary]:
        with self._transaction() as db:
            self._project(db, graph_id, include_deleted=True)
            return [
                self._snapshot(graph_id, row["revision"], row["graph_json"]).summary()
                for row in db.execute(
                    "SELECT revision, graph_json FROM revisions WHERE project_id = ? "
                    "ORDER BY revision",
                    (str(graph_id),),
                )
            ]

    def replace(
        self, graph_id: UUID, expected_revision: int, graph: Graph
    ) -> GraphRevision:
        canonical = graph.canonical_copy()
        revision = expected_revision + 1
        with self._transaction(write=True) as db:
            self._assert_revision(self._project(db, graph_id), expected_revision)
            self._insert(db, graph_id, revision, canonical)
            db.execute(
                "UPDATE projects SET name = ?, current_revision = ?, updated_at = ? "
                "WHERE id = ?",
                (canonical.name, revision, _now(), str(graph_id)),
            )
        return GraphRevision(id=graph_id, revision=revision, graph=canonical)

    def delete(self, graph_id: UUID, expected_revision: int) -> None:
        with self._transaction(write=True) as db:
            self._assert_revision(self._project(db, graph_id), expected_revision)
            db.execute("UPDATE projects SET deleted = 1 WHERE id = ?", (str(graph_id),))

    @staticmethod
    def _details(row: sqlite3.Row) -> ProjectDetails:
        return ProjectDetails(
            id=UUID(row["id"]),
            name=row["name"],
            revision=row["current_revision"],
            description=row["description"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            last_opened_at=row["last_opened_at"],
        )

    def recent(self) -> list[ProjectDetails]:
        with self._transaction() as db:
            return [
                self._details(row)
                for row in db.execute(
                    """SELECT * FROM projects WHERE deleted = 0
                ORDER BY COALESCE(last_opened_at, created_at) DESC, id"""
                )
            ]

    def details(self, graph_id: UUID) -> ProjectDetails:
        with self._transaction() as db:
            return self._details(self._project(db, graph_id))

    def update_metadata(
        self, graph_id: UUID, metadata: ProjectMetadata
    ) -> ProjectDetails:
        with self._transaction(write=True) as db:
            self._project(db, graph_id)
            db.execute(
                "UPDATE projects SET description = ?, updated_at = ? WHERE id = ?",
                (metadata.description, _now(), str(graph_id)),
            )
            return self._details(self._project(db, graph_id))

    def views(self, graph_id: UUID) -> list[SavedView]:
        with self._transaction() as db:
            self._project(db, graph_id)
            return self._views(db, graph_id)

    @staticmethod
    def _views(db: sqlite3.Connection, graph_id: UUID) -> list[SavedView]:
        rows = db.execute(
            "SELECT name, state_json FROM saved_views "
            "WHERE project_id = ? ORDER BY name",
            (str(graph_id),),
        )
        try:
            return [
                SavedView(
                    name=row["name"],
                    state=ViewState.model_validate_json(row["state_json"]),
                )
                for row in rows
            ]
        except ValidationError as error:
            raise StorageError(
                f"Project {graph_id} has an invalid saved view."
            ) from error

    @staticmethod
    def _write_view(db: sqlite3.Connection, graph_id: UUID, view: SavedView) -> None:
        db.execute(
            """INSERT INTO saved_views (project_id, name, state_json)
            VALUES (?, ?, ?)
            ON CONFLICT(project_id, name) DO UPDATE SET
                state_json = excluded.state_json""",
            (str(graph_id), view.name, view.state.model_dump_json()),
        )

    def save_view(self, graph_id: UUID, view: SavedView) -> SavedView:
        with self._transaction(write=True) as db:
            row = self._project(db, graph_id)
            if (
                view.state.bookmark
                and view.state.bookmark.revision > row["current_revision"]
            ):
                raise RevisionConflict("Bookmark references an unknown revision.")
            self._write_view(db, graph_id, view)
        return view

    def delete_view(self, graph_id: UUID, name: str) -> None:
        with self._transaction(write=True) as db:
            self._project(db, graph_id)
            db.execute(
                "DELETE FROM saved_views WHERE project_id = ? AND name = ?",
                (str(graph_id), name),
            )

    def draft(self, draft_id: UUID) -> DraftRecord:
        with self._transaction() as db:
            row = db.execute(
                "SELECT version, payload FROM drafts WHERE id = ?", (str(draft_id),)
            ).fetchone()
            if row is None:
                return DraftRecord(version=0, data=None)
            try:
                data = draft_adapter.validate_json(row["payload"])
            except ValidationError as error:
                raise StorageError("Recovered draft contains invalid data.") from error
            return DraftRecord(version=row["version"], data=data)

    def update_draft(self, draft_id: UUID, update: DraftUpdate) -> DraftRecord:
        with self._transaction(write=True) as db:
            current = db.execute(
                "SELECT version FROM drafts WHERE id = ?", (str(draft_id),)
            ).fetchone()
            version = 0 if current is None else current["version"]
            if version != update.expected_version:
                raise RevisionConflict(
                    f"Your draft is at version {version}. "
                    "It has changed in another workspace."
                )
            updated = DraftRecord(version=version + 1, data=update.data)
            payload = draft_adapter.dump_json(update.data).decode("utf-8")
            db.execute(
                """INSERT INTO drafts (id, version, payload) VALUES (?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    version = excluded.version, payload = excluded.payload""",
                (str(draft_id), updated.version, payload),
            )
            return updated

    def export_bundle(self, graph_id: UUID) -> ProjectBundle:
        with self._transaction() as db:
            project = self._project(db, graph_id)
            revisions = []
            for row in db.execute(
                "SELECT revision, graph_json FROM revisions "
                "WHERE project_id = ? ORDER BY revision",
                (str(graph_id),),
            ):
                snapshot = self._snapshot(graph_id, row["revision"], row["graph_json"])
                revisions.append(
                    BundleRevision(
                        revision=snapshot.revision,
                        graph=snapshot.graph,
                        sha256=graph_digest(snapshot.graph),
                    )
                )
            return ProjectBundle(
                description=project["description"],
                revisions=revisions,
                views=self._views(db, graph_id),
            )

    def import_bundle(self, bundle: ProjectBundle) -> GraphRevision:
        graph_id = uuid4()
        newest = bundle.revisions[-1]
        now = _now()
        with self._transaction(write=True) as db:
            db.execute(
                """INSERT INTO projects
                (id, name, current_revision, created_at, updated_at,
                 last_opened_at, description)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    str(graph_id),
                    newest.graph.name,
                    newest.revision,
                    now,
                    now,
                    now,
                    bundle.description,
                ),
            )
            for revision in bundle.revisions:
                self._insert(
                    db, graph_id, revision.revision, revision.graph.canonical_copy()
                )
            for view in bundle.views:
                self._write_view(db, graph_id, view)
        return GraphRevision(
            id=graph_id, revision=newest.revision, graph=newest.graph.canonical_copy()
        )

    def backup(self, directory: Path) -> Path:
        try:
            with NamedTemporaryFile(
                prefix="graph-in-the-lab-",
                suffix=".sqlite3",
                dir=directory,
                delete=False,
            ) as file:
                destination = Path(file.name)
            try:
                with (
                    self._connection() as source,
                    closing(sqlite3.connect(destination)) as copy,
                ):
                    source.backup(copy)
                    copy.execute("PRAGMA journal_mode = DELETE")
                return destination
            except BaseException:
                destination.unlink(missing_ok=True)
                raise
        except (OSError, sqlite3.DatabaseError) as error:
            raise StorageError("Could not create a local project backup.") from error
