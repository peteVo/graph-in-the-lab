"""Offline datasets and split protocols. See docs/GRAPH-LEARNING.md."""

import csv
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
from random import Random
from typing import Annotated, Literal

import numpy as np
from pydantic import Field, model_validator

from backend.graph import Edge, EntityId, Graph, GraphModel, Node

DatasetName = Literal["clustered", "cross_group", "iris", "wine"]
Protocol = Literal["transductive", "inductive"]
Split = Literal["train", "validation", "test"]
FeatureName = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,40}$")]
Label = Annotated[str, Field(min_length=1, max_length=64)]


class DatasetRequest(GraphModel):
    dataset: DatasetName
    protocol: Protocol
    seed: int = Field(ge=0, le=2**31 - 1)


class Observation(GraphModel):
    id: EntityId
    features: list[float] = Field(min_length=1, max_length=32)
    target: Label


class Dataset(GraphModel):
    title: str
    measurements: list[FeatureName] = Field(min_length=1, max_length=32)
    rows: list[Observation] = Field(min_length=15, max_length=256)
    pairs: list[tuple[int, int]] | None
    credit: str
    license: str
    source: str
    source_hash: str

    @model_validator(mode="after")
    def check_schema(self) -> Dataset:
        if len(set(self.measurements)) != len(self.measurements):
            raise ValueError("Repeated feature name.")
        if len({r.id for r in self.rows}) != len(self.rows):
            raise ValueError("Repeated node ID.")
        if any(len(r.features) != len(self.measurements) for r in self.rows):
            raise ValueError("Each node needs one value per measurement.")
        if len({r.target for r in self.rows}) < 2:
            raise ValueError("At least two classes are needed.")
        if self.pairs is not None and (
            len(set(self.pairs)) != len(self.pairs)
            or any(not 0 <= i < j < len(self.rows) for i, j in self.pairs)
        ):
            raise ValueError(
                "Expected distinct unordered pairs in increasing index order."
            )
        return self


class PreparedData(GraphModel):
    request: DatasetRequest
    data: Dataset
    split: list[Split]
    mean: list[float]
    scale: list[float]
    standardized: list[list[float]]
    pairs: list[tuple[int, int]]

    def indices(self, which: Split) -> list[int]:
        return [i for i, part in enumerate(self.split) if part == which]

    def training_graph(self) -> tuple[list[int], list[tuple[int, int]]]:
        if self.request.protocol == "transductive":
            return list(range(len(self.split))), self.pairs
        train = self.indices("train")
        ids = set(train)
        return train, [(i, j) for i, j in self.pairs if i in ids and j in ids]

    def graph(self) -> Graph:
        nodes = []
        for row, part in zip(self.data.rows, self.split, strict=True):
            node = Node(
                id=row.id,
                label=row.id,
                attributes={"target": row.target, "split": part},
            )
            node.attributes.update(
                zip(self.data.measurements, row.features, strict=True)
            )
            nodes.append(node)
        edges = [
            Edge(id=f"e{i}.{j}", source=nodes[i].id, target=nodes[j].id)
            for i, j in self.pairs
        ]
        return Graph(
            name=self.data.title,
            nodes=nodes,
            edges=edges,
            attributes={
                "method": "node-data-1",
                "source": self.data.source,
                "credit": self.data.credit,
                "license": self.data.license,
                "source_hash": self.data.source_hash,
                "features": ", ".join(self.data.measurements),
                "settings": self.request.model_dump_json(),
                "topology": "Five neighbors in standardized feature space"
                if self.data.pairs is None
                else "Synthetic block graph",
                "protocol": self.request.protocol,
            },
        )


def _synthetic(cross: bool) -> Dataset:
    rng = Random(1729)
    rows = []
    for i in range(90):
        group = i % 3
        features = [rng.gauss(0, 1) + int(group == j) for j in range(3)]
        rows.append(
            Observation(id=f"n{i:03}", features=features, target=f"Group {group + 1}")
        )
    within, between = (0.025, 0.15) if cross else (0.30, 0.025)
    pairs = [
        (i, j)
        for i in range(90)
        for j in range(i + 1, 90)
        if rng.random() < (within if i % 3 == j % 3 else between)
    ]
    data = Dataset(
        title="Cross-group blocks" if cross else "Clustered blocks",
        measurements=["signal_a", "signal_b", "signal_c"],
        rows=rows,
        pairs=pairs,
        credit="graph-in-the-lab",
        license="Original synthetic example",
        source="Independent block draws, Python Random seed 1729",
        source_hash="",
    )
    data.source_hash = sha256(
        data.model_dump_json(exclude={"source_hash"}).encode()
    ).hexdigest()
    return data


