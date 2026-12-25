import { useMessages } from "../locale";
import { modelMessages } from "./modelMessages";
import { useState } from "react";
import type { NavigationReport, Policy } from "@graph-in-the-lab/contracts";
import { download, learnNavigation } from "./api";
import { type ModelPanelProps, useModelPreview } from "./useModelPreview";

const policies: Record<Policy, string> = {
  learned: "Q-learning",
  shortest: "Fewest hops",
  random: "Random",
};
type Results = { report: NavigationReport };

function Rewards({ report }: Results) {
  const { t, number } = useMessages(modelMessages);

  const means = report.block_means;
  const lo = Math.min(-2, Math.floor(Math.min(...means))),
    hi = Math.max(2, Math.ceil(Math.max(...means)));
  const y = (v: number) => 138 - (120 * (v - lo)) / (hi - lo);
  const x = (i: number) =>
    means.length === 1 ? 198 : 32 + (330 * i) / (means.length - 1);
  return (
    <div className="loss-curve">
      <strong>{t("Training return · points per episode")}</strong>
      <svg
        role="img"
        aria-label={t("Mean training return in blocks of up to 50 episodes")}
        viewBox="0 0 380 170"
      >
        {[lo, 0, hi].map((v) => (
          <g key={v}>
            <text x={25} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
            <line
              x1={32}
              x2={362}
              y1={y(v)}
              y2={y(v)}
              stroke={v === 0 ? "var(--control-line)" : "var(--line)"}
            />
          </g>
        ))}
        <polyline
          points={means.map((v, i) => x(i) + "," + y(v)).join(" ")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
        />
        {means.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r={2.5} fill="var(--accent)">
            <title>
              {t("Block")} {i + 1} · {number(v, 2)}
            </title>
          </circle>
        ))}
        {means.length > 1 && (
          <text x={32} y={158} textAnchor="middle">
            50
          </text>
        )}
        <text x={x(means.length - 1)} y={158} textAnchor="middle">
          {report.request.episodes}
        </text>
      </svg>
      <p>
        {t("Each point averages up to 50 episodes, including exploration.")}
      </p>
    </div>
  );
}

