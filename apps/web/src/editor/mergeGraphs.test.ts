import { describe, expect, it } from "vitest";
import { blankGraph } from "./graph";
import { mergeGraphs, type Graph } from "./mergeGraphs";

function graph(
  nodes: Graph["nodes"],
  edges: Graph["edges"],
  settings: Graph["settings"] = blankGraph().settings,
  attributes: Graph["attributes"] = {},
): Graph {
  return {
    ...blankGraph("Fixture"),
    settings,
    nodes,
    edges,
    positions: Object.fromEntries(
      nodes.map((node, index) => [node.id, { x: index, y: 0 }]),
    ),
    attributes,
  };
}

const node = (
  id: string,
  label = id,
  attributes: Record<string, string | number | boolean | null> = {},
) => ({
  id,
  label,
  attributes,
});
const edge = (
  id: string,
  source: string,
  target: string,
  weight: number | null = null,
) => ({
  id,
  source,
  target,
  weight,
  attributes: {},
});

describe("mergeGraphs", () => {
  it("deduplicates exact objects and keeps distinct incoming graph data", () => {
    const base = graph(
      [node("a"), node("b")],
      [edge("ab", "a", "b")],
      undefined,
      { source: "base" },
    );
    const incoming = graph(
      [node("a"), node("b"), node("c")],
      [edge("ab", "b", "a"), edge("bc", "b", "c")],
      undefined,
      { source: "base", method: "import" },
    );
    const result = mergeGraphs(base, incoming);
    expect(result.conflicts).toEqual([]);
    expect(result.mergedGraph?.nodes.map((item) => item.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(result.mergedGraph?.edges.map((item) => item.id)).toEqual([
      "ab",
      "bc",
    ]);
    expect(result.mergedGraph?.attributes).toEqual({
      source: "base",
      method: "import",
    });
    expect(result.nodeActions[0]).toMatchObject({
      action: "matched",
      resultId: "a",
    });
    expect(result.edgeActions[0]).toMatchObject({
      action: "matched",
      resultId: "ab",
    });
  });

  it("blocks settings mismatch and identifies exact conflicts before creating output", () => {
    const base = graph([node("a")], []);
    const directed = graph([node("a")], [], {
      ...base.settings,
      directed: true,
    });
    expect(mergeGraphs(base, directed).mergedGraph).toBeNull();
    expect(mergeGraphs(base, directed).conflicts[0].message).toContain(
      "settings",
    );

    const conflicting = graph([node("a", "different")], []);
    const result = mergeGraphs(base, conflicting);
    expect(result.mergedGraph).toBeNull();
    expect(result.nodeActions[0]).toMatchObject({
      action: "blocked",
      incomingId: "a",
    });
  });

  it("renames incoming node and edge IDs and remaps endpoints when requested", () => {
    const base = graph([node("a", "base"), node("b")], [edge("ab", "a", "b")]);
    const incoming = graph(
      [node("a", "incoming"), node("b"), node("c")],
      [edge("ab", "a", "b"), edge("bc", "b", "c")],
    );
    const result = mergeGraphs(base, incoming, {
      renameIncomingCollisions: true,
      skipParallelEdges: false,
    });
    expect(result.conflicts).toEqual([]);
    expect(result.nodeActions[0]).toMatchObject({
      incomingId: "a",
      resultId: "a-incoming",
      action: "renamed",
    });
    expect(result.edgeActions[0]).toMatchObject({
      incomingId: "ab",
      resultId: "ab-incoming",
      action: "renamed",
    });
    expect(
      result.mergedGraph?.edges.find((item) => item.id === "ab-incoming"),
    ).toMatchObject({
      id: "ab-incoming",
      source: "a-incoming",
      target: "b",
    });
    expect(
      result.mergedGraph?.edges.find((item) => item.id === "bc"),
    ).toBeDefined();
  });

  it("reserves incoming IDs before choosing collision suffixes", () => {
    const base = graph([node("a", "base")], [edge("e", "a", "a")]);
    const incoming = graph(
      [node("a", "incoming"), node("a-incoming")],
      [edge("e", "a", "a"), edge("e-incoming", "a-incoming", "a-incoming")],
      { ...base.settings, allow_self_loops: true },
    );
    const loopBase = graph([node("a", "base")], [edge("e", "a", "a")], {
      ...base.settings,
      allow_self_loops: true,
    });
    const result = mergeGraphs(loopBase, incoming, {
      renameIncomingCollisions: true,
      skipParallelEdges: false,
    });
    expect(result.conflicts).toEqual([]);
    expect(result.mergedGraph?.nodes.map((item) => item.id)).toEqual([
      "a",
      "a-incoming-2",
      "a-incoming",
    ]);
    expect(result.mergedGraph?.edges).toHaveLength(3);
    expect(new Set(result.mergedGraph?.edges.map((item) => item.id)).size).toBe(
      3,
    );
  });

  it("requires an explicit skip for conflicting parallel edges in a simple graph", () => {
    const base = graph([node("a"), node("b")], [edge("ab", "a", "b", null)]);
    const incoming = graph(
      [node("a"), node("b")],
      [
        {
          ...edge("other", "a", "b", null),
          attributes: { route: "alternate" },
        },
      ],
    );
    const blocked = mergeGraphs(base, incoming);
    expect(blocked.mergedGraph).toBeNull();
    expect(blocked.conflicts[0].message).toContain("parallel");
    const skipped = mergeGraphs(base, incoming, {
      renameIncomingCollisions: false,
      skipParallelEdges: true,
    });
    expect(skipped.mergedGraph?.edges).toHaveLength(1);
    expect(skipped.edgeActions[0]).toMatchObject({
      action: "skipped",
      resultId: null,
    });
  });

  it("records explicit skips when a simple-graph edge has conflicting data", () => {
    const settings = {
      ...blankGraph().settings,
      weighted: true,
      weight_unit: "km",
    };
    const base = graph(
      [node("a"), node("b")],
      [edge("ab", "a", "b", 1)],
      settings,
    );
    const incoming = graph(
      [node("a"), node("b")],
      [edge("ab2", "a", "b", 2)],
      settings,
    );
    const result = mergeGraphs(base, incoming, {
      renameIncomingCollisions: false,
      skipParallelEdges: true,
    });
    expect(result.mergedGraph?.edges).toHaveLength(1);
    expect(result.edgeActions[0]).toMatchObject({
      action: "skipped",
      resultId: null,
    });
  });

  it("preserves allowed parallel edges for multigraph settings", () => {
    const settings = { ...blankGraph().settings, multigraph: true };
    const base = graph(
      [node("a"), node("b")],
      [edge("ab", "a", "b")],
      settings,
    );
    const incoming = graph(
      [node("a"), node("b")],
      [edge("ab2", "a", "b")],
      settings,
    );
    const result = mergeGraphs(base, incoming);
    expect(result.conflicts).toEqual([]);
    expect(result.mergedGraph?.edges).toHaveLength(2);
  });

  it("renames conflicting graph attribute keys rather than losing provenance", () => {
    const base = graph([node("a")], [], undefined, { source: "first" });
    const incoming = graph([node("b")], [], undefined, { source: "second" });
    const blocked = mergeGraphs(base, incoming);
    expect(blocked.mergedGraph).toBeNull();
    const merged = mergeGraphs(base, incoming, {
      renameIncomingCollisions: true,
      skipParallelEdges: false,
    });
    expect(merged.mergedGraph?.attributes).toEqual({
      source: "first",
      "incoming.source": "second",
    });
    expect(merged.graphAttributeRenames).toEqual([
      { from: "source", to: "incoming.source" },
    ]);
  });
});
