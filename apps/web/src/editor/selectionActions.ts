import type { Graph, Node, Edge } from "./graph";

export const MAX_SELECTION_BATCH = 5_000;
export const MAX_ENTITY_ATTRIBUTES = 64;
export const MAX_ATTRIBUTE_NAME_LENGTH = 128;
export const MAX_ATTRIBUTE_TEXT_LENGTH = 8_192;
export const SELECTION_EXPORT_FORMAT = "graph-selection-1";

export type SelectionKind = "node" | "edge";
export type SearchMode = "text" | "attributes";
export type SelectionSource = "all" | "visible";
export type SelectionProject = {
  id: string;
  revision: number;
};
export type AttributeValue = boolean | number | string | null;

export type AttributePreview = {
  keyValid: boolean;
  valueValid: boolean;
  selected: number;
  applicableIds: string[];
  collisionIds: string[];
  atLimitIds: string[];
  missingIds: string[];
};

export type OmittedEdge = {
  id: string;
  source: string;
  target: string;
  reason: "boundary" | "not-selected";
};

export type SelectionExport = {
  format: typeof SELECTION_EXPORT_FORMAT;
  source: SelectionProject & { dirty: boolean };
  selection: { kind: SelectionKind; ids: string[] };
  graph: Graph;
  mapping: {
    includedNodeIds: string[];
    includedEdgeIds: string[];
    omittedEdges: OmittedEdge[];
  };
};

export type SelectionExportResult =
  | { ok: true; output: SelectionExport }
  | { ok: false; reason: "empty" | "too-many" | "missing" | "provenance" };

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function attributesText(
  attributes: Node["attributes"] | Edge["attributes"],
): string {
  return Object.entries(attributes)
    .map(([key, value]) => `${key} ${String(value)}`)
    .join(" ")
    .toLocaleLowerCase();
}

export function filterSelection(
  graph: Graph,
  visible: Graph,
  kind: SelectionKind,
  source: SelectionSource,
  mode: SearchMode,
  query: string,
  attributeKey = "",
): string[] {
  const visibleIds = new Set(
    (kind === "node" ? visible.nodes : visible.edges).map(({ id }) => id),
  );
  const entries = kind === "node" ? graph.nodes : graph.edges;
  const needle = query.trim().toLocaleLowerCase();
  return entries
    .filter(({ id }) => source === "all" || visibleIds.has(id))
    .filter((entry) => {
      const attr = entry.attributes;
      const attrText = attributeKey
        ? Object.hasOwn(attr, attributeKey)
          ? `${attributeKey} ${String(attr[attributeKey])}`.toLocaleLowerCase()
          : ""
        : attributesText(attr);
      if (mode === "attributes" && !attrText) return false;
      if (!needle) return mode !== "attributes" || Boolean(attrText);
      if (mode === "attributes") return attrText.includes(needle);
      const text =
        kind === "node"
          ? `${entry.id} ${(entry as Node).label ?? ""} ${attrText}`
          : `${entry.id} ${(entry as Edge).source} ${(entry as Edge).target} ${attrText}`;
      return text.toLocaleLowerCase().includes(needle);
    })
    .map(({ id }) => id)
    .sort(compareId);
}

export function previewAttributeEdit(
  graph: Graph,
  kind: SelectionKind,
  ids: string[],
  rawKey: string,
  value: AttributeValue,
  overwrite: boolean,
): AttributePreview {
  const key = rawKey.trim();
  const keyValid = key.length > 0 && key.length <= MAX_ATTRIBUTE_NAME_LENGTH;
  const valueValid =
    typeof value === "string"
      ? value.length <= MAX_ATTRIBUTE_TEXT_LENGTH
      : typeof value !== "number" || Number.isFinite(value);
  const entries = kind === "node" ? graph.nodes : graph.edges;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const selected = ids.length;
  const missingIds = ids.filter((id) => !byId.has(id));
  const collisionIds: string[] = [];
  const atLimitIds: string[] = [];
  const applicableIds: string[] = [];
  if (!keyValid || !valueValid || selected > MAX_SELECTION_BATCH) {
    return {
      keyValid,
      valueValid,
      selected,
      applicableIds,
      collisionIds,
      atLimitIds,
      missingIds,
    };
  }
  for (const id of ids) {
    const entry = byId.get(id);
    if (!entry) continue;
    if (Object.hasOwn(entry.attributes, key)) {
      collisionIds.push(id);
      if (!overwrite) continue;
    } else if (Object.keys(entry.attributes).length >= MAX_ENTITY_ATTRIBUTES) {
      atLimitIds.push(id);
      continue;
    }
    applicableIds.push(id);
  }
  return {
    keyValid,
    valueValid,
    selected,
    applicableIds,
    collisionIds,
    atLimitIds,
    missingIds,
  };
}

