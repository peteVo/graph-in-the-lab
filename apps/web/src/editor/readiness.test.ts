import { describe, it, expect } from "vitest";
import { blankGraph } from "./graph";
import { exampleGraph } from "./example";
import { analyzeGraphReadiness } from "./readiness";
describe("graph readiness", () => {
  it("counts parallel edges by direction and treats self-loop permission separately", () => {
    const graph = exampleGraph();
    graph.settings.allow_self_loops = true;
    expect(analyzeGraphReadiness(graph).edgeFailuresSupported).toBe(true);
    const edge = graph.edges[0];
    graph.edges.push({
      ...edge,
      id: "reverse",
      source: edge.target,
      target: edge.source,
    });
    expect(analyzeGraphReadiness(graph).parallelEdges).toBe(1);
    graph.settings.directed = true;
    graph.settings.multigraph = true;
    graph.settings.weighted = true;
    graph.edges.push(
      { ...edge, id: "duplicate", weight: -5 },
      { ...edge, id: "loop", target: edge.source },
    );
    graph.nodes.push({ id: "isolate", label: null, attributes: {} });
    const snapshot = structuredClone(graph);
    expect(analyzeGraphReadiness(graph)).toMatchObject({
      parallelPairs: 1,
      parallelEdges: 1,
      selfLoops: 1,
      selfLoopExamples: ["loop"],
      isolatedNodes: 1,
      weakComponentSizes: [8, 1],
      weakComponents: 2,
      edgeFailuresSupported: false,
      negativeWeights: 1,
      missingWeights: 13,
    });
    expect(graph).toEqual(snapshot);
  });
  it("handles all isolated nodes and limits examples on a large graph", () => {
    const graph = blankGraph();
    expect(analyzeGraphReadiness(graph).weakComponentSizes).toEqual([]);
    graph.nodes = Array.from({ length: 50000 }, (_, i) => ({
      id: String(i),
      label: null,
      attributes: {},
    }));
    expect(analyzeGraphReadiness(graph)).toMatchObject({
      weakComponents: 50000,
      isolatedNodes: 50000,
      weakComponentSizes: [1, 1, 1],
      traceSizeSupported: false,
      analyticsSupported: false,
      edgeFailuresSupported: false,
    });
  });
});
