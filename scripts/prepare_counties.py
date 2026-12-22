"""Reproduce the Vermont network from a local 2024 Census adjacency file."""

import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path

SOURCE = "912ca408163016864fe64aaf667b53ad03a19ce4acbc586d3ac508395bdac980"


def prepare(path: Path) -> str:
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE:
        raise ValueError("Expected the pinned 2024 County Adjacency File")
    counties: dict[str, str] = {}
    edges: set[tuple[str, str]] = set()
    with path.open(encoding="utf-8", newline="") as stream:
        for name, code, _, neighbor in csv.reader(stream, delimiter="|"):
            if code.startswith("50") and neighbor.startswith("50"):
                counties[code] = name.removesuffix(" County, VT")
                if code < neighbor:
                    edges.add((code, neighbor))
    if (len(counties), len(edges)) != (14, 27):
        raise ValueError("Unexpected Vermont network")
    data = {"source_hash": SOURCE, "counties": counties, "edges": sorted(edges)}
    return json.dumps(data, sort_keys=True, indent=2) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    sys.stdout.buffer.write(prepare(args.source).encode("utf-8"))
