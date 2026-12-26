import type { Graph } from "./graph";

export type AttributeValue = boolean | number | string | null;
export type GroupValue = { key: string; value: AttributeValue; count: number };
export type OrderedSelection = { edgeIds: string[]; errors: string[] };

export function valueKey(value: AttributeValue) {
  if (value === null) return "null:";
  if (typeof value === "boolean") return `boolean:${value ? "true" : "false"}`;
  if (typeof value === "number")
    return `number:${Object.is(value, -0) ? "-0" : String(value)}`;
  return `string:${value}`;
}

export function groupValues(graph: Graph, attribute: string): GroupValue[] {
  const values = new Map<string, GroupValue>();
  for (const edge of graph.edges) {
    if (
      !Object.hasOwn(edge.attributes, attribute) ||
      edge.attributes[attribute] === null
    )
      continue;
    const value = edge.attributes[attribute];
    const key = valueKey(value);
    const item = values.get(key);
    if (item) item.count += 1;
    else values.set(key, { key, value, count: 1 });
  }
  return [...values.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function unclassifiedCount(graph: Graph, attribute: string) {
  return graph.edges.filter(
    (edge) =>
      !Object.hasOwn(edge.attributes, attribute) ||
      edge.attributes[attribute] === null,
  ).length;
}

export function groupEdgeIds(graph: Graph, attribute: string, key: string) {
  return graph.edges
    .filter(
      (edge) =>
        Object.hasOwn(edge.attributes, attribute) &&
        valueKey(edge.attributes[attribute]) === key,
    )
    .map((edge) => edge.id)
    .sort();
}

export function parseOrderedEdgeIds(
  text: string,
  graph: Graph,
): OrderedSelection {
  const lines = text
    .split(/\r?\n/)
    .map((id) => id.trim())
    .filter(Boolean);
  const errors: string[] = [];
  const known = new Set(graph.edges.map(({ id }) => id));
  const seen = new Set<string>();
  for (const id of lines) {
    if (seen.has(id)) errors.push(`Duplicate edge ID ${id}`);
    else if (!known.has(id)) errors.push(`Unknown edge ID ${id}`);
    seen.add(id);
  }
  if (!lines.length) errors.push("Enter at least one edge ID.");
  return {
    edgeIds: errors.length ? [] : lines,
    errors,
  };
}
