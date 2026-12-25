import { useMessages } from "../locale";
import { modelMessages } from "./modelMessages";
import { useState } from "react";
import type {
  BalanceQuery,
  BalanceReport,
  CapacityCase,
} from "@graph-in-the-lab/contracts";
import { compareBalance, download } from "./api";
import { useModelPreview, type ModelPanelProps } from "./useModelPreview";

function FlowCase({ title, data }: { title: string; data: CapacityCase }) {
  const { t, number } = useMessages(modelMessages);

  const flow = data.solution;
  return (
    <section aria-label={title}>
      <h4>
        {title} · {flow ? t("Feasible") : t("Infeasible")}
      </h4>
      <p>
        {t("Maximum output")} <strong>{data.maximum_output}</strong>{" "}
        {t("units per step")}
      </p>
      {flow ? (
        <>
          <p>
            {t("Pair and Split can each carry")}{" "}
            {flow.minimum_pair === flow.maximum_pair
              ? t("only ") + number(flow.minimum_pair)
              : number(flow.minimum_pair) +
                t(" to ") +
                number(flow.maximum_pair)}{" "}
            {t("units per step.")}
          </p>
          <p>
            {t("Residuals")}{" "}
            {Object.entries(flow.residuals)
              .map(([id, value]) => id + " = " + number(value))
              .join(" · ")}
          </p>
        </>
      ) : (
        <p>
          {t(
            "The demand exceeds capacity. No steady flow satisfies all constraints.",
          )}
        </p>
      )}
    </section>
  );
}

function Routes({ report }: { report: BalanceReport }) {
  const { t } = useMessages(modelMessages);

  const [source, setSource] = useState("A");
  const [target, setTarget] = useState("C");
  const paths = report.paths.filter(
    (path) => path[0] === source && path.at(-1) === target,
  );
  const ids = Object.keys(report.matrix);
  return (
    <details className="run-details">
      <summary>{t("Explore directed paths")}</summary>
      <p>
        {t(
          "Arrows run from a consumed token to a reaction, then to the tokens it produces. Paths ignore limits, including a zero capacity.",
        )}
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          {t("From token")}
          <select
            value={source}
            onChange={(event) => setSource(event.target.value)}
          >
            {ids.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
        <label className="edit-field">
          {t("To token")}
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          >
            {ids.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
      </div>
      {paths.length ? (
        <ul>
          {paths.map((path) => (
            <li key={path.join(".")}>{path.join(" → ")}</li>
          ))}
        </ul>
      ) : (
        <p>
          {source === target
            ? t("Choose two different tokens.")
            : t("No directed path between these tokens.")}
        </p>
      )}
    </details>
  );
}

function Comparison({
  report,
  onUse,
}: {
  report: BalanceReport;
  onUse: () => void;
}) {
  const { t, number } = useMessages(modelMessages);

  const { reference, comparison, columns, matrix } = report;
  return (
    <>
      <div className="balance-cases">
        <FlowCase title={t("Reference")} data={reference} />
        <FlowCase title={t("Changed limits")} data={comparison} />
      </div>
      <p>
        {t(
          "All rates are per abstract step. If several flows work, the table shows one using the least Direct flow. A dash means no solution.",
        )}
      </p>
      <div className="structure-scroll">
        <table aria-label={t("Flow comparison")}>
          <thead>
            <tr>
              <th>{t("Reaction")}</th>
              <th>{t("Reference limit")}</th>
              <th>{t("Changed limit")}</th>
              <th>{t("Reference flow")}</th>
              <th>{t("Changed flow")}</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((id) => (
              <tr key={id} data-selected={id === report.query.reaction}>
                <th scope="row">{id}</th>
                <td>{reference.limits[id]}</td>
                <td>{comparison.limits[id]}</td>
                <td>
                  {reference.solution
                    ? number(reference.solution.flux[id])
                    : "—"}
                </td>
                <td>
                  {comparison.solution
                    ? number(comparison.solution.flux[id])
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="run-details">
        <summary>{t("Stoichiometric matrix and mass balance")}</summary>
        <p>
          {t(
            "Negative entries consume tokens and positive entries produce them. A and C weigh one unit, B weighs two. Internal columns conserve mass. In and Out exchange mass with the surroundings.",
          )}
        </p>
        <div className="structure-scroll">
          <table aria-label={t("Stoichiometric matrix")}>
            <thead>
              <tr>
                <th>{t("Token")}</th>
                {columns.map((id) => (
                  <th key={id}>{id}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(matrix).map(([token, row]) => (
                <tr key={token}>
                  <th scope="row">{token}</th>
                  {row.map((v, i) => (
                    <td key={columns[i]}>{v}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">{t("Net mass")}</th>
                {columns.map((id) => (
                  <td key={id}>{report.mass_balance[id]}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          {t(
            "At steady state each row times the flow vector gives zero. The residuals above show the three checks.",
          )}
        </p>
      </details>
      <Routes report={report} />
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              "pathway.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          {t("Download pathway report")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use pathway graph")}
        </button>
      </div>
    </>
  );
}

export default function PathwayBalance({ onPreview, onUse }: ModelPanelProps) {
  const { t } = useMessages(modelMessages);

  const { report, issue, pending, clear, run } = useModelPreview(
    compareBalance,
    onPreview,
  );
  return (
    <>
      <p>
        {t(
          "Can a fictional pathway deliver enough C? Pair turns two A tokens into one B. Split turns B into two C. Direct turns one A into one C. Set a limit of zero to block a reaction while keeping its edges.",
        )}
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run({
            demand: Number(fields.get("demand")),
            reaction: fields.get("reaction") as BalanceQuery["reaction"],
            capacity: Number(fields.get("capacity")),
          });
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            {t("Demand for C")}
            <input
              name="demand"
              type="number"
              defaultValue={5}
              min={0}
              max={8}
              required
            />
          </label>
          <label className="edit-field">
            {t("Reaction to change")}
            <select name="reaction">
              <option>Pair</option>
              <option>Split</option>
              <option>Direct</option>
            </select>
          </label>
          <label className="edit-field">
            {t("New capacity")}
            <input
              name="capacity"
              type="number"
              defaultValue={1}
              min={0}
              max={2}
              required
            />
          </label>
          <button type="submit" className="primary" disabled={pending}>
            {t("Compare flows")}
          </button>
        </div>
      </form>
      <p className="inspector-hint">
        {t(
          "Connectivity alone cannot establish a feasible flow. These token balances predict no real chemistry or physiology.",
        )}
      </p>
      {issue && (
        <p className="graph-issue" role="alert">
          {t(issue)}
        </p>
      )}
      {report && <Comparison report={report} onUse={onUse} />}
    </>
  );
}
