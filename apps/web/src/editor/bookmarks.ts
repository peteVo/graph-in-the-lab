import type { BookmarkOutput } from "@graph-in-the-lab/contracts";
import { nodePosition, type Graph } from "./graph";

export function resolveBookmark(
  graph: Graph,
  bookmark: BookmarkOutput | null,
  pins: string[],
) {
  if (!bookmark && !pins.length) return { graph, missing: [], missingPins: [] };
  const nodes = new Set(bookmark?.nodes),
    edges = new Set(bookmark?.edges);
  const missingPins = new Set(pins);
  const keep = new Set(nodes);
  const visibleEdges = graph.edges.filter((edge) => {
    if (!edges.delete(edge.id)) return false;
    keep.add(edge.source);
    keep.add(edge.target);
    return true;
  });
  const positions: Graph["positions"] = Object.create(null);
  const visibleNodes = graph.nodes.filter((node, index) => {
    missingPins.delete(node.id);
    nodes.delete(node.id);
    if (!keep.has(node.id)) return false;
    positions[node.id] = nodePosition(graph, node, index);
    return true;
  });
  return {
    graph: bookmark
      ? { ...graph, nodes: visibleNodes, edges: visibleEdges, positions }
      : graph,
    missing: [...nodes, ...edges],
    missingPins: [...missingPins],
  };
}

export function preservePins(
  graph: Graph,
  pins: string[],
  positions: Graph["positions"],
) {
  if (!pins.length) return positions;
  const constrained = { ...positions };
  const fixed = new Set(pins);
  graph.nodes.forEach((node, index) => {
    if (fixed.has(node.id))
      constrained[node.id] = nodePosition(graph, node, index);
  });
  return constrained;
}
