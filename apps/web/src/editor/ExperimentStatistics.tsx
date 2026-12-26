import { RepeatCharts } from "./RepeatCharts";
import type {
  Cell,
  CellSummary,
  ExperimentRecord,
  ExperimentReport,
  Interval,
  ReportOptionsOutput,
} from "@graph-in-the-lab/contracts";
import { Fragment, useEffect, useState } from "react";
import { experimentReport } from "./api";
import ResearchExport from "./ResearchExport";
import { families, strategies } from "./experimentDesign";
import { useMessages, type DisplayNumber } from "../locale";
import simulationMessages from "./simulationMessages";
import ResultInsights, { MatchedDifferences } from "./ResultInsights";

export function cellLabel(
  cell: Cell,
  t: (key: string) => string = (key) => key,
  number: DisplayNumber = (value) => String(value),
) {
  const intervention =
    cell.probability === null
      ? `${number(cell.count)} ${t("Removed")}`
      : `${number(cell.count)} ${t("Vaccinated")} · p = ${number(cell.probability)}`;
  return `${t(families[cell.family])} · ${t(strategies[cell.strategy])} · ${intervention}`;
}

function format(n: number | null, number: DisplayNumber) {
  if (n === null) return "—";
  if (n !== 0 && Math.abs(n) < 0.0001) return number(n, 2, "exponential");
  return number(Number(n.toFixed(4)));
}

function bounds(interval: Interval | null, number: DisplayNumber) {
  return interval
    ? `[${format(interval.low, number)}, ${format(interval.high, number)}]`
    : "—";
}

function Distribution({ sample }: { sample: CellSummary }) {
  const { t, number } = useMessages(simulationMessages);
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
        aria-label={t(
          "Endpoint values from 0 to 1 in repetition order, {values}",
          { values: sample.values.map((n) => format(n, number)).join(", ") },
        )}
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
              {t("Repeat {index} · {value}", {
                index: number(i + 1),
                value: format(value, number),
              })}
            </title>
          </circle>
        ))}
      </svg>
      <details>
        <summary>{t("Values")}</summary>
        {sample.values.map((n) => format(n, number)).join(", ")}
      </details>
    </div>
  );
}

