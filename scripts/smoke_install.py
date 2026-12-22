"""Install a trusted local candidate into a disposable user profile."""

import argparse
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from queue import Queue
from threading import Thread
from urllib.request import ProxyHandler, Request, build_opener

from scripts.install_desktop import EXE, locations
from scripts.package_desktop import PYTHON, WINDOWS, checksum
from scripts.smoke_desktop import native


def exercise(app: Path, database: Path, project: str | None = None) -> str:
    """Save a project or check an earlier save across actual application starts."""
    with subprocess.Popen(
        [app / PYTHON, "-I", "-B", "-m", "backend.desktop", "--managed"],
        env=dict(os.environ, GRAPH_IN_THE_LAB_DATABASE=str(database)),
        cwd=app,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    ) as process:
        assert process.stdin and process.stdout
        output = process.stdout
        startup: Queue[str] = Queue()
        Thread(target=lambda: startup.put(output.readline()), daemon=True).start()
        try:
            if startup.get(timeout=60).strip() != "READY 17341":
                raise RuntimeError("Could not start the installed application")
            client = build_opener(ProxyHandler({}))

            def call(path: str, data: bytes | None = None) -> bytes:
                request = Request(
                    "http://127.0.0.1:17341/api/" + path,
                    data,
                    {"Content-Type": "application/json"},
                )
                with client.open(request, timeout=30) as reply:
                    return bytes(reply.read())

            if not project:
                data = {"name": "Installed lab", "nodes": [{"id": "sample"}]}
                project = json.loads(call("graphs", json.dumps(data).encode()))["id"]
                database.with_suffix(".backup").write_bytes(call("projects/backup"))
            graph = json.loads(call("graphs/" + project))["graph"]
            if graph["name"] != "Installed lab" or graph["nodes"][0]["id"] != "sample":
                raise RuntimeError("Stored project differs from the original")
        finally:
            process.stdin.close()
            try:
                status = process.wait(20)
            except subprocess.TimeoutExpired:
                process.kill()
                raise
        if status:
            raise RuntimeError(f"Installed service exited with {status}")
    return project


def smoke(installer: Path, prior: Path | None, home: Path) -> None:
    for asset in (installer, prior):
        if (
            asset
            and checksum(asset) != Path(str(asset) + ".sha256").read_text().split()[0]
        ):
            raise ValueError(f"Checksum mismatch: {asset}")
    for name in (
        "HOME",
        "USERPROFILE",
        "LOCALAPPDATA",
        "APPDATA",
        "XDG_DATA_HOME",
        "XDG_CACHE_HOME",
        "XDG_CONFIG_HOME",
    ):
        folder = home / name
        folder.mkdir()
        os.environ[name] = str(folder)
    root, shortcut = locations()
    if not all(p.resolve().is_relative_to(home.resolve()) for p in (root, shortcut)):
        raise ValueError("Installation outside test profile")

    def run(action: str, binary: Path = installer) -> None:
        subprocess.run([binary, action], cwd=home, check=True, timeout=300)

    app = root / "current"
    library = home / "library.sqlite3"
    run("install", prior or installer)
    assert shortcut.is_file() and (app / EXE).is_file()
    first = (root / ".gitl-install.json").read_text(encoding="utf-8")
    initial = json.loads(first)["current"]
    project = exercise(app, library)
    backup = library.with_suffix(".backup")
    original = checksum(backup)
    run("install")
    upgraded = json.loads((root / ".gitl-install.json").read_text(encoding="utf-8"))
    assert upgraded["previous"] == initial
    if prior and upgraded["current"] == initial:
        raise RuntimeError("The prior and new installation have identical contents")
    native(app)
    if WINDOWS:
        profile = home / "LOCALAPPDATA" / "org.graph-in-the-lab.workbench"
        if not (profile / "EBWebView").is_dir():
            raise RuntimeError("WebView2 did not use the test account's local profile")
    exercise(app, library, project)
    restored = home / "restored.sqlite3"
    shutil.copyfile(backup, restored)
    exercise(app, restored, project)
    run("rollback")
    rolled_back = json.loads((root / ".gitl-install.json").read_text(encoding="utf-8"))
    assert rolled_back["current"] == initial
    shutil.copyfile(backup, home / "rollback.sqlite3")
    exercise(app, home / "rollback.sqlite3", project)
    saved = checksum(library)
    run("uninstall")
    assert not root.exists() and not shortcut.exists()
    assert checksum(library) == saved and checksum(backup) == original
    print("Install, update, reopen, restore, rollback and uninstall passed")
    print("Prior build:", prior or "same-version reinstall")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("installer", type=Path)
    parser.add_argument("--prior", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="lab user ") as folder:
        smoke(
            args.installer.resolve(),
            args.prior.resolve() if args.prior else None,
            Path(folder),
        )
