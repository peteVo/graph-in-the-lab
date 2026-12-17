"""Opt-in live checks. No external records are written to disk."""

import argparse
import os

from backend.biology.models import BiologyQuery, Source
from backend.biology.service import BiologyService


def run() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", required=True)
    parser.parse_args()
    client = BiologyService()
    examples: dict[Source, list[str]] = {
        "string": ["HBA1", "HBB"],
        "uniprot": ["P69905"],
        "reactome": ["R-HSA-109582"],
    }
    if os.environ.get("GRAPH_IN_THE_LAB_BIOGRID_KEY"):
        examples["biogrid"] = ["HBA1"]
    else:
        print("BioGRID skipped. No API key configured.")
    failures = []
    for provider, ids in examples.items():
        try:
            result = client.preview(
                BiologyQuery(source=provider, taxon="9606", identifiers=ids, live=True)
            )
            graph = result.graph
            if len(result.mapping) != len(ids) or (
                provider != "uniprot" and not graph.edges
            ):
                raise ValueError("Missing associations or mappings.")
            print(
                provider,
                graph.attributes["source_version"],
                len(graph.nodes),
                "nodes",
                len(graph.edges),
                "links",
            )
        except ValueError as error:
            print(provider, str(error))
            failures.append(provider)
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    run()
