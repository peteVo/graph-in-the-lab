"""Portable experiment results without external files or application imports."""

import csv
import json
from hashlib import sha256
from importlib.metadata import version
from importlib.resources import files
from io import BytesIO, StringIO
from platform import python_version
from typing import Literal
from zipfile import ZIP_DEFLATED, ZipFile

from backend.experiment_statistics import ExperimentReport
from backend.experiment_store import ExperimentRecord
from backend.graph import Graph, GraphModel
from backend.project_models import BundleRevision, ProjectBundle, graph_digest
from backend.research.figure import figure

ResearchFormat = Literal["csv", "json", "py", "ipynb", "svg", "png", "pdf", "zip"]
MIME = {
    "csv": "text/csv",
    "json": "application/json",
    "py": "text/x-python",
    "ipynb": "application/x-ipynb+json",
    "svg": "image/svg+xml",
    "png": "image/png",
    "pdf": "application/pdf",
    "zip": "application/zip",
}


class ResearchData(GraphModel):
    schema_version: Literal[1] = 1
    experiment: ExperimentRecord
    report: ExperimentReport
    endpoint: str
    topology_sha256: list[str]
    export_environment: dict[str, str]


def topology_digest(graph: Graph) -> str:
    indices = {
        node.id: i for i, node in enumerate(sorted(graph.nodes, key=lambda n: n.id))
    }
    edges = sorted(sorted((indices[e.source], indices[e.target])) for e in graph.edges)
    raw = json.dumps([len(indices), edges], separators=(",", ":")).encode()
    return sha256(raw).hexdigest()


def _csv(data: ResearchData) -> bytes:
    output = StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "cell",
            "repetition",
            "family",
            "strategy",
            "count",
            "probability",
            "nodes",
            "model",
            "pairing",
            "master_seed",
            "graph_seed",
            "process_seed",
            "start_seed",
            "endpoint_type",
            "endpoint",
            "graph_sha256",
            "topology_sha256",
            "parameters_sha256",
            "output_sha256",
            "plan_sha256",
        ]
    )
    record = data.experiment
    design = record.plan.design
    for i, (job, result) in enumerate(
        zip(record.plan.runs, record.results, strict=True)
    ):
        writer.writerow(
            [
                1 + i // design.repetitions,
                job.repetition,
                job.cell.family,
                job.cell.strategy,
                job.cell.count,
                job.cell.probability,
                design.nodes,
                design.sweep.model,
                design.pairing,
                design.master_seed,
                job.graph_seed,
                job.process_seed,
                job.start_seed,
                data.endpoint,
                result.endpoint,
                job.manifest.graph_sha256,
                data.topology_sha256[i],
                job.manifest.parameters_sha256,
                result.output_sha256,
                record.plan_sha256,
            ]
        )
    return output.getvalue().encode()


def _code(data: ResearchData, notebook: bool) -> bytes:
    template = (
        files("backend.research")
        .joinpath("reproduce.py.txt")
        .read_text(encoding="utf-8")
    )
    # Encode the JSON as one quoted, ASCII-only Python literal. Split the trusted
    # template before inserting any user text so cell markers cannot be injected.
    payload = ascii(data.model_dump_json())
    manifest = data.experiment.plan.runs[0].manifest
    requirements = (
        f"Python {manifest.python_version} and NetworkX {manifest.networkx_version}"
    )
    if not notebook:
        return (
            f"# Requires {requirements}\n" + template.replace("__PAYLOAD__", payload)
        ).encode()
    cells: list[dict[str, object]] = [
        {
            "id": "overview",
            "cell_type": "markdown",
            "metadata": {},
            "source": f"# Reproduce synthetic network endpoints\n\nUse {requirements}. "
            "Run the cells in order. Each repetition is one observation. "
            "Synthetic classroom examples have no clinical interpretation.",
        }
    ]
    for i, chunk in enumerate(template.split("\n# %% ")):
        if i:
            title, chunk = chunk.split("\n", 1)
            cells.append(
                {
                    "id": f"title-{i}",
                    "cell_type": "markdown",
                    "metadata": {},
                    "source": f"## {title}",
                }
            )
        cells.append(
            {
                "id": f"code-{i}",
                "cell_type": "code",
                "metadata": {},
                "execution_count": None,
                "outputs": [],
                "source": chunk.strip().replace("__PAYLOAD__", payload),
            }
        )
    return json.dumps(
        {
            "nbformat": 4,
            "nbformat_minor": 5,
            "cells": cells,
            "metadata": {
                "kernelspec": {
                    "name": "python3",
                    "language": "python",
                    "display_name": "Python 3",
                }
            },
        },
        indent=2,
    ).encode()


