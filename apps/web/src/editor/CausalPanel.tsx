import { useId, useState } from "react";
import type {
  Variable,
  CausalPair,
  CausalReport,
} from "@graph-in-the-lab/contracts";
import { download, studyCausalGraph } from "./api";
import { useModelPreview, type ModelPanelProps } from "./useModelPreview";

const variables: Variable[] = ["A", "B", "C", "D", "E"];
type Direction = CausalPair["estimated"];
type Link = { left: string; right: string; direction: Direction };

function describe({ left, right, direction }: Link) {
  if (direction === "absent") return "None";
  if (direction === "forward") return left + " → " + right;
  if (direction === "backward") return right + " → " + left;
  return left + " — " + right + " (" + direction + ")";
}

function Diagram({
  names,
  links,
  title,
}: {
  names: Variable[];
  links: Link[];
  title: string;
}) {
  const marker = useId();
  const xy = (name: string) => {
    const angle =
      (names.indexOf(name as Variable) / names.length) * 2 * Math.PI -
      Math.PI / 2;
    return { x: 150 + 120 * Math.cos(angle), y: 102 + 79 * Math.sin(angle) };
  };
  const present = links.filter((link) => link.direction !== "absent");
  return (
    <svg
      className="causal-diagram"
      role="img"
      aria-label={
        title + ". " + (present.map(describe).join(", ") || "No links")
      }
      viewBox="0 0 300 204"
    >
      <defs>
        <marker
          id={marker}
          viewBox="0 0 10 10"
          refX={9}
          refY={5}
          markerWidth={6}
          markerHeight={6}
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10Z" fill="var(--accent)" />
        </marker>
      </defs>
      {present.map(({ left, right, direction }) => {
        const a = xy(direction === "backward" ? right : left),
          b = xy(direction === "backward" ? left : right);
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const dx = (20 * (b.x - a.x)) / length,
          dy = (20 * (b.y - a.y)) / length;
        const directed = direction === "forward" || direction === "backward";
        return (
          <line
            key={left + right}
            x1={a.x + dx}
            y1={a.y + dy}
            x2={b.x - dx}
            y2={b.y - dy}
            stroke="var(--accent)"
            strokeWidth={2}
            markerEnd={directed ? "url(#" + marker + ")" : undefined}
            strokeDasharray={directed ? undefined : "5 3"}
          />
        );
      })}
      {names.map((name) => (
        <g key={name}>
          <circle
            cx={xy(name).x}
            cy={xy(name).y}
            r={16}
            fill="var(--accent-soft)"
            stroke="var(--accent)"
          />
          <text
            x={xy(name).x}
            y={xy(name).y + 5}
            textAnchor="middle"
            fill="var(--ink)"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Findings({
  report,
  onUse,
}: {
  report: CausalReport;
  onUse: () => void;
}) {
  const { request: r, equivalent_dags: count } = report;
  const names = variables.slice(0, r.count);
  const condition = r.given.length
    ? " given " + r.given.join(", ")
    : " without conditioning";
  return (
    <>
      <p role="status">
        <strong>
          {r.left} and {r.right} are{" "}
          {report.separated ? "d-separated" : "d-connected"}
          {condition}.
        </strong>{" "}
        {report.separated
          ? "The specified graph implies conditional independence under the Markov assumption."
          : "An active path permits dependence."}
      </p>
      <h4>
        Intervention on {r.intervene} · set to {r.value}
      </h4>
      <p>
        The intervention replaces the equation for {r.intervene}. Both samples
        use the same noise. The model shift is the exact change in population
        mean under the specified equations.
      </p>
      <div className="structure-scroll">
        <table aria-label="Intervention means">
          <thead>
            <tr>
              <th>Variable</th>
              <th>Observed</th>
              <th>Intervened</th>
              <th>Sample shift</th>
              <th>Model shift</th>
            </tr>
          </thead>
          <tbody>
            {report.summaries.map((row) => (
              <tr key={row.variable}>
                <th scope="row">{row.variable}</th>
                <td>{row.observed.toFixed(3)}</td>
                <td>{row.intervened.toFixed(3)}</td>
                <td>{(row.intervened - row.observed).toFixed(3)}</td>
                <td>{row.model_shift.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="training-summary causal-comparison">
        <div>
          <strong>Specified DAG</strong>
          <Diagram
            names={names}
            title="Specified DAG"
            links={report.pairs.map((row) => ({
              ...row,
              direction: row.actual,
            }))}
          />
        </div>
        <div>
          <strong>
            PC estimate · {count} compatible {count === 1 ? "DAG" : "DAGs"}
          </strong>
          <Diagram
            names={names}
            title="Estimated equivalence class"
            links={report.pairs.map((row) => ({
              ...row,
              direction: row.estimated,
            }))}
          />
        </div>
      </div>
      <p>
        {count
          ? "Dashed lines are reversible. Arrows agree across compatible DAGs."
          : "No DAG agrees with the inferred colliders. Dashed lines show unresolved adjacencies."}{" "}
        Discovery uses observational rows only. Stability counts how often a
        link was retained in 40 bootstrap samples.
      </p>
      <div className="structure-scroll">
        <table aria-label="Causal graph comparison">
          <thead>
            <tr>
              <th>Pair</th>
              <th>Specified</th>
              <th>PC estimate</th>
              <th>Stability</th>
            </tr>
          </thead>
          <tbody>
            {report.pairs.map((row) => (
              <tr key={row.left + row.right}>
                <th scope="row">
                  {row.left}, {row.right}
                </th>
                <td>{describe({ ...row, direction: row.actual })}</td>
                <td>{describe({ ...row, direction: row.estimated })}</td>
                <td>{row.retained} / 40</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="inspector-hint">
        PC assumes independent samples, a faithful linear Gaussian DAG, no
        latent confounding and no selection bias. Sampling error and cancelling
        effects can change the result. Stability measures resampling
        consistency. Observed associations alone cannot establish causation.
      </p>
      <details className="run-details">
        <summary>
          Inspect {report.checks.length} conditional independence tests
        </summary>
        <p>
          The search removes a link at the first p-value above {r.alpha}. This
          threshold is exploratory and applies per test. A large p-value cannot
          prove independence.
        </p>
        <div className="structure-scroll">
          <table aria-label="Partial correlations">
            <thead>
              <tr>
                <th>Pair</th>
                <th>Given</th>
                <th>Partial r</th>
                <th>p-value</th>
                <th>Decision</th>
              </tr>
            </thead>
            <tbody>
              {report.checks.map((row, i) => (
                <tr key={i}>
                  <th scope="row">
                    {row.left}, {row.right}
                  </th>
                  <td>{row.given.join(", ") || "None"}</td>
                  <td>{row.correlation.toFixed(4)}</td>
                  <td>
                    {row.p_value < 0.0001 ? "< 0.0001" : row.p_value.toFixed(4)}
                  </td>
                  <td>
                    {row.p_value > r.alpha ? "Remove" : "Retain at this step"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              "synthetic-causal-model.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          Download model and samples
        </button>
        <button type="button" onClick={onUse}>
          Use specified DAG
        </button>
      </div>
    </>
  );
}

export default function CausalPanel({ onPreview, onUse }: ModelPanelProps) {
  const { report, issue, pending, clear, run } = useModelPreview(
    studyCausalGraph,
    onPreview,
  );
  const [count, setCount] = useState(3);
  const [left, setLeft] = useState<Variable>("A");
  const [right, setRight] = useState<Variable>("C");
  const [directions, setDirections] = useState<Record<string, Direction>>({
    AB: "forward",
    BC: "backward",
  });
  const names = variables.slice(0, count);
  const pairs = names.flatMap((u, i) =>
    names.slice(i + 1).map((v) => ({
      left: u,
      right: v,
      direction: directions[u + v] ?? "absent",
    })),
  );
  const options = names.map((name) => <option key={name}>{name}</option>);
  return (
    <>
      <p>
        Build a synthetic directed acyclic graph (DAG). Each variable adds its
        parents’ weighted values to independent standard normal noise. An arrow
        describes an assumption you set.
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const arrows = pairs
            .filter((p) => p.direction !== "absent")
            .map((p) => ({
              source: p.direction === "forward" ? p.left : p.right,
              target: p.direction === "forward" ? p.right : p.left,
              coefficient: Number(data.get(p.left + p.right)),
            }));
          void run({
            count,
            arrows,
            left,
            right,
            given: data.getAll("given") as Variable[],
            intervene: data.get("intervene") as Variable,
            value: Number(data.get("value")),
            seed: Number(data.get("seed")),
            samples: Number(data.get("samples")),
            alpha: Number(data.get("alpha")),
          });
        }}
      >
        <div className="training-summary causal-editor">
          <div>
            <label className="edit-field">
              Variables
              <select
                value={count}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setCount(next);
                  if (
                    !variables.slice(0, next).includes(left) ||
                    !variables.slice(0, next).includes(right)
                  ) {
                    setLeft("A");
                    setRight("C");
                  }
                  setDirections(
                    Object.fromEntries(
                      Object.entries(directions).filter(
                        ([pair]) => pair[1] <= variables[next - 1],
                      ),
                    ),
                  );
                }}
              >
                {[3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <Diagram names={names} title="Graph editor" links={pairs} />
          </div>
          <div className="structure-scroll task-cases">
            <table aria-label="Edit causal arrows">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Direction</th>
                  <th>Coefficient</th>
                </tr>
              </thead>
              <tbody>
                {pairs.map((p) => {
                  const id = p.left + p.right;
                  return (
                    <tr key={id}>
                      <th scope="row">
                        {p.left}, {p.right}
                      </th>
                      <td>
                        <select
                          aria-label={"Direction " + id}
                          value={p.direction}
                          onChange={(event) =>
                            setDirections({
                              ...directions,
                              [id]: event.target.value as Direction,
                            })
                          }
                        >
                          <option value="absent">None</option>
                          <option value="forward">
                            {p.left} → {p.right}
                          </option>
                          <option value="backward">
                            {p.right} → {p.left}
                          </option>
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={"Coefficient " + id}
                          disabled={p.direction === "absent"}
                          name={id}
                          type="number"
                          min={-2}
                          max={2}
                          step="any"
                          defaultValue={1}
                          required
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="analytics-controls training-controls">
          <label className="edit-field">
            From
            <select
              value={left}
              onChange={(event) => setLeft(event.target.value as Variable)}
            >
              {options}
            </select>
          </label>
          <label className="edit-field">
            To
            <select
              value={right}
              onChange={(event) => setRight(event.target.value as Variable)}
            >
              {options}
            </select>
          </label>
          <fieldset className="causal-given">
            <legend>Condition on</legend>
            {names
              .filter((name) => name !== left && name !== right)
              .map((name) => (
                <label key={name}>
                  <input type="checkbox" name="given" value={name} />
                  {name}
                </label>
              ))}
          </fieldset>
          <label className="edit-field">
            Intervene on
            <select name="intervene" key={count}>
              {options}
            </select>
          </label>
          <label className="edit-field">
            Set value
            <input
              type="number"
              min={-5}
              max={5}
              step="any"
              name="value"
              defaultValue={2}
              required
            />
          </label>
          <label className="edit-field">
            Samples
            <input
              type="number"
              min={100}
              max={2000}
              name="samples"
              defaultValue={1000}
              required
            />
          </label>
          <label className="edit-field">
            Seed
            <input
              type="number"
              min={0}
              max={2147483647}
              name="seed"
              defaultValue={7}
              required
            />
          </label>
          <label className="edit-field">
            PC threshold
            <input
              type="number"
              min={0.001}
              max={0.1}
              step="any"
              name="alpha"
              defaultValue={0.01}
              required
            />
          </label>
          <button type="submit" className="primary" disabled={pending}>
            Study causal graph
          </button>
        </div>
        <p className="inspector-hint">
          Conditioning tests paths in the original DAG. Intervention sets one
          variable to a constant in a separate simulation. The PC algorithm
          estimates possible graph structures from observations.
        </p>
      </form>
      {issue && <p role="alert">{issue}</p>}
      {report && <Findings report={report} onUse={onUse} />}
    </>
  );
}
