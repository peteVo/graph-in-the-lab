"""Assemble the current host's portable distribution from locked dependencies."""

import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import tomllib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESKTOP = ROOT / "apps/desktop"
WINDOWS = sys.platform == "win32"
EXE = "graph-in-the-lab" + (".exe" if WINDOWS else "")
PYTHON = Path("runtime/python.exe" if WINDOWS else "runtime/bin/python3")
VERSION = (ROOT / ".python-version").read_text().strip()


def checksum(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


# Some published crate archives omit the enclosing repository's license.
# Pin fallbacks to reviewed package versions so updates require a new check.
EXTRA_NOTICES = {
    ("alloc-stdlib", "0.3.0"): "rust-alloc-no-stdlib.txt",
    ("dlopen2", "0.8.2"): "dlopen2.txt",
    ("dlopen2_derive", "0.4.3"): "dlopen2.txt",
    ("libappindicator-sys", "0.10.0"): "libappindicator.txt",
    ("selectors", "0.41.0"): "MPL-2.0.txt",
    ("webview2-com", "0.39.1"): "webview2-rs.txt",
    ("webview2-com-macros", "0.8.1"): "webview2-rs.txt",
    ("webview2-com-sys", "0.39.1"): "webview2-rs.txt",
}


def crate_notices(crate: dict[str, str]) -> list[Path]:
    notices = [
        path
        for path in sorted(Path(crate["manifest_path"]).parent.iterdir())
        if path.is_file()
        and path.name.upper().startswith(("LICENSE", "LICENCE", "NOTICE", "COPYING"))
    ]
    supplement = EXTRA_NOTICES.get((crate["name"], crate["version"]))
    if supplement:
        notices.append(DESKTOP / "notices" / supplement)
    if (crate["name"], crate["version"]) == ("webview2-com-sys", "0.39.1"):
        notices.append(DESKTOP / "notices/WebView2Loader.txt")
    if not notices or not any(path.stat().st_size for path in notices):
        raise ValueError(f"Check license for {crate['name']} {crate['version']}")
    return notices


def rust_notices(destination: Path) -> None:
    version = subprocess.check_output(["rustc", "-vV"], text=True)
    target = next(
        line[6:] for line in version.splitlines() if line.startswith("host: ")
    )
    metadata = json.loads(
        subprocess.check_output(
            [
                "cargo",
                "metadata",
                "--locked",
                "--format-version",
                "1",
                "--filter-platform",
                target,
            ],
            cwd=DESKTOP,
        )
    )
    with destination.open("w", encoding="utf-8") as output:
        for crate in metadata["packages"]:
            if crate["source"] is None:
                continue
            print(crate["name"], crate["version"], crate["license"], file=output)
            print(crate["repository"], file=output)
            print(
                f"https://crates.io/crates/{crate['name']}/{crate['version']}",
                file=output,
            )
            for path in crate_notices(crate):
                print(path.read_text(encoding="utf-8", errors="replace"), file=output)


def runtime(bundle: Path, cache: Path, ml: bool) -> Path:
    subprocess.run(
        [
            "uv",
            "python",
            "install",
            "--no-bin",
            "--no-registry",
            "--install-dir",
            cache,
            VERSION,
        ],
        check=True,
    )
    machine = "windows" if WINDOWS else "linux"
    (source,) = cache.glob(f"cpython-{VERSION}-{machine}-x86_64-*")
    shutil.copytree(
        source,
        bundle / "runtime",
        symlinks=not WINDOWS,
        ignore=shutil.ignore_patterns(
            "__pycache__", "pip", "pip3*", "pip-*.dist-info", "pip.exe"
        ),
    )
    interpreter = bundle / PYTHON
    site = Path(
        subprocess.check_output(
            [
                interpreter,
                "-I",
                "-B",
                "-c",
                "import sysconfig;print(sysconfig.get_path('purelib'))",
            ],
            text=True,
        ).strip()
    )
    if not site.resolve().is_relative_to(bundle.resolve()):
        raise RuntimeError("The Python installation is not relocatable")
    locked = bundle / "requirements.txt"
    subprocess.run(
        [
            "uv",
            "export",
            "--locked",
            "--no-dev",
            "--no-emit-project",
            "--no-header",
            *(["--extra", "ml", "--no-emit-package", "torch"] if ml else []),
            "-o",
            locked,
            "--quiet",
        ],
        check=True,
    )
    if ml:
        # Keep the CPU-only wheel source exclusive to torch, as in pyproject.toml.
        packages = tomllib.loads((ROOT / "uv.lock").read_text())["package"]
        torch = next(package for package in packages if package["name"] == "torch")
        target = "win_amd64" if WINDOWS else "manylinux_2_28_x86_64"
        (wheel,) = (
            w
            for w in torch["wheels"]
            if w["url"].endswith(f"-cp314-cp314-{target}.whl")
        )
        with locked.open("a", encoding="utf-8") as output:
            print(f"\ntorch @ {wheel['url']} --hash={wheel['hash']}", file=output)
    subprocess.run(
        [
            "uv",
            "pip",
            "install",
            "--python",
            interpreter,
            "--target",
            site,
            "--link-mode",
            "copy",
            "--no-deps",
            "--only-binary",
            ":all:",
            "--require-hashes",
            "-r",
            locked,
        ],
        check=True,
    )
    # GHSA-rr9w-vmjp-9cg9. Omit the unused ImageMath wrapper and native
    # extension from the private runtime. The original wheels stay intact.
    pil = site / "PIL"
    (pil / "ImageMath.py").unlink()
    for extension in pil.glob("_imagingmath.*"):
        extension.unlink()
    return site


def package_installer(archive: Path, name: str) -> None:
    extension = ".exe" if WINDOWS else ".run"
    bootstrap = DESKTOP / "target/release" / ("install.exe" if WINDOWS else "install")
    setup = archive.with_name(name + "-setup" + extension)
    digest = checksum(archive)
    with setup.open("wb") as target:
        for path in (bootstrap, archive):
            with path.open("rb") as source:
                shutil.copyfileobj(source, target)
        target.write(bytes.fromhex(digest))
        target.write(archive.stat().st_size.to_bytes(8, "little"))
    setup.chmod(0o755)
    revision = subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True
    ).strip()
    dirty = bool(
        subprocess.check_output(
            ["git", "status", "--porcelain"], cwd=ROOT, text=True
        ).strip()
    )
    hashes = {archive.name: digest, setup.name: checksum(setup)}
    for file, value in hashes.items():
        archive.with_name(file + ".sha256").write_text(
            f"{value}  {file}\n", encoding="ascii", newline="\n"
        )
        print(file, value)
    archive.with_name(name + ".json").write_text(
        json.dumps({"commit": revision, "dirty": dirty, "sha256": hashes}, indent=2)
        + "\n",
        encoding="utf-8",
        newline="\n",
    )


