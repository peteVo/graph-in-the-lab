"""Finite, fictional Boolean circuits. See docs/BOOLEAN-CIRCUITS.md."""

from itertools import product
from platform import python_version
from random import Random
from typing import Literal

import networkx as nx
from pydantic import Field, model_validator

from backend.graph import Edge, Graph, GraphModel, GraphSettings, Node
from backend.project_models import graph_digest

Circuit = Literal["mutual", "feedback", "inputs"]
Update = Literal["synchronous", "asynchronous"]
# Each target combines signed input literals by AND. No inputs means memory.
SignedInput = tuple[Literal["+", "-"], str]
RULES: dict[Circuit, tuple[tuple[SignedInput, ...], ...]] = {
    "mutual": ((("-", "B"),), (("-", "A"),)),
    "feedback": ((("-", "B"),), (("+", "A"),)),
    "inputs": ((), (), (("+", "A"), ("-", "B"))),
}
NAMES = {
    "mutual": "Mutual inhibition",
    "feedback": "Negative feedback",
    "inputs": "Two inputs",
}


class CircuitQuery(GraphModel):
    circuit: Circuit
    update: Update
    initial: str = Field(pattern=r"^[01]{2,3}$")
    hold: str | None = Field(default=None, pattern=r"^[ABC][01]$")
    steps: int = Field(default=8, ge=1, le=64)
    seed: int = Field(default=1, ge=0, le=2**31 - 1)

    @model_validator(mode="after")
    def check_shape(self) -> CircuitQuery:
        size = len(RULES[self.circuit])
        if len(self.initial) != size or self.hold and self.hold[0] not in "ABC"[:size]:
            raise ValueError("Check the number of switches and the held switch.")
        return self


class Attractor(GraphModel):
    states: list[str]
    reachable: bool


class CircuitReport(GraphModel):
    query: CircuitQuery
    graph: Graph
    graph_sha256: str
    trajectory: list[str]
    successors: dict[str, list[str]]
    attractors: list[Attractor]
    python_version: str
    networkx_version: str
    generator: str


def _wiring(query: CircuitQuery) -> Graph:
    nodes = []
    edges = []
    for target, inputs in zip("ABC", RULES[query.circuit], strict=False):
        literals = []
        for sign, source in inputs:
            literals.append(source if sign == "+" else f"NOT {source}")
            edges.append(
                Edge(
                    id=f"{source}.{target}",
                    source=source,
                    target=target,
                    attributes={
                        "effect": "activation" if sign == "+" else "inhibition"
                    },
                )
            )
        rule = " AND ".join(literals) if literals else target
        nodes.append(Node(id=target, label=target, attributes={"rule": rule}))
    return Graph(
        name=NAMES[query.circuit],
        settings=GraphSettings(directed=True),
        nodes=nodes,
        edges=edges,
        attributes={
            "synthetic": True,
            "model": "boolean-1",
            "settings": query.model_dump_json(),
        },
    )


def simulate_circuit(query: CircuitQuery) -> CircuitReport:
    rules = RULES[query.circuit]
    letters = "ABC"[: len(rules)]

    def clamp(state: str) -> str:
        if not query.hold:
            return state
        index = letters.index(query.hold[0])
        return state[:index] + query.hold[1] + state[index + 1 :]

    def successors(state: str) -> list[str]:
        values = dict(zip(letters, state, strict=True))
        next_bits = []
        for bit, inputs in zip(state, rules, strict=True):
            if inputs:
                active = all(
                    values[source] == ("1" if sign == "+" else "0")
                    for sign, source in inputs
                )
                next_bits.append("1" if active else "0")
            else:
                next_bits.append(bit)
        updated = clamp("".join(next_bits))
        if query.update == "synchronous" or updated == state:
            return [updated]
        return [
            state[:i] + bit + state[i + 1 :]
            for i, bit in enumerate(updated)
            if bit != state[i]
        ]

    start = clamp(query.initial)
    transitions = {}
    for bits in product("01", repeat=len(rules)):
        state = "".join(bits)
        if clamp(state) == state:
            transitions[state] = successors(state)
    space: nx.DiGraph[str] = nx.DiGraph()
    for before, after in transitions.items():
        space.add_edges_from((before, end) for end in after)
    reachable = nx.descendants(space, start) | {start}
    attractors = [
        Attractor(states=sorted(group), reachable=bool(group & reachable))
        for group in nx.attracting_components(space)
    ]
    rng = Random(query.seed)
    path = [start]
    for _ in range(query.steps):
        choices = transitions[path[-1]]
        path.append(choices[0] if len(choices) == 1 else rng.choice(choices))
    graph = _wiring(query)
    return CircuitReport(
        query=query,
        graph=graph,
        graph_sha256=graph_digest(graph),
        trajectory=path,
        successors=transitions,
        attractors=sorted(attractors, key=lambda a: a.states),
        python_version=python_version(),
        networkx_version=nx.__version__,
        generator="Python Random (MT19937), choice at branches only",
    )
