"""Two independent fictional ecology exercises. See docs/FOOD-WEBS.md."""

from math import exp, fsum, log
from typing import Literal

from pydantic import Field, field_validator

from backend.graph import Edge, Graph, GraphModel, GraphSettings, Node, Position
from backend.project_models import graph_digest

Species = Literal["Reed", "Moss", "Snail", "Mite", "Darter", "Skimmer"]
ABUNDANCE: dict[Species, int] = {
    "Reed": 40,
    "Moss": 40,
    "Snail": 10,
    "Mite": 10,
    "Darter": 2,
    "Skimmer": 3,
}
DIET: dict[Species, set[Species]] = {
    "Reed": set(),
    "Moss": set(),
    "Snail": {"Reed"},
    "Mite": {"Moss"},
    "Darter": {"Snail"},
    "Skimmer": {"Snail", "Mite"},
}


class RemovalQuery(GraphModel):
    removed: list[Species] = Field(max_length=6)

    @field_validator("removed")
    @classmethod
    def unique(cls, value: list[Species]) -> list[Species]:
        if len(set(value)) != len(value):
            raise ValueError("Select each species at most once.")
        return sorted(value)


class Diversity(GraphModel):
    survivors: list[Species]
    richness: int
    persistence: float
    shannon: float | None


class FoodWebReport(GraphModel):
    query: RemovalQuery
    graph: Graph
    graph_sha256: str
    reference: Diversity
    comparison: Diversity
    losses: list[list[Species]]


def _diversity(alive: set[Species]) -> Diversity:
    ids = sorted(alive)
    total = sum(ABUNDANCE[name] for name in ids)
    proportions = [ABUNDANCE[name] / total for name in ids]
    entropy = fsum(-p * log(p) for p in proportions) if ids else None
    return Diversity(
        survivors=ids,
        richness=len(ids),
        persistence=len(ids) / len(ABUNDANCE),
        shannon=entropy,
    )


def removal_cascade(query: RemovalQuery) -> FoodWebReport:
    alive = set(ABUNDANCE)
    reference = _diversity(alive)
    losses = []
    wave = set(query.removed)
    while wave:
        losses.append(sorted(wave))
        alive -= wave
        wave = {name for name in alive if DIET[name] and not DIET[name] & alive}
    lost_at = {name: step for step, names in enumerate(losses) for name in names}
    nodes = []
    positions: dict[str, Position] = {}
    edges = []
    for i, name in enumerate(ABUNDANCE):
        role = ("producer", "grazer", "predator")[i // 2]
        nodes.append(
            Node(
                id=name,
                label=name,
                attributes={
                    "role": role,
                    "abundance": ABUNDANCE[name],
                    "lost_round": lost_at.get(name),
                    "outcome": "survives"
                    if name in alive
                    else "removed"
                    if name in query.removed
                    else "secondary loss",
                },
            )
        )
        positions[name] = Position(x=4 * (i % 2), y=3 * (i // 2))
        for food in sorted(DIET[name]):
            edges.append(Edge(id=f"{food}.{name}", source=food, target=name))
    graph = Graph(
        name="Fictional food web",
        settings=GraphSettings(directed=True),
        nodes=nodes,
        edges=edges,
        positions=positions,
        attributes={
            "model": "food-web-1",
            "synthetic": True,
            "direction": "food to consumer",
            "settings": query.model_dump_json(),
        },
    )
    return FoodWebReport(
        query=query,
        graph=graph,
        graph_sha256=graph_digest(graph),
        reference=reference,
        comparison=_diversity(alive),
        losses=losses,
    )


class PredatorQuery(GraphModel):
    prey: float = Field(ge=0.5, le=2)
    predator: float = Field(ge=0.5, le=2)


class PopulationSample(GraphModel):
    time: float
    prey: float
    predator: float


class PredatorReport(GraphModel):
    query: PredatorQuery
    graph: Graph
    graph_sha256: str
    samples: list[PopulationSample]
    reference: float
    prey_deviation: float
    predator_deviation: float
    invariant_drift: float
    method: str


def _advance(u: float, v: float, h: float) -> tuple[float, float]:
    def rate(a: float, b: float) -> tuple[float, float]:
        return 1 - exp(b), exp(a) - 1

    a, b = rate(u, v)
    c, d = rate(u + h * a / 2, v + h * b / 2)
    e, f = rate(u + h * c / 2, v + h * d / 2)
    g, k = rate(u + h * e, v + h * f)
    return u + h * (a + 2 * c + 2 * e + g) / 6, v + h * (b + 2 * d + 2 * f + k) / 6


def predator_prey(query: PredatorQuery) -> PredatorReport:
    u, v = log(query.prey), log(query.predator)
    initial = query.prey - u + query.predator - v
    drift = 0.0
    samples = []
    for i in range(2001):
        if i:
            u, v = _advance(u, v, 0.01)
        if i % 10 == 0:
            x, y = exp(u), exp(v)
            samples.append(PopulationSample(time=i / 100, prey=x, predator=y))
            drift = max(drift, abs(x - u + y - v - initial))
    graph = Graph(
        name="Predator and prey",
        settings=GraphSettings(directed=True),
        nodes=[
            Node(
                id=name,
                label=name.title(),
                attributes={"initial": value, "reference": 1},
            )
            for name, value in (("prey", query.prey), ("predator", query.predator))
        ],
        edges=[Edge(id="feeding", source="prey", target="predator")],
        attributes={
            "synthetic": True,
            "model": "lotka-volterra-1",
            "direction": "food to consumer",
            "settings": query.model_dump_json(),
            "coefficients": "All equal to 1",
        },
    )
    return PredatorReport(
        query=query,
        graph=graph,
        graph_sha256=graph_digest(graph),
        samples=samples,
        reference=1,
        prey_deviation=max(abs(s.prey - 1) for s in samples),
        predator_deviation=max(abs(s.predator - 1) for s in samples),
        invariant_drift=drift,
        method="RK4 in log coordinates, h=0.01, sample every 0.1",
    )
