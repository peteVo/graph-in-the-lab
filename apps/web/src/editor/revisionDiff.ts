import type { Graph } from "./graph";

export type ChangedField = {
  field: string;
  before: unknown;
  after: unknown;
};

export type EntityChange = {
  id: string;
  fields: ChangedField[];
};

export type RevisionDiff = {
  nodes: { added: string[]; removed: string[]; changed: EntityChange[] };
  edges: { added: string[]; removed: string[]; changed: EntityChange[] };
  weights: EntityChange[];
  settings: ChangedField[];
  positions: EntityChange[];
  metadata: ChangedField[];
  counts: Record<string, number>;
  truncated: boolean;
};

const DEFAULT_LIMIT = 100;

function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    a === null ||
    typeof b !== "object" ||
    b === null
  )
    return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => equal(value, b[i]))
    );
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = [
    ...new Set([...Object.keys(left), ...Object.keys(right)]),
  ].sort();
  return keys.every(
    (key) =>
      Object.hasOwn(left, key) === Object.hasOwn(right, key) &&
      equal(left[key], right[key]),
  );
}

function fields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  exclude: string[] = [],
) {
  const ignored = new Set(exclude);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => !ignored.has(key))
    .sort()
    .flatMap((key) => {
      if (equal(before[key], after[key])) return [];
      if (
        key === "attributes" &&
        typeof before[key] === "object" &&
        before[key] !== null &&
        typeof after[key] === "object" &&
        after[key] !== null
      ) {
        const left = before[key] as Record<string, unknown>;
        const right = after[key] as Record<string, unknown>;
        return [...new Set([...Object.keys(left), ...Object.keys(right)])]
          .sort()
          .filter(
            (attribute) =>
              !equal(left[attribute], right[attribute]) ||
              Object.hasOwn(left, attribute) !==
                Object.hasOwn(right, attribute),
          )
          .map((attribute) => ({
            field: `attributes.${attribute}`,
            before: Object.hasOwn(left, attribute)
              ? left[attribute]
              : "(absent)",
            after: Object.hasOwn(right, attribute)
              ? right[attribute]
              : "(absent)",
          }));
      }
      return [
        {
          field: key,
          before: Object.hasOwn(before, key) ? before[key] : "(absent)",
          after: Object.hasOwn(after, key) ? after[key] : "(absent)",
        },
      ];
    });
}

function byId<T extends { id: string }>(items: T[]) {
  return new Map(items.map((item) => [item.id, item]));
}

export function compareRevisions(
  before: Graph,
  after: Graph,
  limit = DEFAULT_LIMIT,
): RevisionDiff {
  const cap = Math.max(0, Math.floor(limit));
  const beforeNodes = byId(before.nodes);
  const afterNodes = byId(after.nodes);
  const beforeEdges = byId(before.edges);
  const afterEdges = byId(after.edges);
  const nodesAdded = [...afterNodes.keys()]
    .filter((id) => !beforeNodes.has(id))
    .sort();
  const nodesRemoved = [...beforeNodes.keys()]
    .filter((id) => !afterNodes.has(id))
    .sort();
  const nodesChanged = [...beforeNodes.keys()]
    .filter((id) => afterNodes.has(id))
    .sort()
    .flatMap((id) => {
      const a = beforeNodes.get(id)!;
      const b = afterNodes.get(id)!;
      const changed = fields(
        a as unknown as Record<string, unknown>,
        b as unknown as Record<string, unknown>,
        ["id"],
      );
      return changed.length ? [{ id, fields: changed }] : [];
    });
  const edgesAdded = [...afterEdges.keys()]
    .filter((id) => !beforeEdges.has(id))
    .sort();
  const edgesRemoved = [...beforeEdges.keys()]
    .filter((id) => !afterEdges.has(id))
    .sort();
  const edgesChanged = [...beforeEdges.keys()]
    .filter((id) => afterEdges.has(id))
    .sort()
    .flatMap((id) => {
      const a = beforeEdges.get(id)!;
      const b = afterEdges.get(id)!;
      const changed = fields(
        a as unknown as Record<string, unknown>,
        b as unknown as Record<string, unknown>,
        ["id", "weight"],
      );
      return changed.length ? [{ id, fields: changed }] : [];
    });
  const weights = [...beforeEdges.keys()]
    .filter((id) => afterEdges.has(id))
    .sort()
    .flatMap((id) => {
      const a = beforeEdges.get(id)!.weight;
      const b = afterEdges.get(id)!.weight;
      return Object.is(a, b)
        ? []
        : [{ id, fields: [{ field: "weight", before: a, after: b }] }];
    });
  const positionIds = [
    ...new Set([
      ...Object.keys(before.positions),
      ...Object.keys(after.positions),
    ]),
  ].sort();
  const positions = positionIds.flatMap((id) => {
    const a = before.positions[id];
    const b = after.positions[id];
    if (!beforeNodes.has(id) || !afterNodes.has(id) || equal(a, b)) return [];
    return [
      {
        id,
        fields: [{ field: "position", before: a ?? null, after: b ?? null }],
      },
    ];
  });
  const settings = fields(before.settings, after.settings);
  const metadata = fields(
    {
      name: before.name,
      schema_version: before.schema_version,
      attributes: before.attributes,
    },
    {
      name: after.name,
      schema_version: after.schema_version,
      attributes: after.attributes,
    },
  );
  const totals = {
    nodesAdded: nodesAdded.length,
    nodesRemoved: nodesRemoved.length,
    nodesChanged: nodesChanged.length,
    edgesAdded: edgesAdded.length,
    edgesRemoved: edgesRemoved.length,
    edgesChanged: edgesChanged.length,
    weights: weights.length,
    settings: settings.length,
    positions: positions.length,
    metadata: metadata.length,
  };
  let remaining = cap;
  const take = <T>(items: T[]) => {
    const shown = items.slice(0, remaining);
    remaining = Math.max(0, remaining - shown.length);
    return shown;
  };
  const result = {
    nodes: {
      added: take(nodesAdded),
      removed: take(nodesRemoved),
      changed: take(nodesChanged),
    },
    edges: {
      added: take(edgesAdded),
      removed: take(edgesRemoved),
      changed: take(edgesChanged),
    },
    weights: take(weights),
    settings: take(settings),
    positions: take(positions),
    metadata: take(metadata),
    counts: totals,
    truncated:
      Object.values(totals).reduce((sum, count) => sum + count, 0) > cap,
  };
  return result;
}

export function createScenarioGraph(
  source: Graph,
  name: string,
  rationale: string,
  parentId: string,
  parentRevision: number,
): Graph | null {
  const scenarioName = name.trim();
  const reason = rationale.trim();
  if (
    !scenarioName ||
    scenarioName.length > 120 ||
    !reason ||
    reason.length > 4000
  )
    return null;
  const attributes = { ...source.attributes };
  const keys = [
    "scenario_parent_project_id",
    "scenario_parent_revision",
    "scenario_rationale",
  ];
  const actual = keys.map((key) => {
    let candidate = key;
    let suffix = 2;
    while (Object.hasOwn(attributes, candidate))
      candidate = `${key}_${suffix++}`;
    return candidate;
  });
  if (Object.keys(attributes).length + 3 > 64) return null;
  attributes[actual[0]] = parentId;
  attributes[actual[1]] = parentRevision;
  attributes[actual[2]] = reason;
  return { ...source, name: scenarioName, attributes };
}
