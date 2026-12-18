"""Finite-horizon tabular Q-learning. See docs/NAVIGATION.md."""

from collections import Counter
from platform import python_version
from random import Random
from statistics import mean
from typing import Literal, Self

import networkx as nx
from pydantic import Field, model_validator

from backend.graph import Edge, Graph, GraphModel, Node, Position
from backend.project_models import graph_digest

ROUTES = (
    ("Start", "Bridge"),
    ("Bridge", "Goal"),
    ("Start", "A"),
    ("A", "C"),
    ("C", "D"),
    ("D", "Goal"),
)
POINTS = {
    "Start": (0, 0),
    "Bridge": (2, 1),
    "Goal": (4, 0),
    "A": (1, -1),
    "C": (2, -1),
    "D": (3, -1),
}
WORLD: nx.Graph[str] = nx.Graph()
WORLD.add_edges_from(ROUTES)
ACTIONS = {u: sorted(WORLD[u]) for u in WORLD if u != "Goal"}
HOPS = dict(nx.single_source_shortest_path_length(WORLD, "Goal"))
HORIZON = 8
type Policy = Literal["learned", "shortest", "random"]
type Key = tuple[str, int, str]


class NavigationRequest(GraphModel):
    episodes: int = Field(ge=50, le=5000)
    failure: float = Field(ge=0, le=1)
    exploration: float = Field(ge=0, le=1)
    training_seed: int = Field(ge=0, le=2**31 - 1)
    evaluation_seed: int = Field(ge=0, le=2**31 - 1)

    @model_validator(mode="after")
    def independent(self) -> Self:
        if self.training_seed == self.evaluation_seed:
            raise ValueError("Choose different training and evaluation seeds.")
        return self


class ActionValue(GraphModel):
    node: str
    remaining: int
    action: str
    value: float
    visits: int
    greedy: bool


class Move(GraphModel):
    origin: str
    action: str
    destination: str
    reward: int


class Journey(GraphModel):
    moves: list[Move]
    points: int
    success: bool


class PolicyEvaluation(GraphModel):
    policy: Policy
    mean_points: float
    mean_moves: float
    successes: int
    trials: list[Journey]


class NavigationReport(GraphModel):
    graph: Graph
    graph_sha256: str
    request: NavigationRequest
    training_returns: list[int]
    block_means: list[float]
    values: list[ActionValue]
    evaluations: list[PolicyEvaluation]
    python_version: str


def transition(node: str, action: str, failure: float, draw: float) -> tuple[str, int]:
    if action not in ACTIONS.get(node, []):
        raise ValueError("Choose a neighbor of a nonterminal node.")
    if node == "Bridge" and action == "Goal" and draw < failure:
        return "Start", -4
    return action, 9 if action == "Goal" else -1


def _greedy(q: dict[Key, float], node: str, left: int) -> str:
    return max(ACTIONS[node], key=lambda a: q[node, left, a])


def _train(spec: NavigationRequest) -> tuple[dict[Key, float], Counter[Key], list[int]]:
    choices = Random(f"training.actions.{spec.training_seed}")
    weather = Random(f"training.transitions.{spec.training_seed}")
    q = {
        (u, t, v): 0.0
        for t in range(HORIZON, 0, -1)
        for u, neighbors in ACTIONS.items()
        for v in neighbors
    }
    visits: Counter[Key] = Counter()
    returns = []
    for _ in range(spec.episodes):
        node = "Start"
        points = 0
        for left in range(HORIZON, 0, -1):
            action = (
                choices.choice(ACTIONS[node])
                if choices.random() < spec.exploration
                else _greedy(q, node, left)
            )
            dest, reward = transition(node, action, spec.failure, weather.random())
            points += reward
            key = (node, left, action)
            visits[key] += 1
            terminal = dest == "Goal" or left == 1
            future = (
                0.0 if terminal else max(q[dest, left - 1, v] for v in ACTIONS[dest])
            )
            q[key] += 0.2 * (reward + future - q[key])
            if terminal:
                break
            node = dest
        returns.append(points)
    return q, visits, returns


def _evaluate(
    policy: Policy,
    q: dict[Key, float],
    spec: NavigationRequest,
    draws: list[list[float]],
) -> PolicyEvaluation:
    choices = Random(f"evaluation.actions.{spec.evaluation_seed}")
    trials = []
    for episode in draws:
        node = "Start"
        moves = []
        for step, draw in enumerate(episode):
            if policy == "learned":
                action = _greedy(q, node, HORIZON - step)
            elif policy == "shortest":
                action = min(ACTIONS[node], key=HOPS.__getitem__)
            else:
                action = choices.choice(ACTIONS[node])
            dest, reward = transition(node, action, spec.failure, draw)
            moves.append(
                Move(origin=node, action=action, destination=dest, reward=reward)
            )
            node = dest
            if node == "Goal":
                break
        trials.append(
            Journey(
                moves=moves, points=sum(m.reward for m in moves), success=node == "Goal"
            )
        )
    return PolicyEvaluation(
        policy=policy,
        trials=trials,
        mean_points=mean(t.points for t in trials),
        mean_moves=mean(len(t.moves) for t in trials),
        successes=sum(t.success for t in trials),
    )


def navigate(spec: NavigationRequest) -> NavigationReport:
    q, visits, returns = _train(spec)
    weather = Random(f"evaluation.transitions.{spec.evaluation_seed}")
    draws = [[weather.random() for _ in range(HORIZON)] for _ in range(100)]
    graph = Graph(
        name="Bridge and detour",
        attributes={"model": "navigation-1", "settings": spec.model_dump_json()},
        nodes=[
            Node(
                id=u,
                attributes={
                    "role": u if u in ("Start", "Bridge", "Goal") else "Detour"
                },
            )
            for u in POINTS
        ],
        positions={u: Position(x=x, y=y) for u, (x, y) in POINTS.items()},
        edges=[
            Edge(id=f"route{i}", source=u, target=v) for i, (u, v) in enumerate(ROUTES)
        ],
    ).canonical_copy()
    policies: list[Policy] = ["learned", "shortest", "random"]
    return NavigationReport(
        graph=graph,
        graph_sha256=graph_digest(graph),
        request=spec,
        training_returns=returns,
        block_means=[mean(returns[i : i + 50]) for i in range(0, len(returns), 50)],
        values=[
            ActionValue(
                node=u,
                remaining=t,
                action=v,
                value=value,
                visits=visits[u, t, v],
                greedy=_greedy(q, u, t) == v,
            )
            for (u, t, v), value in q.items()
        ],
        evaluations=[_evaluate(policy, q, spec, draws) for policy in policies],
        python_version=python_version(),
    )
