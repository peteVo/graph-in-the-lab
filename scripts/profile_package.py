"""Profile a trusted local build twice, with and without a competing layout."""

import argparse
import json
import multiprocessing as mp
import os
import platform
import subprocess
import tempfile
from pathlib import Path
from time import monotonic

from scripts.package_desktop import ROOT, WINDOWS, checksum
from scripts.smoke_desktop import browser, native, unpack


def competing_layout(ready, stop) -> None:
    from backend.layouts import LayoutPreviewRequest, preview_layout
    from scripts.benchmark_layouts import grid

    request = LayoutPreviewRequest(graph=grid(15, 16), method="force_directed", seed=42)
    deadline = monotonic() + 720
    while not stop.is_set() and monotonic() < deadline:
        preview_layout(request)
        ready.set()


def machine() -> dict[str, object]:
    if WINDOWS:
        model, memory = (
            subprocess.check_output(
                [
                    "powershell.exe",
                    "-NoProfile",
                    "-Command",
                    "(Get-CimInstance Win32_Processor | Select-Object -First 1).Name; "
                    "(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory",
                ],
                text=True,
            )
            .strip()
            .splitlines()
        )
        ram = int(memory)
    else:
        cpu = Path("/proc/cpuinfo").read_text().splitlines()
        model = next(
            line.split(":", 1)[1].strip()
            for line in cpu
            if line.startswith("model name")
        )
        ram = int(Path("/proc/meminfo").read_text().split()[1]) * 1024
    return dict(
        os=platform.platform(), cpu=model, logical=os.cpu_count(), ram_bytes=ram
    )


def collect(bundle: Path, label: str, dest: Path) -> None:
    prefix = "NATIVE_PROFILE_JSON "
    output = native(bundle)
    records = [
        json.loads(line.removeprefix(prefix))
        for line in output.splitlines()
        if line.startswith(prefix)
    ]
    if [r["nodes"] for r in records] != [240, 1000, 10000]:
        raise RuntimeError("Missing native profile")
    (dest / f"{label}-native.json").write_text(json.dumps(records, indent=2))
    try:
        browser(bundle, ml=False, full=False, layouts_only=True)
    finally:
        rows = [
            json.loads(path.read_text())
            for path in sorted((ROOT / "apps/web/test-results").glob("*/layout-*.json"))
        ]
        (dest / f"{label}-browser.json").write_text(json.dumps(rows, indent=2))
    if sorted((r["nodes"], r["phase"]) for r in rows) != [
        (n, phase) for n in (240, 1000, 10000) for phase in ("first", "repeat")
    ]:
        raise RuntimeError("Missing browser profile")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    archive = args.archive.resolve()
    dest = ROOT / "dist/profile"
    dest.mkdir(parents=True, exist_ok=True)
    os.environ["GRAPH_IN_THE_LAB_PROFILE"] = "1"
    with tempfile.TemporaryDirectory(prefix="lab benchmark ") as directory:
        bundle = unpack(archive, Path(directory))
        info = machine() | {"archive": archive.name, "sha256": checksum(archive)}
        print(info, flush=True)
        (dest / "machine.json").write_text(json.dumps(info, indent=2))
        collect(bundle, "isolated", dest)
        context = mp.get_context("spawn")
        ready, stop = context.Event(), context.Event()
        child = context.Process(
            target=competing_layout, args=(ready, stop), daemon=True
        )
        child.start()
        try:
            if not ready.wait(30):
                raise RuntimeError("Competing layout did not start")
            collect(bundle, "competing", dest)
            if not child.is_alive():
                raise RuntimeError("Competing layout ended early")
        finally:
            stop.set()
            child.join(10)
            if child.is_alive():
                child.terminate()
                child.join()


if __name__ == "__main__":
    main()
