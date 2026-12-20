import type {
  Cell,
  CellSummary,
  ExperimentRecord,
  ExperimentReport,
  Interval,
  ReportOptionsOutput,
} from "@graph-in-the-lab/contracts";
import { useEffect, useState } from "react";
import { experimentReport } from "./api";
import ResearchExport from "./ResearchExport";
import { families, strategies } from "./experimentDesign";

export function cellLabel(cell: Cell) {
  const intervention =
    cell.probability === null
      ? `${cell.count} removed`
      : `${cell.count} vaccinated · p = ${cell.probability}`;
  return `${families[cell.family]} · ${strategies[cell.strategy]} · ${intervention}`;
}

function format(n: number | null) {
  if (n === null) return "—";
  if (n !== 0 && Math.abs(n) < 0.0001) return n.toExponential(2);
  return String(Number(n.toFixed(4)));
}

function bounds(interval: Interval | null) {
  return interval ? `[${format(interval.low)}, ${format(interval.high)}]` : "—";
}

function Distribution({ sample }: { sample: CellSummary }) {
  // Keep the true x coordinate even for outcomes closer than one dot width.
  const rows: number[][] = [];
  const points = sample.values.map((value) => {
    let level = 0;
    while (rows[level]?.some((x) => Math.abs(value - x) * 148 < 7)) level++;
    (rows[level] ??= []).push(value);
    return { value, level };
  });
  const height = Math.max(26, rows.length * 8 + 8);
  return (
    <div className="distribution">
      <svg
        role="img"
        aria-label={`Endpoint values from 0 to 1 in repetition order, ${sample.values.map(format).join(", ")}`}
        width="160"
        height={height}
      >
        {[0, 0.5, 1].map((x) => (
          <line
            key={x}
            x1={6 + 148 * x}
            x2={6 + 148 * x}
            y1={1}
            y2={height - 1}
            stroke="var(--line)"
          />
        ))}
        <line
          x1="6"
          x2="154"
          y1={height - 3}
          y2={height - 3}
          stroke="var(--control-line)"
        />
        {points.map(({ value, level }, i) => (
          <circle
            key={i}
            cx={6 + value * 148}
            cy={height - 8 - level * 8}
            r="3.3"
            fill="var(--accent)"
          >
            <title>
              Repeat {i + 1} · {format(value)}
            </title>
          </circle>
        ))}
      </svg>
      <details>
        <summary>Values</summary>
        {sample.values.map(format).join(", ")}
      </details>
    </div>
  );
}