def load_dataset(name: DatasetName) -> Dataset:
    if name in ("clustered", "cross_group"):
        return _synthetic(name == "cross_group")
    if name == "iris":
        filename = "bezdekIris.data"
        expected = "36f668d1cbc29a8c2c1128c5d2f0d400fa04ed4dc62d12246f44ce9360360cc0"
        measurements = ["sepal_length", "sepal_width", "petal_length", "petal_width"]
        source = "https://doi.org/10.24432/C56C76"
        credit = "R. Fisher (1936), Iris, UCI Machine Learning Repository"
    else:
        filename = "wine.data"
        expected = "6be6b1203f3d51df0b553a70e57b8a723cd405683958204f96d23d7cd6aea659"
        measurements = [
            "alcohol",
            "malic_acid",
            "ash",
            "ash_alcalinity",
            "magnesium",
            "total_phenols",
            "flavanoids",
            "nonflavanoid_phenols",
            "proanthocyanins",
            "color_intensity",
            "hue",
            "od280_od315",
            "proline",
        ]
        source = "https://doi.org/10.24432/C5PC7J"
        credit = (
            "S. Aeberhard and M. Forina (1992), Wine, UCI Machine Learning Repository"
        )
    raw = Path(__file__).with_name("data").joinpath(filename).read_bytes()
    if sha256(raw).hexdigest() != expected:
        raise ValueError(
            "The teaching table failed its checksum. Restore the source file."
        )
    rows = []
    for i, fields in enumerate(csv.reader(raw.decode("ascii").splitlines())):
        label = fields.pop(-1) if name == "iris" else "Cultivar " + fields.pop(0)
        rows.append(
            Observation(id=f"n{i:03}", features=list(map(float, fields)), target=label)
        )
    return Dataset(
        title=name.title() + " similarity network",
        measurements=measurements,
        rows=rows,
        pairs=None,
        source=source,
        source_hash=expected,
        credit=credit,
        license="CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/",
    )


def assign_splits(rows: list[Observation], seed: int) -> list[Split]:
    groups: dict[tuple[float, ...], list[int]] = defaultdict(list)
    for i, row in enumerate(rows):
        groups[tuple(row.features)].append(i)
    by_label: dict[str, list[list[int]]] = defaultdict(list)
    for group in groups.values():
        label = rows[group[0]].target
        if any(rows[i].target != label for i in group):
            raise ValueError("Conflicting targets for identical feature vectors.")
        by_label[label].append(group)
    split: list[Split] = ["test"] * len(rows)
    rng = Random(seed)
    for label in sorted(by_label):
        members = by_label[label]
        if len(members) < 5:
            raise ValueError("Each class needs five or more distinct feature vectors.")
        rng.shuffle(members)
        train = 3 * len(members) // 5
        validation = len(members) // 5
        for index, group in enumerate(members[: train + validation]):
            for i in group:
                split[i] = "train" if index < train else "validation"
    return split


def prepare(request: DatasetRequest) -> PreparedData:
    data = load_dataset(request.dataset)
    split = assign_splits(data.rows, request.seed)
    train = np.array([part == "train" for part in split])
    x = np.array([row.features for row in data.rows], dtype=np.float64)
    mean = x[train].mean(axis=0)
    scale = x[train].std(axis=0)
    scale[scale == 0] = 1
    z = (x - mean) / scale
    inductive = request.protocol == "inductive"
    if data.pairs is None:
        ranking = list(range(len(split)))
        Random(request.seed ^ 0xB17).shuffle(ranking)
        eligible = [i for i in ranking if not inductive or train[i]]
        pairs: set[tuple[int, int]] = set()
        for i, row in enumerate(z):
            distances = np.sum((z - row) ** 2, axis=1)
            neighbors = sorted(
                (j for j in eligible if j != i), key=lambda j: float(distances[j])
            )
            pairs.update((min(i, j), max(i, j)) for j in neighbors[:5])
        links = sorted(pairs)
    else:
        links = [(i, j) for i, j in data.pairs if not inductive or train[i] or train[j]]
    return PreparedData(
        request=request,
        data=data,
        split=split,
        mean=mean.tolist(),
        scale=scale.tolist(),
        standardized=z.tolist(),
        pairs=links,
    )
