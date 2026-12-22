from pathlib import Path
from uuid import uuid4

import pytest

from scripts import install_desktop as setup
from scripts import smoke_install


@pytest.mark.parametrize("change", ["id", "revision", "label", "direction", "mode"])
def test_install_check_rejects_changed_project(change: str) -> None:
    from backend.graph import Graph
    from backend.graph_store import GraphRevision

    project = uuid4()
    graph = Graph.model_validate(smoke_install.fixture(2))
    snapshot = GraphRevision(id=project, revision=2, graph=graph)
    smoke_install.check_revision(snapshot.model_dump_json().encode(), str(project), 2)
    match change:
        case "id":
            snapshot.id = uuid4()
        case "revision":
            snapshot.revision = 1
        case "label":
            graph.nodes[1].label = "End"
        case "direction":
            graph.edges[0].source, graph.edges[0].target = "b", "a"
        case "mode":
            graph.settings.directed = False
    with pytest.raises(RuntimeError, match="expected revision 2"):
        smoke_install.check_revision(
            snapshot.model_dump_json().encode(), str(project), 2
        )


@pytest.fixture
def folders(tmp_path: Path) -> tuple[Path, Path, Path]:
    source = tmp_path / "source"
    source.mkdir()
    (source / "LICENSE").write_text("License")
    (source / setup.EXE).write_text("first")
    root = tmp_path / "user apps"
    return source, root, tmp_path / "shortcut"


def test_update_and_rollback_preserve_library(folders: tuple[Path, Path, Path]) -> None:
    source, root, shortcut = folders
    library = root.parent / "projects.sqlite3"
    library.write_bytes(b"untouched")
    setup.change(*folders, "install")
    with pytest.raises(ValueError, match="No previous"):
        setup.change(*folders, "rollback")
    for version in ("second", "third"):
        (source / setup.EXE).write_text(version)
        setup.change(*folders, "install")
        assert (root / "current" / setup.EXE).read_text() == version
    setup.change(*folders, "rollback")
    assert (root / "current" / setup.EXE).read_text() == "second"
    assert (root / "previous" / setup.EXE).read_text() == "third"
    setup.change(*folders, "uninstall")
    assert not root.exists() and not shortcut.exists()
    assert library.read_bytes() == b"untouched"


def test_refuse_collisions(folders: tuple[Path, Path, Path]) -> None:
    _, root, shortcut = folders
    shortcut.write_text("owner launcher")
    with pytest.raises(ValueError, match="existing shortcut"):
        setup.change(*folders, "install")
    assert shortcut.read_text() == "owner launcher"
    root.mkdir()
    for action in ("install", "uninstall", "rollback"):
        with pytest.raises(ValueError, match="Unmanaged"):
            setup.change(*folders, action)
    assert root.exists()


@pytest.mark.parametrize("target", ["shortcut", "new file", "modified", "unexpected"])
def test_preserve_foreign_changes(
    folders: tuple[Path, Path, Path], target: str
) -> None:
    _, root, shortcut = folders
    setup.change(*folders, "install")
    path = {
        "shortcut": shortcut,
        "new file": root / "current" / "backup.db",
        "modified": root / "current" / setup.EXE,
        "unexpected": root / "other",
    }[target]
    path.write_text("owned by user")
    for action in ("uninstall", "install"):
        with pytest.raises(ValueError):
            setup.change(*folders, action)
        assert path.read_text() == "owned by user"


def test_failed_update_restores_files(
    folders: tuple[Path, Path, Path], monkeypatch: pytest.MonkeyPatch
) -> None:
    source, root, shortcut = folders
    setup.change(*folders, "install")
    (source / setup.EXE).write_text("second")
    setup.change(*folders, "install")
    expected = setup.verify(root, shortcut)
    original = Path.rename

    def fail(src: Path, dst: Path) -> Path:
        if src.name == "new-state":
            raise PermissionError("locked")
        return original(src, dst)

    monkeypatch.setattr(Path, "rename", fail)
    with pytest.raises(PermissionError):
        setup.change(*folders, "install")
    assert setup.verify(root, shortcut) == expected


@pytest.mark.skipif(setup.WINDOWS, reason="Creating links on Windows needs privileges")
def test_link_never_redirects_removal(folders: tuple[Path, Path, Path]) -> None:
    source, root, _ = folders
    root.symlink_to(source)
    with pytest.raises(ValueError, match="linked"):
        setup.change(*folders, "uninstall")
    assert (source / setup.EXE).exists()


@pytest.mark.parametrize("ml", [False, True])
def test_release_requires_all_clean_same_revision_builds(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, ml: bool
) -> None:
    import json

    from scripts import prepare_release as release
    from scripts.package_desktop import checksum

    source = tmp_path / "builds"
    destination = tmp_path / "staged"
    source.mkdir()
    revision = "a" * 40
    builds = [("linux", False), ("win32", False)]
    if ml:
        builds.extend([("linux", True), ("win32", True)])
    for system, optional in builds:
        archive, installer, report = release.assets(system, optional)
        hashes = {}
        for name in (archive, installer):
            asset = source / name
            asset.write_bytes(name.encode())
            hashes[name] = checksum(asset)
            (source / (name + ".sha256")).write_text(f"{hashes[name]}  {name}\n")
        (source / report).write_text(
            json.dumps({"commit": revision, "dirty": False, "sha256": hashes})
        )

    with pytest.raises(ValueError, match="revision"):
        release.stage(source, destination, "b" * 40, ml)
    if not ml:
        with pytest.raises(ValueError, match="exactly one"):
            release.stage(source, destination, revision, True)
    manifest = source / report
    clean = manifest.read_text()
    manifest.write_text(json.dumps({**json.loads(clean), "dirty": True}))
    with pytest.raises(ValueError, match="revision"):
        release.stage(source, destination, revision, ml)
    manifest.write_text(clean)
    with monkeypatch.context() as patch:
        patch.setattr(release, "ROOT", tmp_path)
        with pytest.raises(FileNotFoundError):
            release.stage(source, destination, revision, ml)
    assert not destination.exists()
    release.stage(source, destination, revision, ml)
    entries = (destination / "SHA256SUMS").read_text().splitlines()
    assert len(entries) == (22 if ml else 12)
    for row in entries:
        digest, name = row.split("  ")
        assert checksum(destination / name) == digest
    (source / installer).write_bytes(b"changed")
    with pytest.raises(ValueError, match="Checksum mismatch"):
        release.stage(source, tmp_path / "corrupt", revision, ml)
