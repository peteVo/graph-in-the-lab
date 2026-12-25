import { nodePosition, type Graph, type Position } from "./graph";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

type Direction = "both" | "outgoing" | "incoming";
type Scope = { kind: "component" | "ego"; anchor: string } | null;
type Value = Graph["nodes"][number]["attributes"][string];

export type Exploration = {
  query: string;
  minimumWeight: number | null;
  scope: Scope;
  radius: number;
  direction: Direction;
  labels: boolean;
  weights: boolean;
  color: string;
  size: string;
};

export const initialExploration: Exploration = {
  query: "",
  minimumWeight: null,
  scope: null,
  radius: 1,
  direction: "both",
  labels: true,
  weights: true,
  color: "",
  size: "",
};

export type Appearance = {
  labels: boolean;
  weights: boolean;
  colors: Map<string, string>;
  sizes: Map<string, number>;
  edgeColors?: Map<string, string>;
  edgeSizes?: Map<string, number>;
  colorLabels?: Map<string, string>;
  legend: {
    title: string;
    attribute?: boolean;
    entries: { label: string; color: string; group?: number }[];
  } | null;
};

function neighborhood(
  graph: Graph,
  scope: NonNullable<Scope>,
  radius: number,
  direction: Direction,
) {
  const adjacency = new Map(graph.nodes.map(({ id }) => [id, [] as string[]]));
  const reachable = new Set<string>();
  const queue = [{ id: scope.anchor, distance: 0 }];
  const both =
    scope.kind === "component" ||
    !graph.settings.directed ||
    direction === "both";
  for (const { source, target } of graph.edges) {
    if (both || direction === "outgoing") adjacency.get(source)?.push(target);
    if (both || direction === "incoming") adjacency.get(target)?.push(source);
  }
  if (!adjacency.has(scope.anchor)) return null;
  reachable.add(scope.anchor);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const { id, distance } = queue[cursor];
    if (scope.kind === "ego" && distance >= radius) continue;
    for (const next of adjacency.get(id) ?? []) {
      if (reachable.has(next)) continue;
      reachable.add(next);
      queue.push({ id: next, distance: distance + 1 });
    }
  }
  return reachable;
}

export function exploreGraph(graph: Graph, settings: Exploration): Graph {
  const query = settings.query.trim().toLowerCase();
  const minimum = graph.settings.weighted ? settings.minimumWeight : null;
  const reachable = settings.scope
    ? neighborhood(graph, settings.scope, settings.radius, settings.direction)
    : null;
  if (!query && !reachable && minimum === null) return graph;

  const nodes: Graph["nodes"] = [];
  const positions: Record<string, Position> = Object.create(null);
  graph.nodes.forEach((node, index) => {
    if (reachable && !reachable.has(node.id)) return;
    if (
      query &&
      ![
        node.id,
        node.label ?? "",
        ...Object.values(node.attributes).map(String),
      ].some((value) => value.toLowerCase().includes(query))
    )
      return;
    nodes.push(node);
    positions[node.id] = nodePosition(graph, node, index);
  });
  const ids = new Set(nodes.map(({ id }) => id));
  const edges = graph.edges.filter(
    ({ source, target, weight }) =>
      ids.has(source) &&
      ids.has(target) &&
      (minimum === null || (weight !== null && weight >= minimum)),
  );
  return { ...graph, nodes, edges, positions };
}

function readAttribute(
  node: Graph["nodes"][number],
  key: string,
): Value | undefined {
  return Object.hasOwn(node.attributes, key) ? node.attributes[key] : undefined;
}

export function appearance(
  graph: Pick<Graph, "nodes" | "edges">,
  settings: Exploration,
  theme: CanvasTheme = "light",
): Appearance {
  const { category: palette, dot: neutral, other } = graphPalette[theme];
  const colors = new Map<string, string>();
  const sizes = new Map<string, number>();
  let legend: Appearance["legend"] = null;
  if (settings.color) {
    const values = new Map<string, string | undefined>();
    for (const node of graph.nodes)
      values.set(node.id, JSON.stringify(readAttribute(node, settings.color)));
    const categories = [...new Set(values.values())]
      .filter((value) => value !== undefined)
      .sort();
    const selected = new Map(
      categories
        .slice(0, palette.length)
        .map((value, index) => [value, palette[index]]),
    );
    const entries = [...selected].map(([label, color]) => ({ label, color }));
    if (categories.length > palette.length)
      entries.push({ label: "Other values", color: other });
    if ([...values.values()].includes(undefined))
      entries.push({ label: "Missing", color: neutral });
    for (const [id, value] of values)
      colors.set(
        id,
        value === undefined ? neutral : (selected.get(value) ?? other),
      );
    legend = { title: settings.color, attribute: true, entries };
  }

  if (settings.size) {
    const values = new Map<string, number>();
    if (settings.size === "degree") {
      for (const { id } of graph.nodes) values.set(id, 0);
      for (const { source, target } of graph.edges) {
        values.set(source, (values.get(source) ?? 0) + 1);
        values.set(target, (values.get(target) ?? 0) + 1);
      }
    } else {
      const key = settings.size.slice("attribute:".length);
      for (const node of graph.nodes) {
        const value = readAttribute(node, key);
        if (typeof value === "number") values.set(node.id, value);
      }
    }
    let min = Infinity;
    let max = -Infinity;
    for (const value of values.values()) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    const span = max - min;
    const scale = Math.max(Math.abs(min), Math.abs(max)) || 1;
    for (const [id, value] of values) {
      const fraction =
        min === max
          ? 0.5
          : Number.isFinite(span)
            ? (value - min) / span
            : (value / scale - min / scale) / (max / scale - min / scale);
      sizes.set(id, 6 + 12 * fraction);
    }
  }
  return {
    colors,
    sizes,
    legend,
    labels: settings.labels,
    weights: settings.weights,
  };
}