function Replay({ report }: Results) {
  const { t, number } = useMessages(modelMessages);

  const [policy, setPolicy] = useState(0);
  const [trial, setTrial] = useState(0);
  const [step, setStep] = useState(0);
  const journey = report.evaluations[policy].trials[trial];
  const { moves } = journey;
  const move = moves[step - 1];
  const here = move?.destination ?? "Start";
  const { positions, nodes, edges } = report.graph;
  const x = (id: string) => 34 + 74 * positions[id].x;
  const y = (id: string) => 77 - 47 * positions[id].y;
  const points = moves.slice(0, step).reduce((total, m) => total + m.reward, 0);
  return (
    <div className="training-summary">
      <div className="loss-curve">
        <strong>
          {t("Evaluation replay ·")}{" "}
          {t(policies[report.evaluations[policy].policy])}
        </strong>
        <svg
          viewBox="0 0 364 166"
          role="img"
          aria-label={t("Bridge and detour. Current node ") + here}
        >
          {edges.map(({ id, source, target }) => {
            const active =
              move &&
              [source, target].includes(move.origin) &&
              [source, target].includes(move.action);
            const bridge =
              [source, target].includes("Bridge") &&
              [source, target].includes("Goal");
            return (
              <line
                key={id}
                x1={x(source)}
                y1={y(source)}
                x2={x(target)}
                y2={y(target)}
                stroke={
                  active
                    ? "var(--accent)"
                    : bridge
                      ? "var(--danger)"
                      : "var(--control-line)"
                }
                strokeWidth={active ? 4 : 2}
                strokeDasharray={bridge ? "5 4" : undefined}
              />
            );
          })}
          {nodes.map(({ id }) => (
            <g key={id}>
              <circle
                cx={x(id)}
                cy={y(id)}
                r={id === here ? 11 : 7}
                fill={id === here ? "var(--accent)" : "var(--paper)"}
                stroke="var(--accent)"
                strokeWidth={2}
              />
              <text
                x={x(id)}
                y={y(id) + (positions[id].y < 0 ? 26 : -17)}
                textAnchor="middle"
              >
                {id}
              </text>
            </g>
          ))}
          <text x={265} y={30} fill="var(--danger)" textAnchor="middle">
            {number(+(100 * report.request.failure).toFixed(2))}
            {t("% failure")}
          </text>
        </svg>
        <p aria-live="polite">
          {t("Step {step} of {total} · {location} · {points} points.", {
            step,
            total: moves.length,
            location: here,
            points,
          })}{" "}
          {move &&
            (move.action !== here
              ? t("Crossing failed. Returned to Start.")
              : t("Moved to ") + here + ".")}{" "}
          {step === moves.length &&
            (journey.success ? t("Goal reached.") : t("Time ran out."))}
        </p>
      </div>
      <div>
        <div className="analytics-controls">
          <label className="edit-field">
            {t("Policy")}
            <select
              value={policy}
              onChange={(event) => {
                setPolicy(Number(event.target.value));
                setStep(0);
              }}
            >
              {report.evaluations.map((e, i) => (
                <option key={e.policy} value={i}>
                  {t(policies[e.policy])}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            {t("Trial")}
            <select
              value={trial}
              onChange={(event) => {
                setTrial(Number(event.target.value));
                setStep(0);
              }}
            >
              {report.evaluations[policy].trials.map((_, i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!step}
            onClick={() => setStep(step - 1)}
          >
            {t("Back")}
          </button>
          <button
            type="button"
            disabled={step === moves.length}
            onClick={() => setStep(step + 1)}
          >
            {t("Next move")}
          </button>
        </div>
        <div className="structure-scroll">
          <table aria-label={t("Trial moves")}>
            <thead>
              <tr>
                <th>{t("Move")}</th>
                <th>{t("Choice")}</th>
                <th>{t("Arrival")}</th>
                <th>{t("Reward")}</th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m, i) => (
                <tr key={i} aria-current={i + 1 === step ? "step" : undefined}>
                  <th scope="row">{i + 1}</th>
                  <td>
                    {m.origin} → {m.action}
                  </td>
                  <td>{m.destination}</td>
                  <td>{m.reward}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ResultsPanel({
  report,
  onUse,
}: Results & Pick<ModelPanelProps, "onUse">) {
  const { t, number } = useMessages(modelMessages);

  return (
    <>
      <p role="status">
        {t(
          "Trained for {episodes} episodes · Evaluated each policy on 100 paired trials",
          { episodes: report.request.episodes },
        )}
      </p>
      <div className="training-summary">
        <Rewards report={report} />
        <div>
          <strong>{t("Evaluation with exploration off for Q-learning")}</strong>
          <div className="structure-scroll">
            <table aria-label={t("Policy comparison")}>
              <thead>
                <tr>
                  <th>{t("Policy")}</th>
                  <th>{t("Mean points")}</th>
                  <th>{t("Mean moves")}</th>
                  <th>{t("Reached goal")}</th>
                </tr>
              </thead>
              <tbody>
                {report.evaluations.map((e) => (
                  <tr key={e.policy}>
                    <th scope="row">{t(policies[e.policy])}</th>
                    <td>{number(e.mean_points, 2)}</td>
                    <td>{number(e.mean_moves, 2)}</td>
                    <td>{e.successes}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {t(
              "Fewest hops ignores bridge failures. Random chooses a neighbor uniformly. All policies face the same random draws at each step of a trial.",
            )}
          </p>
        </div>
      </div>
      <Replay report={report} />
      <details className="run-details">
        <summary>{t("Inspect action values and visits")}</summary>
        <p>
          {t(
            "Each row estimates the remaining points after choosing that neighbor. The highest value guides the next move. Unvisited choices retain their initial zero.",
          )}
        </p>
        <div className="structure-scroll">
          <table aria-label={t("Action values")}>
            <thead>
              <tr>
                <th>{t("Moves left")}</th>
                <th>{t("At")}</th>
                <th>{t("Choice")}</th>
                <th>{t("Value")}</th>
                <th>{t("Visits")}</th>
                <th>{t("Selected")}</th>
              </tr>
            </thead>
            <tbody>
              {report.values.map((row, i) => (
                <tr key={i}>
                  <td>{row.remaining}</td>
                  <th scope="row">{row.node}</th>
                  <td>{row.action}</td>
                  <td>{number(row.value, 3)}</td>
                  <td>{row.visits}</td>
                  <td>{row.greedy ? t("Yes") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="run-details">
        <summary>{t("Inspect training returns")}</summary>
        <div className="structure-scroll">
          <table aria-label={t("Training returns")}>
            <thead>
              <tr>
                <th>{t("Episodes")}</th>
                <th>{t("Mean points")}</th>
              </tr>
            </thead>
            <tbody>
              {report.block_means.map((v, i) => (
                <tr key={i}>
                  <th scope="row">
                    {i * 50 + 1}–
                    {Math.min(report.request.episodes, (i + 1) * 50)}
                  </th>
                  <td>{number(v, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="inspector-hint">
        {t(
          "Results describe a single trained policy in this simulation. The report includes all episodes, action values and evaluation traces.",
        )}
      </p>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              "navigation.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          {t("Download navigation report")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use route graph")}
        </button>
      </div>
    </>
  );
}

export default function NavigationPanel({ onPreview, onUse }: ModelPanelProps) {
  const { t } = useMessages(modelMessages);

  const { report, clear, run, pending, issue } = useModelPreview(
    learnNavigation,
    onPreview,
  );
  return (
    <>
      <p>
        {t(
          "Reach Goal in eight moves. Take the bridge in two moves or the detour in four. Each move costs one point and reaching Goal adds ten. A failed crossing costs four points total and returns you to Start.",
        )}
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void run({
            failure: Number(form.get("failure")),
            exploration: Number(form.get("exploration")),
            episodes: Number(form.get("episodes")),
            training_seed: Number(form.get("train")),
            evaluation_seed: Number(form.get("evaluation")),
          });
        }}
      >
        <div className="analytics-controls training-controls">
          <label className="edit-field">
            {t("Bridge failure (0–1)")}
            <input
              type="number"
              name="failure"
              required
              min={0}
              max={1}
              step={0.01}
              defaultValue={0.6}
            />
          </label>
          <label className="edit-field">
            {t("Exploration (0–1)")}
            <input
              type="number"
              name="exploration"
              required
              min={0}
              max={1}
              step={0.01}
              defaultValue={0.25}
            />
          </label>
          <label className="edit-field">
            {t("Episodes")}
            <input
              type="number"
              name="episodes"
              required
              min={50}
              max={5000}
              defaultValue={2000}
            />
          </label>
          <label className="edit-field">
            {t("Training seed")}
            <input
              name="train"
              type="number"
              min={0}
              max={2147483647}
              defaultValue={7}
              required
            />
          </label>
          <label className="edit-field">
            {t("Evaluation seed")}
            <input
              name="evaluation"
              type="number"
              min={0}
              max={2147483647}
              defaultValue={42}
              required
            />
          </label>
          <button type="submit" className="primary" disabled={pending}>
            {t("Train Q-learning")}
          </button>
        </div>
      </form>
      <p className="inspector-hint">
        {t(
          "The policy chooses a neighbor based on location and moves left. Exploration sets the chance of a random choice in training. Use a different seed for evaluation.",
        )}
      </p>
      {issue && <p role="alert">{t(issue)}</p>}
      {report && <ResultsPanel report={report} onUse={onUse} />}
    </>
  );
}