export function applyAttributeEdit(
  graph: Graph,
  kind: SelectionKind,
  preview: AttributePreview,
  rawKey: string,
  value: AttributeValue,
): Graph {
  if (!preview.keyValid || !preview.valueValid || !preview.applicableIds.length)
    return graph;
  const key = rawKey.trim();
  const ids = new Set(preview.applicableIds);
  if (kind === "node") {
    return {
      ...graph,
      nodes: graph.nodes.map((node) =>
        ids.has(node.id)
          ? { ...node, attributes: { ...node.attributes, [key]: value } }
          : node,
      ),
    };
  }
  return {
    ...graph,
    edges: graph.edges.map((edge) =>
      ids.has(edge.id)
        ? { ...edge, attributes: { ...edge.attributes, [key]: value } }
        : edge,
    ),
  };
}

export function createSelectionExport(
  graph: Graph,
  kind: SelectionKind,
  selectedIds: string[],
  project: SelectionProject,
  dirty: boolean,
): SelectionExportResult {
  if (selectedIds.length > MAX_SELECTION_BATCH)
    return { ok: false, reason: "too-many" };
  const ids = [...new Set(selectedIds)].sort(compareId);
  if (!ids.length) return { ok: false, reason: "empty" };
  if (ids.length > MAX_SELECTION_BATCH)
    return { ok: false, reason: "too-many" };
  const entries = kind === "node" ? graph.nodes : graph.edges;
  const available = new Set(entries.map(({ id }) => id));
  if (ids.some((id) => !available.has(id)))
    return { ok: false, reason: "missing" };

  const selectedEdges = new Set(kind === "edge" ? ids : []);
  const selectedNodes =
    kind === "node"
      ? new Set(ids)
      : new Set(
          graph.edges
            .filter((edge) => selectedEdges.has(edge.id))
            .flatMap((edge) => [edge.source, edge.target]),
        );
  const includedEdges = graph.edges.filter((edge) =>
    kind === "node"
      ? selectedNodes.has(edge.source) && selectedNodes.has(edge.target)
      : selectedEdges.has(edge.id),
  );
  const includedEdgeIds = includedEdges.map(({ id }) => id).sort(compareId);
  const includedNodeIds = [...selectedNodes].sort(compareId);
  const includedEdgeSet = new Set(includedEdgeIds);
  const omittedEdges = graph.edges
    .filter((edge) => !includedEdgeSet.has(edge.id))
    .flatMap((edge): OmittedEdge[] => {
      const sourceInside = selectedNodes.has(edge.source);
      const targetInside = selectedNodes.has(edge.target);
      if (!sourceInside && !targetInside) return [];
      return [
        {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          reason: sourceInside !== targetInside ? "boundary" : "not-selected",
        },
      ];
    })
    .sort((a, b) => compareId(a.id, b.id));

  const provenance = {
    "selection.parent_project_id": project.id,
    "selection.parent_revision": project.revision,
    "selection.parent_unsaved": dirty,
    "selection.kind": kind,
  };
  if (
    Object.keys(graph.attributes).length + Object.keys(provenance).length >
    64
  )
    return { ok: false, reason: "provenance" };
  if (
    Object.keys(provenance).some((key) => Object.hasOwn(graph.attributes, key))
  )
    return { ok: false, reason: "provenance" };

  const nodes = graph.nodes
    .filter((node) => selectedNodes.has(node.id))
    .sort((a, b) => compareId(a.id, b.id));
  const edges = includedEdges.sort((a, b) => compareId(a.id, b.id));
  const subset: Graph = {
    ...graph,
    name: `${graph.name} selection`.slice(0, 120),
    nodes,
    edges,
    positions: Object.fromEntries(
      Object.entries(graph.positions).filter(([id]) => selectedNodes.has(id)),
    ),
    attributes: { ...graph.attributes, ...provenance },
  };
  return {
    ok: true,
    output: {
      format: SELECTION_EXPORT_FORMAT,
      source: { ...project, dirty },
      selection: { kind, ids },
      graph: subset,
      mapping: { includedNodeIds, includedEdgeIds, omittedEdges },
    },
  };
}
