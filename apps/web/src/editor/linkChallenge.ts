import type { FailureSnapshotOutput } from "@graph-in-the-lab/contracts";

export type LinkChoice = {
  source: string;
  target: string;
  bridges: number;
  expectedLoss: number;
  distance: number;
  heuristic: boolean;
};

type Cut = {
  left: Set<string>;
  loss: number;
};

function sortedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function componentWithoutEdge(
  start: string,
  omitted: [string, string],
  adjacency: Map<string, Set<string>>,
): Set<string> {
  const seen = new Set([start]);
  const pending = [start];
  while (pending.length) {
    const node = pending.pop()!;
    for (const neighbor of adjacency.get(node)!) {
      const pair = sortedPair(node, neighbor);
      if (
        (pair[0] === omitted[0] && pair[1] === omitted[1]) ||
        seen.has(neighbor)
      ) {
        continue;
      }
      seen.add(neighbor);
      pending.push(neighbor);
    }
  }
  return seen;
}

function distancesFrom(
  start: string,
  adjacency: Map<string, Set<string>>,
): Map<string, number> {
  const distance = new Map([[start, 0]]);
  const pending = [start];
  for (let index = 0; index < pending.length; index += 1) {
    const node = pending[index];
    for (const neighbor of adjacency.get(node)!) {
      if (distance.has(neighbor)) continue;
      distance.set(neighbor, distance.get(node)! + 1);
      pending.push(neighbor);
    }
  }
  return distance;
}

/** Propose one missing link for the exact saved edge failure report. */
export function linkChallenge(
  entry: FailureSnapshotOutput,
): { candidates: LinkChoice[]; baselineLoss: number } | null {
  const { graph, report } = entry;
  const count = graph.nodes.length;
  if (
    count < 3 ||
    count > 20 ||
    graph.settings.directed ||
    graph.settings.weighted ||
    graph.settings.multigraph ||
    graph.settings.allow_self_loops ||
    report.target !== "edge" ||
    report.baseline.components !== 1 ||
    report.baseline.nodes !== count ||
    report.baseline.edges !== graph.edges.length
  ) {
    return null;
  }

  const nodeIds = graph.nodes.map((node) => node.id).sort();
  if (new Set(nodeIds).size !== count) return null;
  const adjacency = new Map(nodeIds.map((id) => [id, new Set<string>()]));
  const edgeEndpoints = new Map<string, [string, string]>();
  const pairs = new Set<string>();
  for (const edge of graph.edges) {
    if (
      edge.source === edge.target ||
      edge.weight !== null ||
      !adjacency.has(edge.source) ||
      !adjacency.has(edge.target) ||
      edgeEndpoints.has(edge.id)
    ) {
      return null;
    }
    const [source, target] = sortedPair(edge.source, edge.target);
    const key = `${source}\0${target}`;
    if (pairs.has(key)) return null;
    pairs.add(key);
    edgeEndpoints.set(edge.id, [source, target]);
    adjacency.get(source)!.add(target);
    adjacency.get(target)!.add(source);
  }
  const totalPairs = (count * (count - 1)) / 2;
  if (report.baseline.reachable_pairs !== totalPairs) return null;

  const cases = new Map(report.cases.map((item) => [item.id, item.metrics]));
  if (
    cases.size !== graph.edges.length ||
    report.cases.length !== graph.edges.length
  ) {
    return null;
  }
  const cuts: Cut[] = [];
  let totalLoss = 0;
  for (const edge of graph.edges) {
    const metrics = cases.get(edge.id);
    if (
      !metrics ||
      metrics.nodes !== count ||
      metrics.edges !== graph.edges.length - 1
    ) {
      return null;
    }
    const side = componentWithoutEdge(
      edge.source,
      edgeEndpoints.get(edge.id)!,
      adjacency,
    );
    const isBridge = side.size < count;
    if (metrics.components !== (isBridge ? 2 : 1)) return null;
    const loss = totalPairs - metrics.reachable_pairs;
    const cutLoss = isBridge ? side.size * (count - side.size) : 0;
    if (loss !== cutLoss) return null;
    if (isBridge) cuts.push({ left: side, loss });
    totalLoss += loss;
  }

  const absent: Array<[string, string]> = [];
  for (let i = 0; i < nodeIds.length; i += 1) {
    for (let j = i + 1; j < nodeIds.length; j += 1) {
      const source = nodeIds[i];
      const target = nodeIds[j];
      if (!pairs.has(`${source}\0${target}`)) absent.push([source, target]);
    }
  }
  if (!absent.length) {
    return { candidates: [], baselineLoss: totalLoss / graph.edges.length };
  }

  const denominator = graph.edges.length + 1;
  const choices = absent.map(([source, target]) => {
    let preventedLoss = 0;
    let preventedBridges = 0;
    for (const cut of cuts) {
      if (cut.left.has(source) !== cut.left.has(target)) {
        preventedLoss += cut.loss;
        preventedBridges += 1;
      }
    }
    const distance = distancesFrom(source, adjacency).get(target);
    if (distance === undefined) return null;
    return {
      source,
      target,
      bridges: cuts.length - preventedBridges,
      expectedLoss: (totalLoss - preventedLoss) / denominator,
      distance,
      heuristic: false,
    };
  });
  if (choices.some((choice) => choice === null)) return null;
  const candidates = choices.filter((choice) => choice !== null);
  const heuristic = [...candidates].sort(
    (a, b) =>
      b.distance - a.distance ||
      compareId(a.source, b.source) ||
      compareId(a.target, b.target),
  )[0];
  if (!heuristic) return null;
  for (const candidate of candidates) {
    candidate.heuristic =
      candidate.source === heuristic.source &&
      candidate.target === heuristic.target;
  }
  candidates.sort(
    (a, b) =>
      a.bridges - b.bridges ||
      a.expectedLoss - b.expectedLoss ||
      compareId(a.source, b.source) ||
      compareId(a.target, b.target),
  );
  return {
    candidates,
    baselineLoss: totalLoss / graph.edges.length,
  };
}
