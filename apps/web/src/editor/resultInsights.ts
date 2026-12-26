import type {
  ExperimentRecord,
  ExperimentReport,
} from "@graph-in-the-lab/contracts";

export type RunStatus = ExperimentRecord["results"][number]["status"];

export type CellRunSummary = {
  planned: number;
  completed: number;
  endpointMissing: number;
  statuses: Record<RunStatus, number>;
  duplicateRuns: number;
};

export type MatchedDifference = {
  repetition: number;
  value: number;
};

export function sameCell(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function summarizeCellRuns(
  record: ExperimentRecord,
  selectedCell: unknown,
): CellRunSummary {
  const statuses: Record<RunStatus, number> = {
    queued: 0,
    running: 0,
    paused: 0,
    completed: 0,
    cancelled: 0,
    failed: 0,
  };
  let planned = 0;
  let completed = 0;
  let endpointMissing = 0;
  const seen = new Set<string>();
  let duplicateRuns = 0;
  const selectedKey = JSON.stringify(selectedCell);
  if (!selectedCell)
    return { planned, completed, endpointMissing, statuses, duplicateRuns };

  record.plan.runs.forEach((run, index) => {
    if (JSON.stringify(run.cell) !== selectedKey) return;
    planned++;
    const result = record.results[index];
    if (!result) {
      endpointMissing++;
      return;
    }
    statuses[result.status]++;
    if (result.status === "completed" && result.endpoint !== null) {
      completed++;
      const signature = JSON.stringify([
        run.manifest.graph_sha256,
        run.process_seed,
        result.output_sha256,
      ]);
      if (seen.has(signature)) duplicateRuns++;
      else seen.add(signature);
    } else if (result.status === "completed") endpointMissing++;
  });
  return { planned, completed, endpointMissing, statuses, duplicateRuns };
}

export function matchedDifferences(
  record: ExperimentRecord,
  report: ExperimentReport,
  comparisonIndex: number,
): MatchedDifference[] {
  const comparison = report.comparisons.find(
    (item) => item.index === comparisonIndex,
  );
  if (!comparison || comparison.method !== "paired") return [];
  const referenceCell = report.cells[report.options.reference]?.cell;
  const otherCell = report.cells[comparisonIndex]?.cell;
  if (!referenceCell || !otherCell) return [];

  const collect = (cell: unknown) => {
    const values = new Map<
      number,
      { endpoint: number; graphDigest: string; processSeed: number }
    >();
    record.plan.runs.forEach((run, index) => {
      const result = record.results[index];
      if (
        !sameCell(run.cell, cell) ||
        run.cell.family !== referenceCell.family ||
        !result ||
        result.status !== "completed" ||
        result.endpoint === null
      )
        return;
      values.set(run.repetition, {
        endpoint: result.endpoint,
        graphDigest: run.manifest.graph_sha256,
        processSeed: run.process_seed,
      });
    });
    return values;
  };
  const reference = collect(referenceCell);
  const other = collect(otherCell);
  const result: MatchedDifference[] = [];
  for (const [repetition, left] of reference) {
    const right = other.get(repetition);
    if (
      !right ||
      left.graphDigest !== right.graphDigest ||
      left.processSeed !== right.processSeed
    )
      continue;
    const nodes = record.plan.design.nodes;
    result.push({
      repetition,
      value:
        (Math.round(right.endpoint * nodes) -
          Math.round(left.endpoint * nodes)) /
        nodes,
    });
  }
  return result.sort((a, b) => a.repetition - b.repetition);
}
