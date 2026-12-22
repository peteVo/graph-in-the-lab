"""Stage trusted CI artifacts for offline signing without publishing them."""

import argparse
import json
import re
import shutil
import tempfile
from pathlib import Path

from scripts.package_desktop import ROOT, checksum


def assets(platform: str, ml: bool = False) -> tuple[str, str, str]:
    base = f"graph-in-the-lab-{platform}-x64" + ("-ml" if ml else "")
    archive, setup = (".zip", ".exe") if platform == "win32" else (".tar.gz", ".run")
    return base + archive, base + "-setup" + setup, base + ".json"


def stage(source: Path, destination: Path, revision: str, ml: bool) -> None:
    if not re.fullmatch("[0-9a-f]{40}", revision):
        raise ValueError("Provide the full tested Git commit")
    inputs = []
    for platform in ("linux", "win32"):
        for optional in [False, True] if ml else [False]:
            archive, installer, report = assets(platform, optional)
            matches = list(source.rglob(report))
            if len(matches) != 1:
                raise ValueError(f"Expected exactly one {report}")
            manifest = matches[0]
            info = json.loads(manifest.read_text(encoding="utf-8"))
            if (
                info["commit"] != revision
                or info["dirty"] is not False
                or set(info["sha256"])
                != {
                    archive,
                    installer,
                }
            ):
                raise ValueError(f"Unexpected revision or assets in {report}")
            inputs.append(manifest)
            for name in (archive, installer):
                asset = manifest.with_name(name)
                sidecar = asset.with_name(name + ".sha256")
                digest = checksum(asset)
                if info["sha256"][name] != digest or sidecar.read_text().split() != [
                    digest,
                    name,
                ]:
                    raise ValueError(f"Checksum mismatch: {name}")
                inputs.extend([asset, sidecar])
    if destination.exists():
        raise FileExistsError(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as directory:
        staged = Path(directory) / "assets"
        staged.mkdir()
        for path in [*inputs, ROOT / "LICENSE", ROOT / "docs/RELEASE-NOTES.md"]:
            shutil.copy2(path, staged / path.name)
        lines = [
            f"{checksum(path)}  {path.name}\n" for path in sorted(staged.iterdir())
        ]
        (staged / "SHA256SUMS").write_text(
            "".join(lines), encoding="ascii", newline="\n"
        )
        staged.rename(destination)
    print(f"Staged {len(lines)} files for {revision}. Unsigned and unpublished.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("revision")
    parser.add_argument(
        "--ml", action="store_true", help="Require both additional CPU builds"
    )
    args = parser.parse_args()
    stage(args.source, args.destination, args.revision, args.ml)
