import type {
  Cell,
  ExperimentRecord,
  ExperimentReport,
} from "@graph-in-the-lab/contracts";
import { useState } from "react";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";
import { families, strategies } from "./experimentDesign";
import { sameCell } from "./resultInsights";
import repeatMessages from "./repeatMessages";
import {
  assessThreshold,
  chartBounds,
  pairedMean,
  runningSummaries,
} from "./repeatCharts";

function format(
  value: number | null,
  number: (value: number, digits?: number) => string,
) {
  return value === null ? "—" : number(value, 4);
}

function labelForCell(
  cell: Cell,
  translated: (value: string) => string,
  number: (value: number) => string,
) {
  return `${translated(families[cell.family])} · ${translated(strategies[cell.strategy])} · ${number(cell.count)} ${translated(cell.probability === null ? "Removed" : "Vaccinated")}${cell.probability === null ? "" : ` · p = ${number(cell.probability)}`}`;
}

function valuesForCell(record: ExperimentRecord, cell: Cell) {
  return record.plan.runs
    .map((run, index) => ({ run, result: record.results[index] }))
    .filter(
      ({ run, result }) =>
        sameCell(run.cell, cell) &&
        result?.status === "completed" &&
        result.endpoint !== null,
    )
    .sort((a, b) => a.run.repetition - b.run.repetition)
    .map(({ run, result }) => ({
      repetition: run.repetition,
      value: result!.endpoint!,
    }));
}

