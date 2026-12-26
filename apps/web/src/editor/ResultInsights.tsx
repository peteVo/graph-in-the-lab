import { PairedChart } from "./RepeatCharts";
import type {
  ExperimentRecord,
  ExperimentReport,
} from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";
import resultMessages from "./resultMessages";
import { families, strategies } from "./experimentDesign";
import { matchedDifferences, summarizeCellRuns } from "./resultInsights";

export function ResultInsights({
  record,
  report,
}: {
  record: ExperimentRecord;
  report: ExperimentReport | null;
}) {
  const { t, number } = useMessages(resultMessages);
  const base = useMessages(simulationMessages);
  const sir = record.plan.design.sweep.model === "sir";
  const cells =
    report?.cells.map((sample) => sample.cell) ??
    record.plan.runs.reduce<(typeof record.plan.runs)[number]["cell"][]>(
      (found, run) => {
        if (
          !found.some(
            (cell) => JSON.stringify(cell) === JSON.stringify(run.cell),
          )
        )
          found.push(run.cell);
        return found;
      },
      [],
    );
  return (
    <section
      aria-label={t("Interpretation by cell")}
      className="result-insights"
    >
      <h4>{t("Interpretation by cell")}</h4>
      {cells.map((cell, index) => {
        const summary = summarizeCellRuns(record, cell);
        const n = report?.cells[index]?.n ?? summary.completed;
        return (
          <article className="analytics-notice" key={index}>
            <p>
              {t(
                "For {cell}, the endpoint is {outcome}. Its denominator is the original {nodes} nodes. There are {n} completed repetitions from {planned} planned runs.",
                {
                  cell: `${base.t(families[cell.family])} · ${base.t(strategies[cell.strategy])} · ${base.number(cell.count)} ${base.t(cell.probability === null ? "Removed" : "Vaccinated")}${cell.probability === null ? "" : ` · p = ${base.number(cell.probability)}`}`,
                  nodes: number(record.plan.design.nodes),
                  outcome: t(
                    sir
                      ? "nodes ever infectious, including the initial case, divided by the original node count"
                      : "largest connected component after removals, divided by the original node count",
                  ),
                  n: number(n),
                  planned: number(summary.planned),
                },
              )}
            </p>
            {!report && summary.completed < summary.planned && (
              <p>
                {t(
                  "A statistical estimate is not available until every planned run has a completed endpoint.",
                )}
              </p>
            )}
            <p>
              <strong>{t("Run accounting")}</strong> ·{" "}
              {t(
                "{complete} of {planned} runs have endpoints. Completed {completed}, queued {queued}, running {running}, paused {paused}, cancelled {cancelled}, failed {failed}, missing endpoints {missing}.",
                {
                  complete: number(summary.completed),
                  planned: number(summary.planned),
                  completed: number(summary.statuses.completed),
                  queued: number(summary.statuses.queued),
                  running: number(summary.statuses.running),
                  paused: number(summary.statuses.paused),
                  cancelled: number(summary.statuses.cancelled),
                  failed: number(summary.statuses.failed),
                  missing: number(summary.endpointMissing),
                },
              )}
            </p>
            {summary.duplicateRuns > 0 && (
              <p role="note">
                {t(
                  "Detected {count} identical repeat runs. They remain in the recorded report but do not provide independent evidence.",
                  { count: number(summary.duplicateRuns) },
                )}
              </p>
            )}
            {summary.completed < summary.planned && (
              <p>
                {t(
                  "Some runs have no completed endpoint. Estimates use only completed endpoints. Comparisons may be unavailable when matched pairs are missing.",
                )}
              </p>
            )}
          </article>
        );
      })}
      <p>
        {t(
          "The endpoint is a fraction from 0 to 1. This is a synthetic network simulation. It does not estimate real-world or clinical outcomes.",
        )}
      </p>
    </section>
  );
}

export function MatchedDifferences({
  record,
  report,
  comparisonIndex,
}: {
  record: ExperimentRecord;
  report: ExperimentReport;
  comparisonIndex: number;
}) {
  const { t, number } = useMessages(resultMessages);
  const { number: display } = useMessages(simulationMessages);
  const differences = matchedDifferences(record, report, comparisonIndex);
  const comparison = report.comparisons.find(
    (item) => item.index === comparisonIndex,
  );
  if (comparison?.method !== "paired") return null;
  if (!differences.length)
    return (
      <p>
        {t(
          "No matched endpoint pairs are available for this reported contrast.",
        )}
      </p>
    );
  return (
    <details className="matched-differences">
      <summary>
        {t("Matched repetition differences")} · {t("Pairs shown")}:{" "}
        {number(differences.length)}
      </summary>
      <p>
        {t(
          "These are the same graph and process seeds in the same family. Each value is other cell minus reference, in endpoint fraction (0.05 = 5 percentage points).",
        )}
      </p>
      <PairedChart differences={differences} />
      <div className="structure-scroll experiment-table">
        <table aria-label={t("Matched repetition differences")}>
          <thead>
            <tr>
              <th>{t("Repeat")}</th>
              <th>{t("Difference")}</th>
            </tr>
          </thead>
          <tbody>
            {differences.map((item) => (
              <tr key={item.repetition}>
                <th scope="row">{number(item.repetition)}</th>
                <td>
                  {item.value !== 0 && Math.abs(item.value) < 0.0001
                    ? display(item.value, 2, "exponential")
                    : display(Number(item.value.toFixed(4)))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default ResultInsights;
