import { expect, test } from "vitest";
import { appearance, exploreGraph, initialExploration } from "./exploration";
import { addNode, blankGraph, nodePosition, type Graph } from "./graph";

function fixture(): Graph {
  const graph = blankGraph();
  graph.settings.directed = true;
  graph.settings.weighted = true;
  const positions = { x: 0, y: 0 };
  const populated = addNode(
    addNode(
      addNode(addNode(graph, "a", positions), "b", positions),
      "c",
      positions,
    ),
    "d",
    positions,
  );
  populated.edges = [
    ["a", "b", 0],
    ["b", "c", 2],
  ].map(([source, target, weight], index) => ({
    id: `edge${index}`,
    source: String(source),
    target: String(target),
    weight: Number(weight),
    attributes: {},
  }));
  populated.positions = {};
  return populated;
}

test("ego direction and weight filtering preserve the underlying draft and vertex positions", () => {
  const graph = fixture();
  const outgoing = exploreGraph(graph, {
    ...initialExploration,
    scope: { kind: "ego", anchor: "b" },
    direction: "outgoing",
    minimumWeight: 0,
  });
  expect(outgoing.nodes.map(({ id }) => id)).toEqual(["b", "c"]);
  expect(outgoing.edges.map(({ weight }) => weight)).toEqual([2]);
  expect(outgoing.positions.b).toEqual(nodePosition(graph, graph.nodes[1], 1));
  const incoming = exploreGraph(graph, {
    ...initialExploration,
    scope: { kind: "ego", anchor: "b" },
    direction: "incoming",
    minimumWeight: 0,
  });
  expect(incoming.edges.map(({ weight }) => weight)).toEqual([0]);
  expect(graph.nodes).toHaveLength(4);
  expect(graph.positions).toEqual({});
});

test("categorical colors distinguish missing values and scaling stays finite for the full float range", () => {
  const graph = fixture();
  graph.nodes[0].attributes = { category: "a", numeric: -Number.MAX_VALUE };
  graph.nodes[1].attributes = { category: null, numeric: Number.MAX_VALUE };
  const mapped = appearance(graph, {
    ...initialExploration,
    color: "category",
    size: "attribute:numeric",
  });
  expect(mapped.legend?.entries.map(({ label }) => label)).toContain("Missing");
  expect(new Set(mapped.colors.values()).size).toBe(3);
  expect([...mapped.sizes.values()]).toEqual([6, 18]);
});
