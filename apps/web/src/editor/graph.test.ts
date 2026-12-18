import { expect, test } from "vitest";
import {
  addNode,
  blankGraph,
  changeSettings,
  commit,
  edgeProblem,
  moveNode,
  newHistory,
  redo,
  removeSelection,
  undo,
  type Edge,
} from "./graph";

test("undo and redo recover topology and positions after deleting a node", () => {
  let graph = addNode(blankGraph(), "a", { x: 1, y: 0 });
  graph = addNode(graph, "b", { x: 2, y: 0 });
  graph.edges = [
    { id: "ab", source: "a", target: "b", weight: null, attributes: {} },
  ];
  const first = newHistory(graph);
  const moved = commit(first, moveNode(graph, "a", { x: 3, y: 4 }));
  const deleted = commit(
    moved,
    removeSelection(moved.present, { kind: "node", id: "a" }),
  );

  expect(deleted.present.nodes.map(({ id }) => id)).toEqual(["b"]);
  expect(deleted.present.positions).toEqual({ b: { x: 2, y: 0 } });
  expect(deleted.present.edges).toEqual([]);
  expect(undo(deleted).present).toBe(moved.present);
  expect(undo(undo(deleted)).present).toBe(graph);
  expect(redo(undo(deleted)).present).toBe(deleted.present);

  const changed = commit(undo(deleted), {
    ...moved.present,
    name: "New branch",
  });
  expect(changed.future).toEqual([]);
  expect(graph.positions.a).toEqual({ x: 1, y: 0 });
});

test("graph settings validate loops and parallel edges and explicitly convert weights", () => {
  const graph = blankGraph();
  const edges: Edge[] = [
    {
      id: "a",
      source: "first",
      target: "second",
      weight: null,
      attributes: {},
    },
    {
      id: "b",
      source: "second",
      target: "first",
      weight: null,
      attributes: {},
    },
  ];
  expect(edgeProblem(edges, graph.settings)).toContain("parallel edges");
  expect(edgeProblem(edges, { ...graph.settings, directed: true })).toBeNull();
  expect(
    edgeProblem(edges, { ...graph.settings, multigraph: true }),
  ).toBeNull();
  expect(
    edgeProblem([{ ...edges[0], target: "first" }], graph.settings),
  ).toContain("self-loops");
  const weighted = changeSettings(
    { ...graph, edges },
    { ...graph.settings, weighted: true, weight_unit: "s" },
  );
  expect(weighted.edges.map(({ weight }) => weight)).toEqual([1, 1]);
  const unweighted = changeSettings(weighted, {
    ...weighted.settings,
    weighted: false,
  });
  expect(unweighted.edges.map(({ weight }) => weight)).toEqual([null, null]);
  expect(unweighted.settings.weight_unit).toBeNull();
});

test("history drops the oldest large snapshots while preserving redo", () => {
  const graph = blankGraph();
  graph.nodes = Array.from({ length: 50_000 }, (_, i) => ({
    id: String(i),
    label: null,
    attributes: {},
  }));
  let state = newHistory(graph);
  for (let i = 1; i <= 8; i++)
    state = commit(state, { ...graph, name: String(i) });
  expect(state.past.map(({ name }) => name)).toEqual(["3", "4", "5", "6", "7"]);
  expect(redo(undo(state))).toEqual(state);
  let small = newHistory(blankGraph());
  for (let i = 1; i <= 50; i++) small = commit(small, blankGraph(String(i)));
  expect(small.past).toHaveLength(40);
});
