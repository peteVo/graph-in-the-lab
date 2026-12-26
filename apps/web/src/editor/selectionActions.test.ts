import { describe, expect, it } from "vitest";
import { blankGraph, type Edge, type Graph, type Node } from "./graph";
import {
  applyAttributeEdit,
  createSelectionExport,
  filterSelection,
  MAX_ENTITY_ATTRIBUTES,
  MAX_SELECTION_BATCH,
  previewAttributeEdit,
} from "./selectionActions";

function fixture(): Graph {
  const graph = blankGraph("Selection fixture");
  const nodes: Node[] = [
    { id: "a", label: "Ash", attributes: { group: "west", rank: 1 } },
    { id: "b", label: "Birch", attributes: { group: "west" } },
    { id: "c", label: "Cedar", attributes: { group: "east" } },
    { id: "d", label: "Elm", attributes: { group: "east" } },
  ];
  const edges: Edge[] = [
    {
      id: "ab",
      source: "a",
      target: "b",
      weight: null,
      attributes: { lane: "west" },
    },
    {
      id: "bc",
      source: "b",
      target: "c",
      weight: null,
      attributes: { lane: "bridge" },
    },
    {
      id: "cd",
      source: "c",
      target: "d",
      weight: null,
      attributes: { lane: "east" },
    },
    {
      id: "ad",
      source: "a",
      target: "d",
      weight: null,
      attributes: { lane: "outer" },
    },
  ];
  return {
    ...graph,
    nodes,
    edges,
    positions: {
      a: { x: 1, y: 2 },
      b: { x: 2, y: 2 },
      c: { x: 3, y: 2 },
      d: { x: 4, y: 2 },
    },
    attributes: { source: "fixture" },
  };
}

describe("selection actions", () => {
  it("filters by visible subset, IDs, labels, and attribute values", () => {
    const graph = fixture();
    const visible: Graph = {
      ...graph,
      nodes: graph.nodes.filter(({ id }) => id === "a" || id === "c"),
      edges: graph.edges.filter(({ id }) => id === "ad"),
    };
    expect(
      filterSelection(graph, visible, "node", "all", "text", "ash"),
    ).toEqual(["a"]);
    expect(
      filterSelection(
        graph,
        visible,
        "node",
        "visible",
        "attributes",
        "east",
        "group",
      ),
    ).toEqual(["c"]);
    expect(
      filterSelection(graph, visible, "edge", "visible", "text", "outer"),
    ).toEqual(["ad"]);
    expect(
      filterSelection(
        graph,
        visible,
        "edge",
        "all",
        "attributes",
        "bridge",
        "lane",
      ),
    ).toEqual(["bc"]);
  });

  it("previews collisions and attribute count limits before one immutable update", () => {
    const graph = fixture();
    const atLimit: Node = {
      id: "full",
      label: null,
      attributes: Object.fromEntries(
        Array.from({ length: MAX_ENTITY_ATTRIBUTES }, (_, index) => [
          `k${index}`,
          index,
        ]),
      ),
    };
    const withFull = { ...graph, nodes: [...graph.nodes, atLimit] };
    const preview = previewAttributeEdit(
      withFull,
      "node",
      ["a", "b", "full"],
      "rank",
      "north",
      false,
    );
    expect(preview.applicableIds).toEqual(["b"]);
    expect(preview.collisionIds).toEqual(["a"]);
    expect(preview.atLimitIds).toEqual(["full"]);
    const overwrite = previewAttributeEdit(
      withFull,
      "node",
      ["a", "b"],
      "rank",
      "north",
      true,
    );
    expect(overwrite.applicableIds).toEqual(["a", "b"]);
    const changed = applyAttributeEdit(
      withFull,
      "node",
      overwrite,
      "rank",
      "north",
    );
    expect(changed.nodes.find(({ id }) => id === "a")?.attributes.rank).toBe(
      "north",
    );
    expect(changed.nodes.find(({ id }) => id === "b")?.attributes.rank).toBe(
      "north",
    );
    expect(graph.nodes[0].attributes.group).toBe("west");
    expect(changed.edges).toBe(withFull.edges);
  });

  it("blocks invalid values and selections above the batch limit", () => {
    const graph = fixture();
    expect(
      previewAttributeEdit(graph, "node", ["a"], " ", "value", false).keyValid,
    ).toBe(false);
    expect(
      previewAttributeEdit(graph, "node", ["a"], "x", "x".repeat(8193), false)
        .valueValid,
    ).toBe(false);
    expect(
      previewAttributeEdit(
        graph,
        "node",
        Array.from({ length: MAX_SELECTION_BATCH + 1 }, () => "a"),
        "group",
        "new",
        true,
      ).applicableIds,
    ).toEqual([]);
  });

  it("creates an induced node selection with stable IDs and explicit boundary mapping", () => {
    const result = createSelectionExport(
      fixture(),
      "node",
      ["c", "b"],
      { id: "project-1", revision: 3 },
      true,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.source).toEqual({
      id: "project-1",
      revision: 3,
      dirty: true,
    });
    expect(result.output.selection.ids).toEqual(["b", "c"]);
    expect(result.output.graph.nodes.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(result.output.graph.edges.map(({ id }) => id)).toEqual(["bc"]);
    expect(result.output.graph.positions).toEqual({
      b: { x: 2, y: 2 },
      c: { x: 3, y: 2 },
    });
    expect(result.output.graph.attributes).toMatchObject({
      source: "fixture",
      "selection.parent_project_id": "project-1",
      "selection.parent_revision": 3,
      "selection.parent_unsaved": true,
      "selection.kind": "node",
    });
    expect(result.output.mapping).toEqual({
      includedNodeIds: ["b", "c"],
      includedEdgeIds: ["bc"],
      omittedEdges: [
        { id: "ab", source: "a", target: "b", reason: "boundary" },
        { id: "cd", source: "c", target: "d", reason: "boundary" },
      ],
    });
  });

  it("creates an edge-selected graph and maps unselected incident links", () => {
    const result = createSelectionExport(
      fixture(),
      "edge",
      ["bc"],
      { id: "project-1", revision: 3 },
      false,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.graph.nodes.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(result.output.graph.edges.map(({ id }) => id)).toEqual(["bc"]);
    expect(result.output.mapping.omittedEdges).toEqual([
      { id: "ab", source: "a", target: "b", reason: "boundary" },
      { id: "cd", source: "c", target: "d", reason: "boundary" },
    ]);
    expect(result.output.graph.attributes["selection.parent_unsaved"]).toBe(
      false,
    );
  });

  it("rejects empty, missing, oversized, and provenance-colliding forks", () => {
    const graph = fixture();
    expect(
      createSelectionExport(graph, "node", [], { id: "p", revision: 1 }, false),
    ).toEqual({ ok: false, reason: "empty" });
    expect(
      createSelectionExport(
        graph,
        "node",
        ["missing"],
        { id: "p", revision: 1 },
        false,
      ),
    ).toEqual({ ok: false, reason: "missing" });
    expect(
      createSelectionExport(
        graph,
        "node",
        Array.from({ length: MAX_SELECTION_BATCH + 1 }, () => "a"),
        { id: "p", revision: 1 },
        false,
      ),
    ).toEqual({ ok: false, reason: "too-many" });
    const collision = {
      ...graph,
      attributes: { ...graph.attributes, "selection.kind": "existing" },
    };
    expect(
      createSelectionExport(
        collision,
        "node",
        ["a"],
        { id: "p", revision: 1 },
        false,
      ),
    ).toEqual({ ok: false, reason: "provenance" });
  });
});
