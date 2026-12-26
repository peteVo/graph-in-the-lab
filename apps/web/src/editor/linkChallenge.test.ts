import type {
  FailureMetrics,
  FailureSnapshotOutput,
} from "@graph-in-the-lab/contracts";
import { describe, expect, it } from "vitest";
import { exampleGraph } from "./example";
import { blankGraph, type Edge, type Graph } from "./graph";
import { linkChallenge } from "./linkChallenge";

function metrics(graph: Graph): FailureMetrics {
  const adjacency = new Map(
    graph.nodes.map((node) => [node.id, new Set<string>()]),
  );
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.add(edge.target);
    adjacency.get(edge.target)?.add(edge.source);
  }
  const unseen = new Set(adjacency.keys());
  const sizes: number[] = [];
  while (unseen.size) {
    const first = unseen.values().next().value as string;
    unseen.delete(first);
    const pending = [first];
    let size = 0;
    while (pending.length) {
      const current = pending.pop()!;
      size += 1;
      for (const next of adjacency.get(current)!) {
        if (!unseen.delete(next)) continue;
        pending.push(next);
      }
    }
    sizes.push(size);
  }
  return {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    components: sizes.length,
    largest: Math.max(0, ...sizes),
    reachable_pairs: sizes.reduce(
      (sum, size) => sum + (size * (size - 1)) / 2,
      0,
    ),
  };
}

function snapshot(graph: Graph): FailureSnapshotOutput {
  const baseline = metrics(graph);
  return {
    graph,
    report: {
      version: "single-failure-1",
      graph_id: "00000000-0000-0000-0000-000000000001",
      revision: 1,
      graph_sha256: "a".repeat(64),
      target: "edge",
      baseline,
      cases: graph.edges
        .map((edge) => ({
          id: edge.id,
          metrics: metrics({
            ...graph,
            edges: graph.edges.filter((candidate) => candidate.id !== edge.id),
          }),
        }))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
      splits: 0,
      result_sha256: "b".repeat(64),
    },
  };
}

function makeGraph(nodeIds: string[], pairs: Array<[string, string]>): Graph {
  const graph = blankGraph("fixture");
  const nodes = nodeIds.map((id) => ({ id, label: null, attributes: {} }));
  const edges: Edge[] = pairs.map(([source, target]) => ({
    id: `${source}-${target}`,
    source,
    target,
    weight: null,
    attributes: {},
  }));
  return { ...graph, nodes, edges };
}

function exhaustiveCandidate(
  graph: Graph,
  source: string,
  target: string,
): { bridges: number; expectedLoss: number } {
  const newEdge: Edge = {
    id: "challenge-link",
    source,
    target,
    weight: null,
    attributes: {},
  };
  const augmented = [...graph.edges, newEdge];
  let unreachable = 0;
  let bridges = 0;
  for (const removed of augmented) {
    const remaining = augmented.filter((edge) => edge.id !== removed.id);
    const item = metrics({ ...graph, edges: remaining });
    unreachable +=
      (graph.nodes.length * (graph.nodes.length - 1)) / 2 -
      item.reachable_pairs;
    bridges += item.components > 1 ? 1 : 0;
  }
  return {
    bridges,
    expectedLoss: unreachable / augmented.length,
  };
}