function SummaryTable({ data }: { data: ExperimentReport }) {
  return (
    <div className="structure-scroll experiment-table">
      <table aria-label="Endpoint statistics">
        <thead>
          <tr>
            <th>Cell</th>
            <th>Distribution · 0 to 1</th>
            <th>n</th>
            <th>Mean</th>
            <th>Median</th>
            <th>SD</th>
            <th>SE</th>
            <th>95% CI</th>
          </tr>
        </thead>
        <tbody>
          {data.cells.map((sample, i) => (
            <tr key={i} data-selected={i === data.options.reference}>
              <th scope="row">
                {i + 1}. {cellLabel(sample.cell)}
              </th>
              <td>
                <Distribution sample={sample} />
              </td>
              <td>{sample.n}</td>
              <td>{format(sample.mean)}</td>
              <td>{format(sample.median)}</td>
              <td>{format(sample.sd)}</td>
              <td>{format(sample.se)}</td>
              <td>{bounds(sample.interval)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Effects({ data }: { data: ExperimentReport }) {
  if (!data.comparisons.length)
    return <p>Include a second cell to compare effects.</p>;
  return (
    <>
      <h4>Mean differences</h4>
      <p>
        Each effect is the cell mean minus the reference mean. A difference of
        0.05 is five percentage points. Paired tests use matched repetitions
        within a family. Other comparisons use Welch’s independent test.
      </p>
      <div className="structure-scroll experiment-table">
        <table aria-label="Differences from reference">
          <thead>
            <tr>
              <th>Cell</th>
              <th>Test</th>
              <th>Effect</th>
              <th>SE</th>
              <th>95% CI</th>
              <th>t</th>
              <th>df</th>
              <th>Raw p</th>
              <th>Adjusted p</th>
            </tr>
          </thead>
          <tbody>
            {data.comparisons.map((c) => (
              <tr key={c.index}>
                <th scope="row">
                  {c.index + 1}. {cellLabel(data.cells[c.index].cell)}
                </th>
                <td>{c.method === "paired" ? "Paired" : "Welch"}</td>
                <td>{format(c.effect)}</td>
                <td>{format(c.se)}</td>
                <td>{bounds(c.interval)}</td>
                <td>{format(c.statistic)}</td>
                <td>{format(c.degrees_of_freedom)}</td>
                <td>{format(c.p_value)}</td>
                <td>{format(c.adjusted_p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Exploratory comparisons. Two-sided p-values use the t statistic and its
        degrees of freedom (df). Bonferroni adjustment covers all{" "}
        {data.pair_count} possible {data.pair_count === 1 ? "pair" : "pairs"} in
        this design. Intervals are pointwise. Checking other experiments adds
        further comparisons.
      </p>
    </>
  );
}

export default function ExperimentStatistics({
  record,
}: {
  record: ExperimentRecord;
}) {
  const [options, setOptions] = useState<ReportOptionsOutput>({
    reference: 0,
    resamples: 0,
  });
  const [report, setReport] = useState<ExperimentReport | null>(null);
  const [issue, setIssue] = useState("");
  const [retry, setRetry] = useState(0);
  const { design, runs } = record.plan;
  const cells = runs
    .filter((run) => run.repetition === 1)
    .map((run) => run.cell);
  useEffect(() => {
    const request = new AbortController();
    void experimentReport(record.id, options, request.signal)
      .then((result) => {
        if (!request.signal.aborted) setReport(result);
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted)
          setIssue(
            error instanceof Error
              ? error.message
              : "Could not load the report.",
          );
      });
    return () => request.abort();
  }, [record.id, options, retry]);

  function update(next: ReportOptionsOutput) {
    setReport(null);
    setIssue("");
    setOptions(next);
  }
  return (
    <section aria-label="Comparative report" className="experiment-statistics">
      <h4>
        {design.sweep.model === "sir"
          ? "Fraction ever infectious"
          : "Largest component share"}
      </h4>
      <p>
        One endpoint per repetition. Each dot is a generated graph and its run.
        SD describes variation across repetitions. SE estimates uncertainty in
        the mean. CI denotes a confidence interval.
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          Reference cell
          <select
            value={options.reference}
            onChange={(e) =>
              update({ ...options, reference: Number(e.target.value) })
            }
          >
            {cells.map((cell, i) => (
              <option key={i} value={i}>
                {i + 1}. {cellLabel(cell)}
              </option>
            ))}
          </select>
        </label>
        <label className="edit-field">
          95% interval
          <select
            value={options.resamples}
            onChange={(e) => {
              const value = e.target.value;
              update({
                ...options,
                resamples:
                  value === "5000" ? 5000 : value === "1000" ? 1000 : 0,
              });
            }}
          >
            <option value="0">Student’s t</option>
            <option value="1000">Percentile bootstrap · 1,000</option>
            <option value="5000">Percentile bootstrap · 5,000</option>
          </select>
        </label>
      </div>
      <p className="analytics-notice">
        Small samples and skewed outcomes can give unreliable intervals and
        tests. Student’s t intervals can extend beyond 0 and 1 even though
        individual shares stay within those limits. A dash indicates missing
        estimates. Tests and intervals require at least two repetitions and a
        nonzero SE.
      </p>
      {issue ? (
        <p role="alert">
          {issue}{" "}
          <button
            type="button"
            onClick={() => {
              setIssue("");
              setRetry(retry + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : report ? (
        <>
          {report.options.resamples > 0 && (
            <p>
              Bootstrap seed {report.seed} ·{" "}
              {report.options.resamples.toLocaleString()} draws with
              replacement. Matched pairs stay together. The test method is
              unchanged.
            </p>
          )}
          <ResearchExport id={record.id} options={report.options} />
          <SummaryTable data={report} />
          <Effects data={report} />
        </>
      ) : (
        <p aria-live="polite">Calculating statistics…</p>
      )}
    </section>
  );
}
