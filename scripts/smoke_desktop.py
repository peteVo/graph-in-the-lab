"""Extract and exercise an archive produced by this checkout's packaging job."""

import argparse
import os
import socket
import subprocess
import tarfile
import tempfile
import zipfile
from pathlib import Path
from queue import Queue
from threading import Thread

from scripts.package_desktop import EXE, PYTHON, ROOT, WINDOWS, checksum


def unpack(archive: Path, dest: Path) -> Path:
    expected = Path(str(archive) + ".sha256").read_text().split()[0]
    if checksum(archive) != expected:
        raise ValueError("Checksum mismatch")
    if WINDOWS:
        with zipfile.ZipFile(archive) as source:
            for name in source.namelist():
                if not (dest / name).resolve().is_relative_to(dest.resolve()):
                    raise ValueError("Invalid archive path")
            source.extractall(dest)
    else:
        with tarfile.open(archive) as packed:
            packed.extractall(dest, filter="data")
    bundle = dest / "graph-in-the-lab"
    if (bundle / "LICENSE").read_bytes() != (ROOT / "LICENSE").read_bytes():
        raise ValueError("Project license differs from the checkout")
    runtime = bundle / "runtime"
    if any(runtime.rglob("ImageMath.py")) or any(runtime.rglob("_imagingmath.*")):
        raise ValueError("Unexpected Pillow ImageMath module in packaged runtime")
    if not any(
        p.is_file() and p.stat().st_size
        for p in (runtime / "LICENSE.txt", *runtime.glob("lib/python*/LICENSE.txt"))
    ):
        raise ValueError("Missing Python license")
    wheels = list(runtime.rglob("*.dist-info"))
    if not wheels:
        raise ValueError("Missing Python package metadata")
    for wheel in wheels:
        if not any(
            p.name.upper().startswith(("LICENSE", "LICENCE", "COPYING", "NOTICE"))
            and p.is_file()
            and p.stat().st_size
            for p in wheel.rglob("*")
        ):
            raise ValueError(f"Check license for {wheel.name}")
    print(f"Checked Python runtime and {len(wheels)} wheel notices", flush=True)
    for notice in (
        "rust-notices.txt",
        "web-licenses.md",
        "sigma-LICENSE.txt",
        "backend/ml/data/README.md",
    ):
        if not (bundle / notice).read_text(encoding="utf-8").strip():
            raise ValueError(f"Empty notice: {notice}")
    return bundle


def browser(bundle: Path, ml: bool, full: bool, *, layouts_only: bool = False) -> None:
    with subprocess.Popen(
        [bundle / PYTHON, "-I", "-B", "-m", "backend.desktop", "--managed", "--smoke"],
        cwd=bundle,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    ) as process:
        assert process.stdout and process.stdin
        try:
            startup: Queue[str] = Queue()
            output = process.stdout
            Thread(target=lambda: startup.put(output.readline()), daemon=True).start()
            ready = startup.get(timeout=60).strip()
            if not ready.startswith("READY "):
                raise RuntimeError(f"No startup confirmation. Got {ready!r}")
            port = int(ready.split()[1])
            env = dict(
                os.environ,
                GRAPH_IN_THE_LAB_PACKAGE_TEST_PORT=str(port),
                GRAPH_IN_THE_LAB_TEST_ML="1" if ml else "0",
            )
            specs = (
                []
                if full
                else ["editor", "algorithms", "projects", "simulation", "explore"]
            )
            if ml and not full:
                specs.append("training")
            if layouts_only:
                specs = ["explore"]
            subprocess.run(
                [
                    "node",
                    ROOT / "node_modules/@playwright/test/cli.js",
                    "test",
                    *(f"{name}.spec.ts" for name in specs),
                ],
                check=True,
                cwd=ROOT / "apps/web",
                env=env,
                timeout=900 if full else 420,
            )
        finally:
            process.stdin.close()
            try:
                status = process.wait(15)
            except subprocess.TimeoutExpired:
                process.kill()
                raise
        if status:
            raise RuntimeError(f"Sidecar exit {status}")
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                raise RuntimeError("API still listening after shutdown")


def inventory(bundle: Path) -> dict[Path, tuple[int, int]]:
    """Spot writes during native launch before the slower installer hash check."""
    files = {}
    for path in bundle.rglob("*"):
        stat = path.lstat()
        files[path.relative_to(bundle)] = (stat.st_size, stat.st_mtime_ns)
    return files


def native(bundle: Path) -> str:
    before = inventory(bundle)
    result = subprocess.run(
        [bundle / EXE, "--smoke"],
        cwd=bundle,
        text=True,
        stdout=subprocess.PIPE,
        timeout=330 if os.environ.get("GRAPH_IN_THE_LAB_PROFILE") == "1" else 170,
        check=True,
    )
    print(result.stdout, flush=True)
    if "Native create, save, reopen and layout passed" not in result.stdout:
        raise RuntimeError("The native smoke workflow did not complete")
    after = inventory(bundle)
    changed = sorted(
        str(path)
        for path in before.keys() | after.keys()
        if before.get(path) != after.get(path)
    )
    if changed:
        raise RuntimeError(f"Native launch changed application files: {changed[:15]}")
    return result.stdout


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--mode", choices=("browser", "native", "both"), default="both")
    parser.add_argument(
        "--full", action="store_true", help="Run the entire browser suite"
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="lab test ") as directory:
        extracted = unpack(args.archive.resolve(), Path(directory))
        if args.mode != "browser":
            native(extracted)
        if args.mode != "native":
            browser(extracted, "-ml." in args.archive.name, args.full)
