"""Per-user setup run by the extracted, isolated Python runtime."""

import argparse
import hashlib
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
from contextlib import ExitStack
from pathlib import Path

WINDOWS = sys.platform == "win32"
EXE = "graph-in-the-lab.exe" if WINDOWS else "graph-in-the-lab"
MARKER = ".gitl-install.json"


def locations() -> tuple[Path, Path]:
    if WINDOWS:
        parent = Path(os.environ["LOCALAPPDATA"]) / "Programs"
        menu = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs"
        shortcut = menu / "Graph in the Lab.lnk"
    else:
        parent = Path.home() / ".local/opt"
        data = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share")
        shortcut = data / "applications/org.graph-in-the-lab.workbench.desktop"
    if not parent.is_absolute() or not shortcut.is_absolute():
        raise ValueError("Installation and shortcut paths must be absolute")
    return parent / "graph-in-the-lab", shortcut


def shortcut_bytes(target: Path) -> bytes:
    if WINDOWS:
        # Keep user paths out of the PowerShell source.
        with tempfile.TemporaryDirectory() as directory:
            link = Path(directory) / "Graph in the Lab.lnk"
            shell = Path(os.environ["SystemRoot"]) / (
                "System32/WindowsPowerShell/v1.0/powershell.exe"
            )
            subprocess.run(
                [
                    shell,
                    "-NoProfile",
                    "-NonInteractive",
                    "-Command",
                    "$ErrorActionPreference='Stop';"
                    "$s=(New-Object -ComObject WScript.Shell)"
                    ".CreateShortcut($env:GITL_SHORTCUT);"
                    "$s.TargetPath=$env:GITL_TARGET;"
                    "$s.WorkingDirectory=Split-Path -Parent $env:GITL_TARGET;"
                    "$s.Save()",
                ],
                env=dict(os.environ, GITL_TARGET=str(target), GITL_SHORTCUT=str(link)),
                check=True,
            )
            return link.read_bytes()
    path = str(target)
    if any(ord(c) < 32 for c in path):
        raise ValueError("Control characters in installation path")
    # Quote the Exec argument before escaping the desktop entry string.
    path = "".join("\\" + c if c in '\\"$`' else c for c in path)
    path = path.replace("\\", "\\\\").replace("%", "%%")
    return (
        "[Desktop Entry]\nType=Application\nName=Graph in the Lab\n"
        f'Exec="{path}"\nTerminal=false\nCategories=Education;\n'
    ).encode()


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def tree(path: Path) -> str:
    """Detect additions or changes before moving or discarding an install."""
    if not path.is_dir() or path.is_symlink() or path.is_junction():
        raise ValueError(f"Unexpected installation directory: {path}")
    result = hashlib.sha256()
    for entry in sorted(path.rglob("*")):
        name = entry.relative_to(path).as_posix()
        if entry.is_junction():
            raise ValueError(f"Unexpected junction: {entry}")
        if entry.is_symlink():
            if not entry.resolve().is_relative_to(path.resolve()):
                raise ValueError(f"External link: {entry}")
            value = "link:" + os.readlink(entry)
        elif entry.is_dir():
            value = "directory"
        elif entry.is_file():
            value = digest(entry)
        else:
            raise ValueError(f"Unexpected installation file: {entry}")
        result.update(json.dumps([name, value]).encode())
    return result.hexdigest()


def verify(root: Path, shortcut: Path) -> dict[str, str]:
    marker = root / MARKER
    if marker.is_symlink() or not marker.is_file():
        raise ValueError(f"Unmanaged installation: {root}")
    state: dict[str, str] = json.loads(marker.read_text(encoding="utf-8"))
    slots = set(state) - {"shortcut"}
    if slots not in ({"current"}, {"current", "previous"}) or {
        p.name for p in root.iterdir()
    } != slots | {MARKER}:
        raise ValueError(f"Unexpected files or incomplete installation: {root}")
    if (
        shortcut.is_symlink()
        or not shortcut.is_file()
        or (digest(shortcut) != state.get("shortcut"))
    ):
        raise ValueError(f"Missing or modified shortcut: {shortcut}")
    for name in slots:
        if tree(root / name) != state[name]:
            raise ValueError(
                f"Modified installation. Preserve your files: {root / name}"
            )
    return state


def change(source: Path, root: Path, shortcut: Path, action: str) -> None:
    if action not in {"install", "rollback", "uninstall"}:
        raise ValueError("Unknown action")
    if root.is_symlink() or root.is_junction():
        raise ValueError("Refusing to replace a linked installation")
    if root.exists():
        state = verify(root, shortcut)
    elif action != "install":
        raise ValueError("No previous installation")
    elif shortcut.exists() or shortcut.is_symlink():
        raise ValueError(f"Refusing to replace existing shortcut: {shortcut}")
    else:
        state = {}
    if action == "rollback" and "previous" not in state:
        raise ValueError("No previous installation to restore")
    current, previous = root / "current", root / "previous"
    marker = root / MARKER
    with tempfile.TemporaryDirectory(dir=root.parent) as temp, ExitStack() as undo:
        staging = Path(temp)

        def move(src: Path, dest: Path) -> None:
            src.rename(dest)
            undo.callback(dest.rename, src)

        if action == "uninstall":
            move(root, staging / "removed")
            shortcut.unlink()
            undo.pop_all()
            return

        if action == "install":
            if not (source / EXE).is_file() or not (source / "LICENSE").is_file():
                raise ValueError("Incomplete application bundle")
            candidate = staging / "candidate"
            shutil.copytree(source, candidate, symlinks=True)
            fingerprint = tree(candidate)
            if fingerprint != tree(source):
                raise ValueError("Installed copy differs from the archive")
        else:
            candidate = previous
            fingerprint = state["previous"]

        if state:
            move(marker, staging / "old-state")
            if action == "install" and "previous" in state:
                move(previous, staging / "retired")
            move(current, staging / "outgoing")
            move(candidate, current)
            move(staging / "outgoing", previous)
            state["previous"] = state["current"]
        else:
            root.mkdir(mode=0o700)
            undo.callback(root.rmdir)
            move(candidate, current)
            shortcut.parent.mkdir(parents=True, exist_ok=True)
            contents = shortcut_bytes(current / EXE)
            with shortcut.open("xb") as output:
                undo.callback(shortcut.unlink)
                output.write(contents)
            state["shortcut"] = digest(shortcut)
        state["current"] = fingerprint
        updated = staging / "new-state"
        updated.write_text(json.dumps(state), encoding="utf-8")
        move(updated, marker)
        undo.pop_all()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["install", "rollback", "uninstall"])
    args = parser.parse_args()
    root, shortcut = locations()
    root.parent.mkdir(parents=True, exist_ok=True)
    lock = root.parent / ".gitl-install-lock"
    # The OS releases this lock even when setup is interrupted. Never
    # truncate or remove the shared lock file while another user may wait.
    with lock.open("a+b") as handle:
        if sys.platform == "win32":
            import msvcrt

            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with socket.socket() as sock:
            sock.settimeout(1)
            if sock.connect_ex(("127.0.0.1", 17341)) == 0:
                raise ValueError("Close the running workbench before installation")
        change(Path(__file__).parent, root, shortcut, args.action)
    print(f"{args.action} complete. Application directory: {root}")
    print("Project libraries and backups were left in place.")


if __name__ == "__main__":
    main()