function SummaryTable({ data }: { data: ExperimentReport }) {
  const { t, number } = useMessages(simulationMessages);
  return (
    <div className="structure-scroll experiment-table">
      <table aria-label={t("Endpoint statistics")}>
        <thead>
          <tr>
            <th>{t("Cell")}</th>
            <th>{t("Distribution · 0 to 1")}</th>
            <th>n</th>
            <th>{t("Mean")}</th>
            <th>{t("Median")}</th>
            <th>{t("SD")}</th>
            <th>{t("SE")}</th>
            <th>{t("95% CI")}</th>
          </tr>
        </thead>
        <tbody>
          {data.cells.map((sample, i) => (
            <tr key={i} data-selected={i === data.options.reference}>
              <th scope="row">
                {number(i + 1)}. {cellLabel(sample.cell, t, number)}
              </th>
              <td>
                <Distribution sample={sample} />
              </td>
              <td>{number(sample.n)}</td>
              <td>{format(sample.mean, number)}</td>
              <td>{format(sample.median, number)}</td>
              <td>{format(sample.sd, number)}</td>
              <td>{format(sample.se, number)}</td>
              <td>{bounds(sample.interval, number)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Effects({
  data,
  record,
}: {
  data: ExperimentReport;
  record: ExperimentRecord;
}) {
  const { t, number } = useMessages(simulationMessages);
  if (!data.comparisons.length)
    return <p>{t("Include a second cell to compare effects.")}</p>;
  return (
    <>
      <h4>{t("Mean differences")}</h4>
      <p>
        {t(
          "Each effect is the cell mean minus the reference mean. A difference of 0.05 is five percentage points. Paired tests use matched repetitions within a family. Other comparisons use Welch’s independent test.",
        )}
      </p>
      <div className="structure-scroll experiment-table">
        <table aria-label={t("Differences from reference")}>
          <thead>
            <tr>
              <th>{t("Cell")}</th>
              <th>{t("Test")}</th>
              <th>{t("Effect")}</th>
              <th>{t("SE")}</th>
              <th>{t("95% CI")}</th>
              <th>{t("t")}</th>
              <th>{t("df")}</th>
              <th>{t("Raw p")}</th>
              <th>{t("Adjusted p")}</th>
            </tr>
          </thead>
          <tbody>
            {data.comparisons.map((c) => (
              <Fragment key={c.index}>
                <tr>
                  <th scope="row">
                    {number(c.index + 1)}.{" "}
                    {cellLabel(data.cells[c.index].cell, t, number)}
                  </th>
                  <td>{t(c.method === "paired" ? "Paired" : "Welch")}</td>
                  <td>{format(c.effect, number)}</td>
                  <td>{format(c.se, number)}</td>
                  <td>{bounds(c.interval, number)}</td>
                  <td>{format(c.statistic, number)}</td>
                  <td>{format(c.degrees_of_freedom, number)}</td>
                  <td>{format(c.p_value, number)}</td>
                  <td>{format(c.adjusted_p, number)}</td>
                </tr>
                {c.method === "paired" && (
                  <tr>
                    <td colSpan={9}>
                      <MatchedDifferences
                        record={record}
                        report={data}
                        comparisonIndex={c.index}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          "Exploratory comparisons. Two-sided p-values use the t statistic and its degrees of freedom (df). Bonferroni adjustment covers all {count} possible {unit} in this design. Intervals are pointwise. Checking other experiments adds further comparisons.",
          {
            count: number(data.pair_count),
            unit: t(data.pair_count === 1 ? "pair" : "pairs"),
          },
        )}
      </p>
    </>
  );
}

export default function ExperimentStatistics({
  record,
}: {
  record: ExperimentRecord;
}) {
  const { t, number } = useMessages(simulationMessages);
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
    <section
      aria-label={t("Comparative report")}
      className="experiment-statistics"
    >
      <h4>
        {design.sweep.model === "sir"
          ? t("Fraction ever infectious")
          : t("Largest component share")}
      </h4>
      <p>
        {t(
          "One endpoint per repetition. Each dot is a generated graph and its run. SD describes variation across repetitions. SE estimates uncertainty in the mean. CI denotes a confidence interval.",
        )}
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          {t("Reference cell")}
          <select
            value={options.reference}
            onChange={(e) =>
              update({ ...options, reference: Number(e.target.value) })
            }
          >
            {cells.map((cell, i) => (
              <option key={i} value={i}>
                {number(i + 1)}. {cellLabel(cell, t, number)}
              </option>
            ))}
          </select>
        </label>
        <label className="edit-field">
          {t("95% interval")}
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
            <option value="0">{t("Student’s t")}</option>
            <option value="1000">{t("Percentile bootstrap · 1,000")}</option>
            <option value="5000">{t("Percentile bootstrap · 5,000")}</option>
          </select>
        </label>
      </div>
      <p className="analytics-notice">
        {t(
          "Small samples and skewed outcomes can give unreliable intervals and tests. Student’s t intervals can extend beyond 0 and 1 even though individual shares stay within those limits. A dash indicates missing estimates. Tests and intervals require at least two repetitions and a nonzero SE.",
        )}
      </p>
      <ResultInsights record={record} report={report} />
      {issue ? (
        <p role="alert">
          {t(issue)}{" "}
          <button
            type="button"
            onClick={() => {
              setIssue("");
              setRetry(retry + 1);
            }}
          >
            {t("Retry")}
          </button>
        </p>
      ) : report ? (
        <>
          <RepeatCharts record={record} report={report} />
          {report.options.resamples > 0 && (
            <p>
              {t(
                "Bootstrap seed {seed} · {count} draws with replacement. Matched pairs stay together. The test method is unchanged.",
                {
                  seed: number(report.seed),
                  count: number(report.options.resamples),
                },
              )}
            </p>
          )}
          <ResearchExport id={record.id} options={report.options} />
          <SummaryTable data={report} />
          <Effects data={report} record={record} />
        </>
      ) : (
        <p aria-live="polite">{t("Calculating statistics…")}</p>
      )}
    </section>
  );
}
