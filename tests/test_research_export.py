import csv
import json
import subprocess
import sys
from hashlib import sha256
from io import BytesIO, StringIO
from pathlib import Path
from time import monotonic, sleep
from zipfile import ZipFile

import pytest
from PIL import Image

from backend.app import create_app
from backend.project_models import ProjectBundle
from backend.research.export import MIME, ResearchData
from tests.loopback import TestClient

# Includes quotes, code-like syntax and a notebook delimiter as inert data.
NAME = """=SUM(1,2)');raise RuntimeError('unexpected')
# %% hello"""


def complete(client: TestClient, model: str) -> str:
    sweep = (
        {
            "model": "robustness",
            "counts": [3],
            "strategies": [
                "random",
                "degree",
                "adaptive_degree",
                "betweenness",
                "adaptive_betweenness",
            ],
        }
        if model == "robustness"
        else {
            "model": "sir",
            "counts": [0, 3],
            "probabilities": [0.0, 0.35, 1.0],
            "strategies": ["random", "degree"],
        }
    )
    spec = {
        "name": NAME,
        "nodes": 10,
        "master_seed": 2026,
        "families": ["er", "ba", "ws"],
        "pairing": "paired",
        "repetitions": 2,
        "sweep": sweep,
        "sample_size": 15 if model == "sir" else None,
    }
    base = "/api/experiments"
    preview = client.post(base + "/preview", json=spec).json()
    response = client.post(
        base, json={"design": spec, "expected_sha256": preview["plan_sha256"]}
    )
    url = base + "/" + str(response.json()["id"])
    deadline = monotonic() + 25
    while monotonic() < deadline:
        record = client.get(url).json()
        if all(r["status"] == "completed" for r in record["results"]):
            return url
        sleep(0.1)
    pytest.fail("The export fixture did not finish")


@pytest.mark.parametrize("model", ["robustness", "sir"])
def test_export_bundle_and_run_program(
    tmp_path: Path, model: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Keep figure exports independent of Pillow's ImageMath (GHSA-rr9w-vmjp-9cg9).
    for module in ("PIL.ImageMath", "PIL._imagingmath"):
        assert module not in sys.modules
        monkeypatch.setitem(sys.modules, module, None)
    with TestClient(create_app(tmp_path / "data")) as client:
        url = complete(client, model)
        options = {"reference": 1, "resamples": 1000}
        response = client.post(url + "/export/zip", json=options)
        assert (
            response.status_code == 200
            and response.headers["content-type"] == MIME["zip"]
        )
        with ZipFile(BytesIO(response.content)) as bundle:
            sums = bundle.read("SHA256SUMS").decode().splitlines()
            assert len(sums) == len(bundle.namelist()) - 1
            for line in sums:
                digest, member = line.split("  ")
                assert sha256(bundle.read(member)).hexdigest() == digest
                assert ".." not in member and not member.startswith("/")
            data = ResearchData.model_validate_json(bundle.read("results.json"))
            assert data.experiment.plan.design.name == NAME
            assert (
                data.report.options.reference == 1
                and data.report.options.resamples == 1000
            )
            assert data.experiment.plan.digest() == data.report.plan_sha256
            rows = list(csv.DictReader(StringIO(bundle.read("results.csv").decode())))
            assert len(rows) == 30 and NAME not in str(rows)
            for i, row in enumerate(rows):
                assert float(row["endpoint"]) == data.experiment.results[i].endpoint
                assert row["topology_sha256"] == data.topology_sha256[i]
                payload = bundle.read(
                    f"projects/{row['graph_sha256']}.graphproject.json"
                )
                project = ProjectBundle.model_validate_json(payload)
                assert project.revisions[0].sha256 == row["graph_sha256"]
            assert bundle.read("endpoints.pdf").startswith(b"%PDF-")
            assert b"<svg" in bundle.read("endpoints.svg")
            assert data.report.plan_sha256.encode() in bundle.read("endpoints.svg")
            with Image.open(BytesIO(bundle.read("endpoints.png"))) as image:
                assert image.width > 3000 and image.info["dpi"][0] == pytest.approx(
                    300, abs=0.1
                )
            notebook = json.loads(bundle.read("reproduce.ipynb"))
            assert len(notebook["cells"]) == 12
            program = tmp_path / "reproduce.py"
            program.write_bytes(bundle.read("reproduce.py"))
            result = subprocess.run(
                [sys.executable, "-I", str(program)],
                cwd=tmp_path,
                timeout=30,
                check=True,
                capture_output=True,
                text=True,
            )
            assert "Verified 30 endpoints and 15 cell means" in result.stdout
        assert (
            client.post(url + "/export/zip", json={"reference": 31}).status_code == 400
        )


def test_individual_downloads(tmp_path: Path) -> None:
    with TestClient(create_app(tmp_path / "data")) as client:
        url = complete(client, "robustness")
        for kind, mime in MIME.items():
            if kind == "zip":
                continue
            response = client.post(f"{url}/export/{kind}", json={})
            assert response.headers["content-type"].startswith(mime)
            assert response.headers["content-disposition"].endswith(f'.{kind}"')
            assert response.headers["cache-control"] == "no-store" and response.content
        assert client.post(url + "/export/unknown", json={}).status_code == 422
