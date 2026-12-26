import { describe, expect, it } from "vitest";
import { blankGraph, type Graph } from "./graph";
import {
  groupEdgeIds,
  groupValues,
  parseOrderedEdgeIds,
  unclassifiedCount,
  valueKey,
} from "./recoverySelection";

const graph: Graph = {
  ...blankGraph("groups"),
  nodes: [
    { id: "a", label: "A", attributes: {} },
    { id: "b", label: "B", attributes: {} },
  ],
  edges: [
    {
      id: "z",
      source: "a",
      target: "b",
      weight: null,
      attributes: { region: "north", code: 1 },
    },
    {
      id: "b",
      source: "a",
      target: "b",
      weight: null,
      attributes: { region: "north", code: "1" },
    },
    {
      id: "a",
      source: "a",
      target: "b",
      weight: null,
      attributes: { region: true, code: true },
    },
    {
      id: "null",
      source: "a",
      target: "b",
      weight: null,
      attributes: { region: null },
    },
    { id: "missing", source: "a", target: "b", weight: null, attributes: {} },
  ],
};

describe("recovery selections", () => {
  it("keeps typed group values distinct and counts missing and null as unclassified", () => {
    expect(valueKey(1)).not.toBe(valueKey("1"));
    expect(valueKey(true)).not.toBe(valueKey("true"));
    expect(groupValues(graph, "code")).toHaveLength(3);
    expect(unclassifiedCount(graph, "region")).toBe(2);
    expect(groupEdgeIds(graph, "region", valueKey("north"))).toEqual([
      "b",
      "z",
    ]);
  });

  it("keeps a unique exact order and rejects duplicate or unknown IDs", () => {
    expect(parseOrderedEdgeIds("z\na\nb", graph).edgeIds).toEqual([
      "z",
      "a",
      "b",
    ]);
    expect(parseOrderedEdgeIds("z\nz", graph).errors).toContain(
      "Duplicate edge ID z",
    );
    expect(parseOrderedEdgeIds("missing-id", graph).errors).toContain(
      "Unknown edge ID missing-id",
    );
    expect(parseOrderedEdgeIds("  ", graph).edgeIds).toEqual([]);
  });
});
