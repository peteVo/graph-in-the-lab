import { describe, expect, it } from "vitest";
import { blankGraph, type Graph } from "./graph";
import { compareRevisions, createScenarioGraph } from "./revisionDiff";

const fixture: Graph = {
  ...blankGraph("baseline"),
  nodes: [
    { id: "a", label: "A", attributes: { group: "x" } },
    { id: "b", label: "B", attributes: {} },
  ],
  edges: [
    {
      id: "ab",
      source: "a",
      target: "b",
      weight: 1,
      attributes: { kind: "road" },
    },
  ],
  positions: { a: { x: 0, y: 0 }, b: { x: 2, y: 0 } },
};

describe("compareRevisions", () => {
  it("keeps layout changes separate from network edits", () => {
    const moved = {
      ...fixture,
      positions: { ...fixture.positions, a: { x: 9, y: -3 } },
    };
    const diff = compareRevisions(fixture, moved);
    expect(diff.nodes.added).toEqual([]);
    expect(diff.nodes.removed).toEqual([]);
    expect(diff.edges.added).toEqual([]);
    expect(diff.edges.removed).toEqual([]);
    expect(diff.positions).toEqual([
      {
        id: "a",
        fields: [
          { field: "position", before: { x: 0, y: 0 }, after: { x: 9, y: -3 } },
        ],
      },
    ]);
    expect(diff.counts.positions).toBe(1);
  });

  it("reports stable-ID additions, removals, properties, weights, settings and graph metadata", () => {
    const next: Graph = {
      ...fixture,
      name: "changed",
      settings: { ...fixture.settings, directed: true },
      nodes: [
        { ...fixture.nodes[0], label: "Alpha", attributes: { group: "y" } },
        { id: "c", label: "C", attributes: {} },
      ],
      edges: [
        { ...fixture.edges[0], weight: 4, attributes: { kind: "rail" } },
        { id: "bc", source: "b", target: "c", weight: 2, attributes: {} },
      ],
      positions: { a: fixture.positions.a, c: { x: 3, y: 0 } },
      attributes: { source: "scenario" },
    };
    const diff = compareRevisions(fixture, next);
    expect(diff.nodes.added).toEqual(["c"]);
    expect(diff.nodes.removed).toEqual(["b"]);
    expect(diff.nodes.changed[0]?.fields.map(({ field }) => field)).toEqual([
      "attributes.group",
      "label",
    ]);
    expect(diff.edges.added).toEqual(["bc"]);
    expect(diff.edges.changed[0]?.fields[0]?.field).toBe("attributes.kind");
    expect(diff.weights[0]?.fields[0]).toMatchObject({ before: 1, after: 4 });
    expect(diff.settings.map(({ field }) => field)).toEqual(["directed"]);
    expect(diff.metadata.map(({ field }) => field)).toEqual([
      "attributes.source",
      "name",
    ]);
  });

  it("bounds returned details while retaining full category counts", () => {
    const next = {
      ...fixture,
      nodes: [...fixture.nodes, { id: "c", label: "C", attributes: {} }],
      edges: [
        ...fixture.edges,
        { id: "bc", source: "b", target: "c", weight: null, attributes: {} },
      ],
    };
    const diff = compareRevisions(fixture, next, 1);
    expect(diff.nodes.added).toEqual(["c"]);
    expect(diff.edges.added).toEqual([]);
    expect(diff.counts.edgesAdded).toBe(1);
    expect(diff.truncated).toBe(true);
  });

  it("branches from the chosen snapshot while preserving user attributes and lineage", () => {
    const source = {
      ...fixture,
      attributes: {
        scenario_parent_project_id: "user value",
        scenario_parent_revision: 20,
        scenario_rationale: "user note",
      },
    };
    const branch = createScenarioGraph(
      source,
      "  Scenario  ",
      "  Compare removal  ",
      "parent-id",
      3,
    );
    expect(branch?.name).toBe("Scenario");
    expect(branch?.nodes).toBe(source.nodes);
    expect(branch?.attributes).toMatchObject({
      scenario_parent_project_id: "user value",
      scenario_parent_revision: 20,
      scenario_rationale: "user note",
      scenario_parent_project_id_2: "parent-id",
      scenario_parent_revision_2: 3,
      scenario_rationale_2: "Compare removal",
    });
    const full = {
      ...source,
      attributes: Object.fromEntries(
        Array.from({ length: 64 }, (_, i) => [`key-${i}`, i]),
      ),
    };
    expect(
      createScenarioGraph(full, "Scenario", "Reason", "parent-id", 1),
    ).toBeNull();
  });
});
