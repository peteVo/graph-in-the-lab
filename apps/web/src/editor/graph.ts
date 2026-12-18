import type {
  EdgeOutput,
  GraphOutput,
  GraphSettingsOutput,
  NodeOutput,
  Position,
} from "@graph-in-the-lab/contracts";

export type Graph = GraphOutput;
export type Node = NodeOutput;
export type Edge = EdgeOutput;
export type Settings = GraphSettingsOutput;
export type { Position };

export type Selection = { kind: "node" | "edge"; id: string } | null;

export type History = {
  past: Graph[];
  present: Graph;
  future: Graph[];
};

const HISTORY_LIMIT = 40;
const HISTORY_ENTRIES = 250_000;

function appendSnapshot(past: Graph[], graph: Graph) {
  const snapshots = [...past.slice(1 - HISTORY_LIMIT), graph];
  let budget = HISTORY_ENTRIES;
  for (let i = snapshots.length - 1; i >= 0; i--) {
    budget -= snapshots[i].nodes.length + snapshots[i].edges.length;
    if (budget < 0) return snapshots.slice(i + 1);
  }
  return snapshots;
}
const DEFAULT_NODE_GAP = 2;

export function newHistory(graph: Graph): History {
  return { past: [], present: graph, future: [] };
}

export function commit(history: History, graph: Graph): History {
  if (graph === history.present) return history;
  return {
    past: appendSnapshot(history.past, history.present),
    present: graph,
    future: [],
  };
}

export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redo(history: History): History {
  const [next, ...future] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.present], present: next, future };
}

export function blankGraph(name = "Untitled graph"): Graph {
  return {
    schema_version: 1,
    name,
    settings: {
      directed: false,
      weighted: false,
      multigraph: false,
      allow_self_loops: false,
      weight_unit: null,
    },
    nodes: [],
    edges: [],
    positions: {},
    attributes: {},
  };
}

export function defaultPosition(index: number, count: number): Position {
  if (count < 2) return { x: 0, y: 0 };
  const angle = (2 * Math.PI * index) / count;
  const radius = Math.max(3, count / 4);
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

export function nodePosition(
  graph: Graph,
  node: Node,
  index: number,
): Position {
  return Object.hasOwn(graph.positions, node.id)
    ? graph.positions[node.id]
    : defaultPosition(index, graph.nodes.length);
}

export function nextNodePosition(graph: Graph): Position {
  if (graph.nodes.length === 0) return { x: 0, y: 0 };
  let x = -Infinity;
  let y = 0;
  graph.nodes.forEach((node, index) => {
    const position = nodePosition(graph, node, index);
    if (position.x > x) {
      x = position.x;
      y = position.y;
    }
  });
  return { x: x + DEFAULT_NODE_GAP, y };
}

export function addNode(graph: Graph, id: string, position: Position): Graph {
  const number = graph.nodes.length + 1;
  return {
    ...graph,
    nodes: [...graph.nodes, { id, label: `Node ${number}`, attributes: {} }],
    positions: { ...graph.positions, [id]: position },
  };
}

export function removeSelection(
  graph: Graph,
  selection: NonNullable<Selection>,
): Graph {
  if (selection.kind === "edge") {
    return {
      ...graph,
      edges: graph.edges.filter((edge) => edge.id !== selection.id),
    };
  }
  const positions = { ...graph.positions };
  delete positions[selection.id];
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => node.id !== selection.id),
    edges: graph.edges.filter(
      (edge) => edge.source !== selection.id && edge.target !== selection.id,
    ),
    positions,
  };
}

export function moveNode(graph: Graph, id: string, position: Position): Graph {
  const previous = Object.hasOwn(graph.positions, id)
    ? graph.positions[id]
    : undefined;
  if (previous?.x === position.x && previous.y === position.y) return graph;
  return { ...graph, positions: { ...graph.positions, [id]: position } };
}

export function edgeProblem(edges: Edge[], settings: Settings): string | null {
  const pairs = new Set<string>();
  for (const edge of edges) {
    if (!settings.allow_self_loops && edge.source === edge.target) {
      return "Enable self-loops in Graph settings to connect a node to itself.";
    }
    const endpoints = [edge.source, edge.target];
    if (!settings.directed) endpoints.sort();
    const key = endpoints.join(" ");
    if (!settings.multigraph && pairs.has(key)) {
      return "Enable parallel edges in Graph settings to keep more than one edge between these nodes.";
    }
    pairs.add(key);
  }
  return null;
}

export function changeSettings(graph: Graph, settings: Settings): Graph {
  const edges =
    graph.settings.weighted === settings.weighted
      ? graph.edges
      : graph.edges.map((edge) => ({
          ...edge,
          weight: settings.weighted ? 1 : null,
        }));
  return {
    ...graph,
    settings: {
      ...settings,
      weight_unit: settings.weighted ? settings.weight_unit : null,
    },
    edges,
  };
}
