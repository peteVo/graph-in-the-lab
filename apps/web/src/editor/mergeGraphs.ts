import type {
  EdgeOutput,
  GraphOutput,
  NodeOutput,
} from "@graph-in-the-lab/contracts";

export type Graph = GraphOutput;
export type MergeOptions = {
  renameIncomingCollisions: boolean;
  skipParallelEdges: boolean;
};
export type MergeAction = {
  incomingId: string;
  resultId: string | null;
  action: "added" | "matched" | "renamed" | "skipped" | "blocked";
};
export type MergeConflict = {
  message: string;
  id?: string;
};
export type MergePreview = {
  mergedGraph: Graph | null;
  conflicts: MergeConflict[];
  nodeActions: MergeAction[];
  edgeActions: MergeAction[];
  graphAttributeRenames: Array<{ from: string; to: string }>;
  filledPositions: string[];
  settingsMatch: boolean;
};

const MAX_NODES = 50_000;
const MAX_EDGES = 200_000;
const MAX_ATTRIBUTES = 64;

function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, normalized(item)]),
    );
  }
  return value;
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(normalized(a)) === JSON.stringify(normalized(b));
}

function uniqueId(original: string, suffix: string, used: Set<string>) {
  for (let count = 1; ; count++) {
    const tail = `-${suffix}${count === 1 ? "" : `-${count}`}`;
    const candidate = `${original.slice(0, 80 - tail.length)}${tail}`;
    if (!used.has(candidate)) return candidate;
  }
}

function uniqueAttributeKey(original: string, used: Set<string>) {
  for (let count = 1; ; count++) {
    const tail = count === 1 ? "" : `-${count}`;
    const prefix = "incoming.";
    const candidate = `${prefix}${original.slice(0, 128 - prefix.length - tail.length)}${tail}`;
    if (!used.has(candidate)) return candidate;
  }
}

function edgePair(
  edge: Pick<EdgeOutput, "source" | "target">,
  directed: boolean,
) {
  return directed || edge.source <= edge.target
    ? `${edge.source}\u0000${edge.target}`
    : `${edge.target}\u0000${edge.source}`;
}

function sameNode(a: NodeOutput, b: NodeOutput) {
  return a.label === b.label && sameValue(a.attributes, b.attributes);
}

function sameEdgeData(a: EdgeOutput, b: EdgeOutput, directed: boolean) {
  return (
    edgePair(a, directed) === edgePair(b, directed) &&
    a.weight === b.weight &&
    sameValue(a.attributes, b.attributes)
  );
}

