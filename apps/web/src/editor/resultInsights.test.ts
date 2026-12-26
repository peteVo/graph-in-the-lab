import { describe, expect, it } from "vitest";
import type {
  ExperimentRecord,
  ExperimentReport,
} from "@graph-in-the-lab/contracts";
import { matchedDifferences, summarizeCellRuns } from "./resultInsights";

const a = {
  family: "er",
  strategy: "random",
  count: 0,
  probability: null,
} as const;
const b = {
  family: "er",
  strategy: "degree",
  count: 1,
  probability: null,
} as const;
function fixture(
  statuses = ["completed", "completed", "completed", "completed"],
): ExperimentRecord {
  const cells = [a, b];
  const runs = cells.flatMap((cell) =>
    [1, 2].map((repetition) => ({
      cell,
      repetition,
      graph_seed: repetition,
      process_seed: repetition + 10,
      start_seed: null,
      manifest: { graph_sha256: `graph-${repetition}` },
    })),
  );
  const results = runs.map((_, index) => {
    const status = statuses[index] ?? "completed";
    return {
      id: `${index}`,
      status,
      endpoint: status === "completed" ? [0.2, 0.3, 0.4, 0.7][index] : null,
      completed_steps: 1,
      issue: null,
      output_sha256: `output-${index}`,
    };
  });
  return {
    id: "fixture",
    created_at: "",
    plan_sha256: "plan",
    plan: {
      design: {
        pairing: "paired",
        repetitions: 2,
        sweep: { model: "robustness" },
        nodes: 10,
      },
      runs,
      design_version: "1",
      transitions: 0,
      node_snapshots: 0,
    },
    results,
  } as unknown as ExperimentRecord;
}

function report(method: "paired" | "welch" = "paired"): ExperimentReport {
  return {
    options: { reference: 0, resamples: 0 },
    cells: [{ cell: a }, { cell: b }],
    comparisons: [{ index: 1, method, effect: 0.3 }],
  } as unknown as ExperimentReport;
}

describe("result explanations", () => {
  it("accounts for complete, failed and cancelled runs without inventing endpoints", () => {
    const record = fixture(["completed", "completed", "failed", "cancelled"]);
    expect(summarizeCellRuns(record, a)).toMatchObject({
      planned: 2,
      completed: 2,
      statuses: { completed: 2, failed: 0, cancelled: 0 },
      endpointMissing: 0,
    });
    expect(summarizeCellRuns(record, b)).toMatchObject({
      planned: 2,
      completed: 0,
      statuses: { failed: 1, cancelled: 1 },
      endpointMissing: 0,
    });
  });

  it("counts missing result records and completed runs with no endpoint", () => {
    const record = fixture();
    record.results[2].endpoint = null;
    record.results.pop();
    expect(summarizeCellRuns(record, b)).toMatchObject({
      planned: 2,
      completed: 0,
      endpointMissing: 2,
      statuses: { completed: 1 },
    });
  });

  it("shows per-repeat other-minus-reference differences only for paired, seed-matched outcomes", () => {
    expect(matchedDifferences(fixture(), report(), 1)).toEqual([
      { repetition: 1, value: 0.2 },
      { repetition: 2, value: 0.4 },
    ]);
    expect(matchedDifferences(fixture(), report("welch"), 1)).toEqual([]);
  });

  it("excludes a pair if graph provenance differs and detects identical reruns within a cell", () => {
    const record = fixture();
    record.plan.runs[2].manifest.graph_sha256 = "other-graph";
    expect(matchedDifferences(record, report(), 1)).toEqual([
      { repetition: 2, value: 0.4 },
    ]);
    record.plan.runs[1].manifest.graph_sha256 =
      record.plan.runs[0].manifest.graph_sha256;
    record.plan.runs[1].process_seed = record.plan.runs[0].process_seed;
    record.results[1].output_sha256 = record.results[0].output_sha256;
    expect(summarizeCellRuns(record, a).duplicateRuns).toBe(1);
  });
});
