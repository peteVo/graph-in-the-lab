"""CI helper for the two local synthetic designs from verify_exports."""

import subprocess
import sys
from importlib.util import find_spec
from pathlib import Path

import nbformat
from nbclient import NotebookClient

if find_spec("backend") or find_spec("fastapi"):
    raise RuntimeError("The export check must run outside the application environment.")

root = Path(sys.argv[1])
for model in ("robustness", "sir"):
    expected = "Verified 30 endpoints and 15 cell means"
    result = subprocess.run(
        [sys.executable, "-I", str(root / f"{model}.py")],
        check=True,
        cwd=root,
        capture_output=True,
        text=True,
        timeout=40,
    )
    notebook = nbformat.read(root / f"{model}.ipynb", as_version=4)
    nbformat.validate(notebook)
    executed = NotebookClient(
        notebook,
        timeout=45,
        kernel_name="python3",
        resources={"metadata": {"path": str(root)}},
    ).execute()
    output = "".join(
        o.text for o in executed.cells[-1].outputs if o.output_type == "stream"
    )
    if (
        expected not in result.stdout
        or result.stdout.splitlines() != output.splitlines()
    ):
        raise RuntimeError(f"Different or incomplete outputs for {model}")
    print(f"{model} script and notebook match. {expected}")
