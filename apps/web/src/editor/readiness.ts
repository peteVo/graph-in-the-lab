import type { Graph } from "./graph";

export const MAX_READINESS_FAILURE_NODES = 150;
export const MAX_READINESS_FAILURE_EDGES = 500;
export const MAX_READINESS_TRACE_NODES = 128;
export const MAX_READINESS_TRACE_EDGES = 768;
export const MAX_READINESS_ANALYTICS_NODES = 1500;
export const MAX_READINESS_ANALYTICS_EDGES = 30_000;
export const MAX_READINESS_PATH_WORK = 4_000_000;
export const READINESS_EXAMPLE_LIMIT = 3;

export type ReadinessPair = { source: string; target: string };

export type GraphReadiness = {
  nodes: number;
  edges: number;
  directed: boolean;
  weighted: boolean;
  multigraph: boolean;
  selfLoopsAllowed: boolean;
  selfLoops: number;
  selfLoopExamples: string[];
  parallelPairs: number;
  parallelEdges: number;
  parallelExamples: ReadinessPair[];
  storedWeights: number;
  missingWeights: number;
  missingWeightExamples: string[];
  negativeWeights: number;
  weakComponents: number;
  weakComponentSizes: number[];
  isolatedNodes: number;
  isolatedExamples: string[];
  edgeFailuresSupported: boolean;
  traceSizeSupported: boolean;
  analyticsSupported: boolean;
  analyticsWork: number;
};

function codepointCompare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function cap<T>(values: T[]): T[] {
  return values.slice(0, READINESS_EXAMPLE_LIMIT);
}

export function analyzeGraphReadiness(graph: Graph): GraphReadiness {
  const nodes = graph.nodes.length;
  const edges = graph.edges.length;
  const nodeIds = graph.nodes.map((node) => node.id);
  const nodeSet = new Set(nodeIds);
  const adjacency = new Map(nodeIds.map((id) => [id, new Set<string>()]));
  const pairCounts = new Map<string, { pair: ReadinessPair; count: number }>();
  const loops: string[] = [];
  const missingWeights: string[] = [];
  let storedWeights = 0;
  let negativeWeights = 0;

  for (const edge of graph.edges) {
    if (edge.source === edge.target) loops.push(edge.id);
    const pair = graph.settings.directed
      ? { source: edge.source, target: edge.target }
      : edge.source < edge.target
        ? { source: edge.source, target: edge.target }
        : { source: edge.target, target: edge.source };
    const pairKey = `${pair.source}\u0000${pair.target}`;
    const previous = pairCounts.get(pairKey);
    pairCounts.set(pairKey, { pair, count: (previous?.count ?? 0) + 1 });
    if (edge.weight === null) missingWeights.push(edge.id);
    else {
      storedWeights += 1;
      if (edge.weight < 0) negativeWeights += 1;
    }

    if (nodeSet.has(edge.source) && nodeSet.has(edge.target)) {
      adjacency.get(edge.source)?.add(edge.target);
      adjacency.get(edge.target)?.add(edge.source);
    }
  }

  const duplicatePairs = [...pairCounts.values()]
    .filter(({ count }) => count > 1)
    .sort(
      (a, b) =>
        codepointCompare(a.pair.source, b.pair.source) ||
        codepointCompare(a.pair.target, b.pair.target),
    );
  const parallelEdges = duplicatePairs.reduce(
    (total, { count }) => total + count - 1,
    0,
  );

  const unseen = new Set(nodeIds);
  const componentSizes: number[] = [];
  const isolated: string[] = [];
  for (const start of nodeIds) {
    if (!unseen.delete(start)) continue;
    const pending = [start];
    let size = 0;
    while (pending.length) {
      const current = pending.pop()!;
      size += 1;
      const neighbors = adjacency.get(current);
      if (!neighbors?.size) isolated.push(current);
      for (const neighbor of neighbors ?? []) {
        if (unseen.delete(neighbor)) pending.push(neighbor);
      }
    }
    componentSizes.push(size);
  }
  componentSizes.sort((a, b) => b - a);

  const analyticsWork = nodes * (nodes + edges);
  const analyticsSupported =
    nodes <= MAX_READINESS_ANALYTICS_NODES &&
    edges <= MAX_READINESS_ANALYTICS_EDGES &&
    analyticsWork <= MAX_READINESS_PATH_WORK;
  const selfLoops = loops.length;
  const edgeFailuresSupported =
    nodes <= MAX_READINESS_FAILURE_NODES &&
    edges <= MAX_READINESS_FAILURE_EDGES &&
    !graph.settings.directed &&
    !graph.settings.weighted &&
    !graph.settings.multigraph &&
    selfLoops === 0 &&
    parallelEdges === 0;

  return {
    nodes,
    edges,
    directed: graph.settings.directed,
    weighted: graph.settings.weighted,
    multigraph: graph.settings.multigraph,
    selfLoopsAllowed: graph.settings.allow_self_loops,
    selfLoops,
    selfLoopExamples: cap(loops.sort(codepointCompare)),
    parallelPairs: duplicatePairs.length,
    parallelEdges,
    parallelExamples: cap(duplicatePairs.map(({ pair }) => pair)),
    storedWeights,
    missingWeights: missingWeights.length,
    missingWeightExamples: cap(missingWeights.sort(codepointCompare)),
    negativeWeights,
    weakComponents: componentSizes.length,
    weakComponentSizes: cap(componentSizes),
    isolatedNodes: isolated.length,
    isolatedExamples: cap(isolated.sort(codepointCompare)),
    edgeFailuresSupported,
    traceSizeSupported:
      nodes <= MAX_READINESS_TRACE_NODES && edges <= MAX_READINESS_TRACE_EDGES,
    analyticsSupported,
    analyticsWork,
  };
}