function ConvergenceChart({
  label,
  repetitions,
}: {
  label: string;
  repetitions: { repetition: number; value: number }[];
}) {
  const { t, number } = useMessages(repeatMessages);
  const summaries = runningSummaries(repetitions.map(({ value }) => value));
  const width = 300;
  const height = 124;
  const left = 30;
  const right = 8;
  const top = 8;
  const bottom = 22;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index: number) =>
    left +
    (summaries.length < 2
      ? plotWidth / 2
      : (index / (summaries.length - 1)) * plotWidth);
  const y = (value: number) => top + ((2 - value) / 3) * plotHeight;
  const path = summaries
    .map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.mean)}`)
    .join(" ");
  return (
    <svg
      role="img"
      aria-label={`${label}. ${t("Running mean and sample SD by planned repetition")}`}
      viewBox={`0 0 ${width} ${height}`}
      className="repeat-chart"
      style={{ maxWidth: "100%" }}
    >
      {[0, 0.5, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="var(--line)"
          />
          <text x={left - 5} y={y(tick) + 3} textAnchor="end">
            {number(tick)}
          </text>
        </g>
      ))}
      <line
        x1={left}
        x2={width - right}
        y1={height - bottom}
        y2={height - bottom}
        stroke="var(--control-line)"
      />
      {summaries.map((point, index) =>
        point.sd === null ? null : (
          <g key={point.repetition} aria-hidden="true">
            <line
              x1={x(index)}
              x2={x(index)}
              y1={y(point.mean - point.sd)}
              y2={y(point.mean + point.sd)}
              stroke="var(--accent)"
              strokeWidth="1.5"
            />
            <line
              x1={x(index) - 3}
              x2={x(index) + 3}
              y1={y(point.mean - point.sd)}
              y2={y(point.mean - point.sd)}
              stroke="var(--accent)"
            />
            <line
              x1={x(index) - 3}
              x2={x(index) + 3}
              y1={y(point.mean + point.sd)}
              y2={y(point.mean + point.sd)}
              stroke="var(--accent)"
            />
          </g>
        ),
      )}
      <path
        d={path}
        fill="none"
        stroke="var(--accent-strong, var(--accent))"
        strokeWidth="2"
      />
      {summaries.map((point, index) => (
        <circle
          key={point.repetition}
          cx={x(index)}
          cy={y(point.mean)}
          r="3"
          fill="var(--accent-strong, var(--accent))"
        >
          <title>
            {t("Planned repetition")} {number(point.repetition)} ·{" "}
            {t("Running mean")} {format(point.mean, number)}
            {point.sd === null
              ? ""
              : ` · ${t("Sample SD")} ${format(point.sd, number)}`}
          </title>
        </circle>
      ))}
      <text x={left} y={height - 5}>
        {number(repetitions[0]?.repetition ?? 1)}
      </text>
      <text x={width - right} y={height - 5} textAnchor="end">
        {number(repetitions.at(-1)?.repetition ?? 1)}
      </text>
    </svg>
  );
}

export function PairedChart({
  differences,
}: {
  differences: { repetition: number; value: number }[];
}) {
  const { t, number } = useMessages(repeatMessages);
  if (!differences.length)
    return (
      <p>{t("No paired repetitions are available for this comparison")}</p>
    );
  const mean = pairedMean(differences) ?? 0;
  const domain = chartBounds([
    0,
    ...differences.map(({ value }) => value),
    mean,
  ]);
  const width = 300;
  const height = 140;
  const left = 40;
  const right = 8;
  const top = 8;
  const bottom = 24;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const y = (value: number) =>
    top + ((domain.high - value) / (domain.high - domain.low)) * plotHeight;
  const x = (index: number) =>
    left +
    (differences.length < 2
      ? plotWidth / 2
      : (index / (differences.length - 1)) * plotWidth);
  return (
    <div className="paired-chart">
      <p>
        {t(
          "Each point is other cell minus reference for one matched repetition. The horizontal line is the mean change in endpoint fraction units.",
        )}
      </p>
      <svg
        role="img"
        aria-label={t("Difference by repetition with mean change")}
        viewBox={`0 0 ${width} ${height}`}
        className="repeat-chart"
        style={{ maxWidth: "100%" }}
      >
        <line
          x1={left}
          x2={width - right}
          y1={y(0)}
          y2={y(0)}
          stroke="var(--line)"
        />
        <line
          x1={left}
          x2={width - right}
          y1={y(mean)}
          y2={y(mean)}
          stroke="var(--accent-strong, var(--accent))"
          strokeDasharray="4 3"
        />
        {differences.map((item, index) => (
          <circle
            key={item.repetition}
            cx={x(index)}
            cy={y(item.value)}
            r="4"
            fill="var(--accent)"
          >
            <title>
              {t("Planned repetition")} {number(item.repetition)} ·{" "}
              {t("Difference")} {format(item.value, number)}
            </title>
          </circle>
        ))}
        <text x={left - 5} y={y(domain.high) + 4} textAnchor="end">
          {number(domain.high, 2)}
        </text>
        <text x={left} y={height - 5}>
          {number(differences[0].repetition)}
        </text>
        <text x={width - right} y={height - 5} textAnchor="end">
          {number(differences[differences.length - 1].repetition)}
        </text>
        <text x={left - 5} y={y(domain.low) + 3} textAnchor="end">
          {number(domain.low, 2)}
        </text>
      </svg>
      <p>
        {t("Mean")} · {format(mean, number)}
      </p>
    </div>
  );
}

function ThresholdTable({ report }: { report: ExperimentReport }) {
  const { t, number } = useMessages(repeatMessages);
  const base = useMessages(simulationMessages);
  const [threshold, setThreshold] = useState(0.05);
  const statusText = {
    unavailable: "The interval is unavailable",
    "above-positive": "The interval is above the positive threshold",
    "above-negative": "The interval is below the negative threshold",
    "inside-threshold": "The interval stays within the practical range",
    "crosses-threshold": "The interval crosses a practical boundary",
  } as const;
  return (
    <section className="repeat-threshold">
      <h4>{t("Practical threshold")}</h4>
      <p>
        {t(
          "Choose the smallest effect that would matter in endpoint fraction units. The symmetric range is from negative to positive threshold.",
        )}
      </p>
      <label>
        {t("Practical threshold")}{" "}
        <input
          type="number"
          min="0"
          max="1"
          step="0.01"
          value={threshold}
          onChange={(event) =>
            setThreshold(
              Math.min(1, Math.max(0, Number(event.currentTarget.value) || 0)),
            )
          }
        />
      </label>
      <div className="structure-scroll experiment-table">
        <table
          aria-label={t(
            "Compare the threshold with the existing confidence interval",
          )}
        >
          <thead>
            <tr>
              <th>{base.t("Cell")}</th>
              <th>{base.t("Effect")}</th>
              <th>{base.t("95% CI")}</th>
              <th>{t("Practical threshold")}</th>
            </tr>
          </thead>
          <tbody>
            {report.comparisons.map((comparison) => {
              const interval = comparison.interval;
              const assessment = assessThreshold(interval, threshold);
              const label = labelForCell(
                report.cells[comparison.index].cell,
                base.t,
                base.number,
              );
              return (
                <tr key={comparison.index}>
                  <th scope="row">
                    {number(comparison.index + 1)}. {label}
                  </th>
                  <td>{format(comparison.effect, number)}</td>
                  <td>
                    {interval
                      ? `[${format(interval.low, number)}, ${format(interval.high, number)}]`
                      : "—"}
                  </td>
                  <td>{t(statusText[assessment])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function RepeatCharts({
  record,
  report,
}: {
  record: ExperimentRecord;
  report: ExperimentReport;
}) {
  const { t, number } = useMessages(repeatMessages);
  const base = useMessages(simulationMessages);
  return (
    <section
      className="repeat-charts"
      aria-label={t("Repeated experiment views")}
    >
      <h3>{t("Repeated experiment views")}</h3>
      <section>
        <h4>{t("Convergence by cell")}</h4>
        <p>
          {t(
            "The line shows the cumulative mean. Whiskers show one sample standard deviation from two observations onward. These descriptive interim values do not support stopping early or choosing a favorable repetition.",
          )}
        </p>
        {report.cells.map((sample, index) => {
          const repetitions = valuesForCell(record, sample.cell);
          const label = `${number(index + 1)}. ${labelForCell(sample.cell, base.t, base.number)}`;
          const summaries = runningSummaries(
            repetitions.map(({ value }) => value),
          );
          return (
            <details
              className="repeat-cell"
              key={`${index}-${JSON.stringify(sample.cell)}`}
            >
              <summary>
                {label} · n = {number(repetitions.length)}
              </summary>
              {repetitions.length ? (
                <ConvergenceChart label={label} repetitions={repetitions} />
              ) : (
                <p>{t("No completed observations are available")}</p>
              )}
              {repetitions.length > 0 && (
                <details>
                  <summary>
                    {t("All repetition values and running summaries")}
                  </summary>
                  <div className="structure-scroll experiment-table">
                    <table
                      aria-label={`${label}. ${t("All repetition values and running summaries")}`}
                    >
                      <thead>
                        <tr>
                          <th>{t("Planned repetition")}</th>
                          <th>{t("Endpoint fraction")}</th>
                          <th>{t("Running mean")}</th>
                          <th>{t("Sample SD")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {repetitions.map((item, row) => (
                          <tr key={item.repetition}>
                            <th scope="row">{number(item.repetition)}</th>
                            <td>{format(item.value, number)}</td>
                            <td>
                              {format(summaries[row]?.mean ?? null, number)}
                            </td>
                            <td>
                              {format(summaries[row]?.sd ?? null, number)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </details>
          );
        })}
      </section>
      <ThresholdTable report={report} />
    </section>
  );
}

export default RepeatCharts;