def _archive(data: ResearchData, graphs: list[Graph]) -> bytes:
    manifest = data.experiment.plan.runs[0].manifest
    members = {
        "results.csv": _csv(data),
        "results.json": data.model_dump_json(indent=2).encode(),
        "reproduce.py": _code(data, False),
        "reproduce.ipynb": _code(data, True),
        "requirements.txt": (
            f"# Python {manifest.python_version}\n"
            f"networkx=={manifest.networkx_version}\n"
        ).encode(),
        "README.txt": (
            b"Use the Python version in requirements.txt. Install the pinned "
            b"dependency and run python reproduce.py, or run the notebook cells "
            b"in order. Both check network topologies, endpoints and means.\n"
            b"Each CSV row represents a repetition. Cell numbers start at 1. "
            b"JSON report indices start at 0. Comparisons are exploratory. "
            b"Intervals are pointwise. Classroom models have no clinical use.\n"
            b"To open one network, import its project through Import and backup. "
            b"Project filenames use the graph SHA-256 from the CSV.\n"
        ),
    }
    for kind in ("png", "svg", "pdf"):
        members[f"endpoints.{kind}"] = figure(data.report, kind)
    for graph in graphs:
        digest = graph_digest(graph)
        name = f"projects/{digest}.graphproject.json"
        if name not in members:
            project = ProjectBundle(
                description="Synthetic experiment input",
                revisions=[BundleRevision(revision=1, graph=graph, sha256=digest)],
            )
            members[name] = project.model_dump_json().encode()
    members["SHA256SUMS"] = "".join(
        f"{sha256(raw).hexdigest()}  {name}\n" for name, raw in sorted(members.items())
    ).encode()
    buffer = BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_DEFLATED) as bundle:
        for name, raw in members.items():
            bundle.writestr(name, raw)
    return buffer.getvalue()


def export_results(
    kind: ResearchFormat,
    record: ExperimentRecord,
    analysis: ExperimentReport,
    graphs: list[Graph],
) -> bytes:
    if analysis.plan_sha256 != record.plan_sha256:
        raise ValueError("The report belongs to another design.")
    if kind == "svg" or kind == "png" or kind == "pdf":
        return figure(analysis, kind)
    if len(graphs) != len(record.plan.runs) or any(
        graph_digest(g) != job.manifest.graph_sha256
        for g, job in zip(graphs, record.plan.runs, strict=True)
    ):
        raise ValueError("The inputs do not match the saved experiment.")
    data = ResearchData(
        experiment=record,
        report=analysis,
        endpoint="largest_original"
        if record.plan.design.sweep.model == "robustness"
        else "ever_infectious_fraction",
        topology_sha256=[topology_digest(graph) for graph in graphs],
        export_environment={
            "python": python_version(),
            **{
                name: version(name)
                for name in (
                    "networkx",
                    "numpy",
                    "scipy",
                    "matplotlib",
                    "pydantic",
                    "fastapi",
                )
            },
        },
    )
    if kind == "csv":
        return _csv(data)
    if kind == "json":
        return data.model_dump_json(indent=2).encode()
    if kind in ("py", "ipynb"):
        return _code(data, kind == "ipynb")
    return _archive(data, graphs)
