"""Generate trusted fixtures and run only their code in an isolated environment."""

import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

from backend.app import create_app
from tests.test_research_export import complete


def verify() -> None:
    with TemporaryDirectory() as directory:
        root = Path(directory)
        with TestClient(create_app(root / "fixtures.db")) as client:
            for model in ("robustness", "sir"):
                url = complete(client, model)
                for extension in ("py", "ipynb"):
                    response = client.post(f"{url}/export/{extension}", json={})
                    response.raise_for_status()
                    (root / f"{model}.{extension}").write_bytes(response.content)
        subprocess.run(
            [
                "uv",
                "run",
                "--locked",
                "--isolated",
                "--only-group",
                "notebooks",
                "python",
                "-I",
                "scripts/check_notebooks.py",
                str(root),
            ],
            timeout=240,
            check=True,
        )


if __name__ == "__main__":
    verify()
