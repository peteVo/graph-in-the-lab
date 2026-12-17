import { useState } from "react";
import type {
  BalanceQuery,
  BalanceReport,
  CapacityCase,
} from "@graph-in-the-lab/contracts";
import { compareBalance, download } from "./api";
import { useModelPreview, type ModelPanelProps } from "./useModelPreview";

function FlowCase({ title, data }: { title: string; data: CapacityCase }) {
  const flow = data.solution;
  return (
    <section aria-label={title}>
      <h4>
        {title} · {flow ? "Feasible" : "Infeasible"}
      </h4>
      <p>
        Maximum output <strong>{data.maximum_output}</strong> units per step
      </p>
      {flow ? (
        <>
          <p>
            Pair and Split can each carry{" "}
            {flow.minimum_pair === flow.maximum_pair
              ? "only " + flow.minimum_pair
              : flow.minimum_pair + " to " + flow.maximum_pair}{" "}
            units per step.
          </p>
          <p>
            Residuals{" "}
            {Object.entries(flow.residuals)
              .map(([id, value]) => id + " = " + value)
              .join(" · ")}
          </p>
        </>
      ) : (
        <p>
          The demand exceeds capacity. No steady flow satisfies all constraints.
        </p>
      )}
    </section>
  );
}

function Routes({ report }: { report: BalanceReport }) {
  const [source, setSource] = useState("A");
  const [target, setTarget] = useState("C");
  const paths = report.paths.filter(
    (path) => path[0] === source && path.at(-1) === target,
  );
  const ids = Object.keys(report.matrix);
  return (
    <details className="run-details">
      <summary>Explore directed paths</summary>
      <p>
        Arrows run from a consumed token to a reaction, then to the tokens it
        produces. Paths ignore limits, including a zero capacity.
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          From token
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
          To token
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
            ? "Choose two different tokens."
            : "No directed path between these tokens."}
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
  const { reference, comparison, columns, matrix } = report;
  return (
    <>
      <div className="balance-cases">
        <FlowCase title="Reference" data={reference} />
        <FlowCase title="Changed limits" data={comparison} />
      </div>
      <p>
        All rates are per abstract step. If several flows work, the table shows
        one using the least Direct flow. A dash means no solution.
      </p>
      <div className="structure-scroll">
        <table aria-label="Flow comparison">
          <thead>
            <tr>
              <th>Reaction</th>
              <th>Reference limit</th>
              <th>Changed limit</th>
              <th>Reference flow</th>
              <th>Changed flow</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((id) => (
              <tr key={id} data-selected={id === report.query.reaction}>
                <th scope="row">{id}</th>
                <td>{reference.limits[id]}</td>
                <td>{comparison.limits[id]}</td>
                <td>{reference.solution?.flux[id] ?? "—"}</td>
                <td>{comparison.solution?.flux[id] ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="run-details">
        <summary>Stoichiometric matrix and mass balance</summary>
        <p>
          Negative entries consume tokens and positive entries produce them. A
          and C weigh one unit, B weighs two. Internal columns conserve mass. In
          and Out exchange mass with the surroundings.
        </p>
        <div className="structure-scroll">
          <table aria-label="Stoichiometric matrix">
            <thead>
              <tr>
                <th>Token</th>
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
                <th scope="row">Net mass</th>
                {columns.map((id) => (
                  <td key={id}>{report.mass_balance[id]}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          At steady state each row times the flow vector gives zero. The
          residuals above show the three checks.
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
          Download pathway report
        </button>
        <button type="button" onClick={onUse}>
          Use pathway graph
        </button>
      </div>
    </>
  );
}

export default function PathwayBalance({ onPreview, onUse }: ModelPanelProps) {
  const { report, issue, pending, clear, run } = useModelPreview(
    compareBalance,
    onPreview,
  );
  return (
    <>
      <p>
        Can a fictional pathway deliver enough C? Pair turns two A tokens into
        one B. Split turns B into two C. Direct turns one A into one C. Set a
        limit of zero to block a reaction while keeping its edges.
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
            Demand for C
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
            Reaction to change
            <select name="reaction">
              <option>Pair</option>
              <option>Split</option>
              <option>Direct</option>
            </select>
          </label>
          <label className="edit-field">
            New capacity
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
            Compare flows
          </button>
        </div>
      </form>
      <p className="inspector-hint">
        Connectivity alone cannot establish a feasible flow. These token
        balances predict no real chemistry or physiology.
      </p>
      {issue && (
        <p className="graph-issue" role="alert">
          {issue}
        </p>
      )}
      {report && <Comparison report={report} onUse={onUse} />}
    </>
  );
}