export function mergeGraphs(
  base: Graph,
  incoming: Graph,
  options: MergeOptions = {
    renameIncomingCollisions: false,
    skipParallelEdges: false,
  },
): MergePreview {
  const conflicts: MergeConflict[] = [];
  const nodeActions: MergeAction[] = [];
  const edgeActions: MergeAction[] = [];
  const graphAttributeRenames: Array<{ from: string; to: string }> = [];
  const filledPositions: string[] = [];
  if (!sameValue(base.settings, incoming.settings)) {
    return {
      mergedGraph: null,
      conflicts: [{ message: "Graph settings must match exactly." }],
      nodeActions,
      edgeActions,
      graphAttributeRenames,
      filledPositions,
      settingsMatch: false,
    };
  }

  const nodes = [...base.nodes];
  const positions = { ...base.positions };
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const nodeMap = new Map<string, string>();
  const usedNodeIds = new Set([
    ...nodeById.keys(),
    ...incoming.nodes.map((node) => node.id),
  ]);

  for (const node of incoming.nodes) {
    const existing = nodeById.get(node.id);
    const basePosition = Object.hasOwn(positions, node.id)
      ? positions[node.id]
      : undefined;
    const incomingPosition = Object.hasOwn(incoming.positions, node.id)
      ? incoming.positions[node.id]
      : undefined;
    if (existing && sameNode(existing, node)) {
      if (
        basePosition &&
        incomingPosition &&
        !sameValue(basePosition, incomingPosition)
      ) {
        if (!options.renameIncomingCollisions) {
          conflicts.push({
            message: "Incoming node position conflicts with the base graph.",
            id: node.id,
          });
          nodeActions.push({
            incomingId: node.id,
            resultId: null,
            action: "blocked",
          });
          continue;
        }
      } else {
        nodeMap.set(node.id, node.id);
        if (!basePosition && incomingPosition) {
          positions[node.id] = incomingPosition;
          filledPositions.push(node.id);
        }
        nodeActions.push({
          incomingId: node.id,
          resultId: node.id,
          action: "matched",
        });
        continue;
      }
    }
    if (existing && !options.renameIncomingCollisions) {
      conflicts.push({
        message: "Incoming node ID conflicts with different node data.",
        id: node.id,
      });
      nodeActions.push({
        incomingId: node.id,
        resultId: null,
        action: "blocked",
      });
      continue;
    }
    const resultId = existing
      ? uniqueId(node.id, "incoming", usedNodeIds)
      : node.id;
    usedNodeIds.add(resultId);
    nodeMap.set(node.id, resultId);
    nodes.push({ ...node, id: resultId });
    if (incomingPosition) positions[resultId] = incomingPosition;
    nodeActions.push({
      incomingId: node.id,
      resultId,
      action: existing ? "renamed" : "added",
    });
  }

  const attributes: Graph["attributes"] = Object.assign(
    Object.create(null),
    base.attributes,
  );
  const usedAttributeKeys = new Set([
    ...Object.keys(attributes),
    ...Object.keys(incoming.attributes),
  ]);
  for (const [key, value] of Object.entries(incoming.attributes)) {
    if (!Object.hasOwn(attributes, key)) {
      attributes[key] = value;
    } else if (sameValue(attributes[key], value)) {
      continue;
    } else if (options.renameIncomingCollisions) {
      const renamedKey = uniqueAttributeKey(key, usedAttributeKeys);
      attributes[renamedKey] = value;
      usedAttributeKeys.add(renamedKey);
      graphAttributeRenames.push({ from: key, to: renamedKey });
    } else {
      conflicts.push({
        message: "Graph metadata conflicts with the base graph.",
        id: key,
      });
    }
  }

  const edges = [...base.edges];
  const edgeById = new Map(edges.map((edge) => [edge.id, edge]));
  const usedEdgeIds = new Set([
    ...edgeById.keys(),
    ...incoming.edges.map((edge) => edge.id),
  ]);
  const directed = base.settings.directed;
  const simple = !base.settings.multigraph;
  const existingByPair = new Map<string, EdgeOutput>();
  if (simple) {
    for (const edge of edges)
      existingByPair.set(edgePair(edge, directed), edge);
  }
  for (const edge of incoming.edges) {
    const source = nodeMap.get(edge.source);
    const target = nodeMap.get(edge.target);
    if (!source || !target) {
      conflicts.push({
        message:
          "Incoming edge depends on a node collision that must be resolved.",
        id: edge.id,
      });
      edgeActions.push({
        incomingId: edge.id,
        resultId: null,
        action: "blocked",
      });
      continue;
    }
    const mapped: EdgeOutput = { ...edge, source, target };
    const sameId = edgeById.get(edge.id);
    if (sameId && sameEdgeData(sameId, mapped, directed)) {
      edgeActions.push({
        incomingId: edge.id,
        resultId: sameId.id,
        action: "matched",
      });
      continue;
    }
    let resultId = edge.id;
    if (sameId) {
      if (!options.renameIncomingCollisions) {
        conflicts.push({
          message: "Incoming edge ID conflicts with different edge data.",
          id: edge.id,
        });
        edgeActions.push({
          incomingId: edge.id,
          resultId: null,
          action: "blocked",
        });
        continue;
      }
      resultId = uniqueId(edge.id, "incoming", usedEdgeIds);
    }
    const candidate: EdgeOutput = { ...mapped, id: resultId };
    const samePair = simple
      ? existingByPair.get(edgePair(candidate, directed))
      : undefined;
    if (samePair) {
      if (sameEdgeData(samePair, candidate, directed)) {
        edgeActions.push({
          incomingId: edge.id,
          resultId: samePair.id,
          action: "matched",
        });
        continue;
      }
      if (options.skipParallelEdges) {
        edgeActions.push({
          incomingId: edge.id,
          resultId: null,
          action: "skipped",
        });
        continue;
      }
      conflicts.push({
        message: "Incoming edge would create a simple-graph parallel edge.",
        id: edge.id,
      });
      edgeActions.push({
        incomingId: edge.id,
        resultId: null,
        action: "blocked",
      });
      continue;
    }
    edges.push(candidate);
    edgeById.set(candidate.id, candidate);
    usedEdgeIds.add(candidate.id);
    if (simple) existingByPair.set(edgePair(candidate, directed), candidate);
    edgeActions.push({
      incomingId: edge.id,
      resultId: candidate.id,
      action: candidate.id === edge.id ? "added" : "renamed",
    });
  }

  if (nodes.length > MAX_NODES)
    conflicts.push({ message: "Merged graph would exceed the node limit." });
  if (edges.length > MAX_EDGES)
    conflicts.push({ message: "Merged graph would exceed the edge limit." });
  if (Object.keys(attributes).length > MAX_ATTRIBUTES)
    conflicts.push({
      message: "Merged graph would exceed the attribute limit.",
    });

  const mergedGraph = conflicts.length
    ? null
    : {
        schema_version: base.schema_version,
        name: base.name,
        settings: base.settings,
        nodes,
        edges,
        positions,
        attributes,
      };
  return {
    mergedGraph,
    conflicts,
    nodeActions,
    edgeActions,
    graphAttributeRenames,
    filledPositions,
    settingsMatch: true,
  };
}
