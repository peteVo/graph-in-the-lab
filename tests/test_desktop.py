import subprocess
import tarfile
import zipfile
from pathlib import Path

import pytest
from fastapi.staticfiles import StaticFiles
from httpx import ASGITransport, AsyncClient

from backend.app import create_app
from scripts import smoke_desktop
from scripts.package_desktop import checksum


def test_native_launch_reports_writes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def launch(*args: object, **kwargs: object) -> subprocess.CompletedProcess[str]:
        (tmp_path / "extra.txt").write_text("unexpected")
        return subprocess.CompletedProcess(
            [], 0, stdout="Native create, save, reopen and layout passed"
        )

    monkeypatch.setattr(subprocess, "run", launch)
    with pytest.raises(RuntimeError, match="extra.txt"):
        smoke_desktop.native(tmp_path)


def test_checksum_precedes_extraction(tmp_path: Path) -> None:
    archive = tmp_path / "build"
    archive.write_bytes(b"original")
    Path(str(archive) + ".sha256").write_text(f"{checksum(archive)}  build\n")
    archive.write_bytes(b"changed")
    with pytest.raises(ValueError, match="Checksum mismatch"):
        smoke_desktop.unpack(archive, tmp_path / "out")
    assert not (tmp_path / "out").exists()


@pytest.mark.parametrize("windows", [False, True])
def test_archive_cannot_escape(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, windows: bool
) -> None:
    monkeypatch.setattr(smoke_desktop, "WINDOWS", windows)
    archive = tmp_path / "build"
    if windows:
        with zipfile.ZipFile(archive, "w") as zipped:
            zipped.writestr("../escaped", "file")
    else:
        with tarfile.open(archive, "w:gz") as packed:
            packed.addfile(tarfile.TarInfo("../escaped"))
    Path(str(archive) + ".sha256").write_text(f"{checksum(archive)}  build\n")
    with pytest.raises((ValueError, tarfile.OutsideDestinationError)):
        smoke_desktop.unpack(archive, tmp_path / "out")
    assert not (tmp_path / "escaped").exists()


@pytest.mark.anyio
async def test_packaged_html_policy(tmp_path: Path) -> None:
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text("<html>workbench</html>")
    app = create_app(tmp_path / "library.db")
    app.mount("/", StaticFiles(directory=web, html=True))
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://127.0.0.1:17341"
    ) as client:
        response = await client.get("/")
        assert response.text == "<html>workbench</html>"
        policy = response.headers["content-security-policy"]
        assert "default-src 'self'" in policy
        assert "connect-src 'self'" in policy
        assert "frame-ancestors 'none'" in policy
        assert (await client.get("/", headers={"origin": "null"})).status_code == 403
        assert (await client.get("/api/health")).status_code == 200