def build(ml: bool) -> None:
    if sys.platform not in {"linux", "win32"} or platform.machine().lower() not in {
        "amd64",
        "x86_64",
    }:
        raise SystemExit("Build on x86-64 Windows or Linux")
    os.chdir(ROOT)
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    cache = Path(os.environ.get("GITL_PYTHON_CACHE", dist / "python-cache")).resolve()
    name = f"graph-in-the-lab-{sys.platform}-x64" + ("-ml" if ml else "")
    with tempfile.TemporaryDirectory(dir=dist) as directory:
        bundle = Path(directory) / "graph-in-the-lab"
        bundle.mkdir()
        site = runtime(bundle, cache, ml)
        package = site / "backend"
        # Ship only versioned sources and docs. A developer may keep private
        # datasets or notes alongside the tracked examples.
        files = subprocess.check_output(
            ["git", "ls-files", "-z", "--", "backend", "docs"]
        )
        for path in files.split(b"\0"):
            if not path:
                continue
            relative = Path(path.decode())
            if relative.is_symlink():
                raise ValueError(f"Unexpected symlink in package input: {relative}")
            base = site if relative.parts[0] == "backend" else bundle
            target = base / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(relative, target)
        if not (package / "desktop.py").exists():
            raise SystemExit("Include the desktop entry point in the source checkout")
        shutil.copytree(ROOT / "apps/web/dist", package / "web")
        shutil.copy2(DESKTOP / "target/release" / EXE, bundle / EXE)
        (bundle / "apps/desktop/notices").mkdir(parents=True)
        shutil.copy2(DESKTOP / "notices/README.md", bundle / "apps/desktop/notices")
        shutil.copy2(ROOT / "LICENSE", bundle)
        shutil.copy2(ROOT / "scripts/install_desktop.py", bundle / "install.py")
        shutil.copy2(DESKTOP / "sigma-LICENSE.txt", bundle)
        shutil.copy2(package / "web/web-licenses.md", bundle)
        readme = (bundle / "docs/DESKTOP.md").read_text(encoding="utf-8")
        (bundle / "README.md").write_text(
            re.sub(r"\]\(([A-Z-]+\.md)\)", r"](docs/\1)", readme), encoding="utf-8"
        )
        credits = Path("backend/ml/data/README.md")
        (bundle / credits).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(site / credits, bundle / credits)
        rust_notices(bundle / "rust-notices.txt")
        if WINDOWS:
            (bundle / "browser.cmd").write_text(
                '@echo off\n"%~dp0runtime\\python.exe" -I -B -m backend.desktop\n',
                encoding="ascii",
            )
            archive = dist / (name + ".zip")
            with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zipped:
                for file in bundle.rglob("*"):
                    if file.is_file():
                        zipped.write(file, file.relative_to(directory))
        else:
            launcher = bundle / "browser.sh"
            launcher.write_text(
                "#!/bin/sh\n"
                'exec "$(dirname "$0")/runtime/bin/python3" -I -B -m backend.desktop\n'
            )
            launcher.chmod(0o755)
            archive = dist / (name + ".tar.gz")
            with tarfile.open(archive, "w:gz", compresslevel=3) as tar:
                tar.add(bundle, arcname=bundle.name)
        package_installer(archive, name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ml", action="store_true")
    build(parser.parse_args().ml)
