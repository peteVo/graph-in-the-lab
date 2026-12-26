import { describe, expect, it } from "vitest";
import { blankGraph, type Graph } from "./graph";
import { linkedLayout } from "./linkedLayout";

function graph(
  name: string,
  nodes: Graph["nodes"],
  positions: Graph["positions"],
): Graph {
  return { ...blankGraph(name), nodes, positions };
}

const node = (id: string) => ({ id, label: id.toUpperCase(), attributes: {} });

describe("linked graph layout", () => {
  it("keeps shared IDs at the exact same earlier-revision coordinates", () => {
    const before = graph("before", [node("a"), node("b")], {
      a: { x: 0, y: 0 },
      b: { x: 10, y: 0 },
    });
    const after = graph("after", [node("a"), node("b"), node("c")], {
      a: { x: -40, y: 8 },
      b: { x: 10, y: 0 },
      c: { x: 5, y: 10 },
    });
    const layout = linkedLayout(before, after);
    expect(layout.after.get("a")).toEqual(layout.before.get("a"));
    expect(layout.after.get("b")).toEqual(layout.before.get("b"));
    expect(layout.after.get("c")).toBeDefined();
  });

  it("fits earlier and later positions in a bounded shared viewport", () => {
    const before = graph("before", [node("a")], { a: { x: 12, y: -7 } });
    const after = graph("after", [node("b")], { b: { x: 400, y: 200 } });
    const layout = linkedLayout(before, after, 480, 300, 24);
    for (const point of [...layout.before.values(), ...layout.after.values()]) {
      expect(point.x).toBeGreaterThanOrEqual(24);
      expect(point.x).toBeLessThanOrEqual(456);
      expect(point.y).toBeGreaterThanOrEqual(24);
      expect(point.y).toBeLessThanOrEqual(276);
    }
  });

  it("returns empty maps for two empty snapshots", () => {
    expect(linkedLayout(blankGraph(), blankGraph())).toEqual({
      before: new Map(),
      after: new Map(),
    });
  });
});