describe("one-link challenge", () => {
  it("matches exhaustive removals on the two communities example", () => {
    const graph = exampleGraph();
    const output = linkChallenge(snapshot(graph));
    expect(output).not.toBeNull();
    expect(output!.baselineLoss).toBeCloseTo(16 / 11);
    const ashPine = output!.candidates.find(
      (choice) => choice.source === "ash" && choice.target === "pine",
    );
    expect(ashPine).toMatchObject({ bridges: 0, expectedLoss: 0 });

    for (const choice of output!.candidates) {
      expect(choice).toMatchObject(
        exhaustiveCandidate(graph, choice.source, choice.target),
      );
    }
  });

  it("matches exhaustive removals on path, star, and cycle fixtures", () => {
    const fixtures = [
      makeGraph(
        ["a", "b", "c", "d"],
        [
          ["a", "b"],
          ["b", "c"],
          ["c", "d"],
        ],
      ),
      makeGraph(
        ["a", "b", "c", "d"],
        [
          ["a", "b"],
          ["a", "c"],
          ["a", "d"],
        ],
      ),
      makeGraph(
        ["a", "b", "c", "d"],
        [
          ["a", "b"],
          ["b", "c"],
          ["c", "d"],
          ["d", "a"],
        ],
      ),
    ];
    for (const graph of fixtures) {
      const output = linkChallenge(snapshot(graph));
      expect(output).not.toBeNull();
      for (const choice of output!.candidates) {
        expect(choice).toMatchObject(
          exhaustiveCandidate(graph, choice.source, choice.target),
        );
      }
    }
  });

  it("returns no choices for a complete graph", () => {
    const graph = makeGraph(
      ["a", "b", "c", "d"],
      [
        ["a", "b"],
        ["a", "c"],
        ["a", "d"],
        ["b", "c"],
        ["b", "d"],
        ["c", "d"],
      ],
    );
    expect(linkChallenge(snapshot(graph))).toEqual({
      candidates: [],
      baselineLoss: 0,
    });
  });

  it("uses endpoint IDs for equal-loss ranking and heuristic ties", () => {
    const graph = makeGraph(
      ["a", "b", "c", "d"],
      [
        ["a", "b"],
        ["b", "c"],
        ["c", "d"],
        ["d", "a"],
      ],
    );
    const result = linkChallenge(snapshot(graph));
    expect(
      result?.candidates.map(({ source, target }) => [source, target]),
    ).toEqual([
      ["a", "c"],
      ["b", "d"],
    ]);
    expect(result?.candidates.filter((choice) => choice.heuristic)).toEqual([
      expect.objectContaining({ source: "a", target: "c" }),
    ]);

    const mixedIds = makeGraph(
      ["a", "B", "c", "A"],
      [
        ["A", "B"],
        ["B", "a"],
        ["a", "c"],
        ["c", "A"],
      ],
    );
    const mixed = linkChallenge(snapshot(mixedIds));
    expect(
      mixed?.candidates.map(({ source, target }) => [source, target]),
    ).toEqual([
      ["A", "a"],
      ["B", "c"],
    ]);
    expect(mixed?.candidates.find((choice) => choice.heuristic)).toMatchObject({
      source: "A",
      target: "a",
    });
  });

  it.each([
    ["disconnected", makeGraph(["a", "b", "c"], [["a", "b"]])],
    ["too small", makeGraph(["a", "b"], [["a", "b"]])],
    [
      "too large",
      makeGraph(
        Array.from({ length: 21 }, (_, i) => `n${i}`),
        [],
      ),
    ],
    [
      "directed",
      {
        ...makeGraph(
          ["a", "b", "c"],
          [
            ["a", "b"],
            ["b", "c"],
          ],
        ),
        settings: { ...blankGraph().settings, directed: true },
      },
    ],
    [
      "weighted",
      {
        ...makeGraph(
          ["a", "b", "c"],
          [
            ["a", "b"],
            ["b", "c"],
          ],
        ),
        settings: { ...blankGraph().settings, weighted: true },
      },
    ],
    [
      "multigraph",
      {
        ...makeGraph(
          ["a", "b", "c"],
          [
            ["a", "b"],
            ["b", "c"],
          ],
        ),
        settings: { ...blankGraph().settings, multigraph: true },
      },
    ],
    [
      "self-loop-enabled",
      {
        ...makeGraph(
          ["a", "b", "c"],
          [
            ["a", "b"],
            ["b", "c"],
          ],
        ),
        settings: { ...blankGraph().settings, allow_self_loops: true },
      },
    ],
  ])("rejects %s inputs", (_label, graph) => {
    expect(linkChallenge(snapshot(graph))).toBeNull();
  });

  it("rejects a node-removal report", () => {
    const entry = snapshot(
      makeGraph(
        ["a", "b", "c"],
        [
          ["a", "b"],
          ["b", "c"],
        ],
      ),
    );
    expect(
      linkChallenge({ ...entry, report: { ...entry.report, target: "node" } }),
    ).toBeNull();
  });
});
