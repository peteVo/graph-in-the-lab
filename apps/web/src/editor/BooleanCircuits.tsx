import type {
  CircuitQueryInput,
  CircuitReport,
} from "@graph-in-the-lab/contracts";
import { useState } from "react";
import { useModelPreview, type ModelPanelProps } from "./useModelPreview";
import { download, simulateCircuit } from "./api";
import type { Graph } from "./graph";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

function Diagram({ graph, state }: { graph: Graph; state: string }) {
  const { t } = useMessages(scienceMessages);
  const gate = graph.nodes.length === 3;
  const points = gate
    ? [
        [49, 40],
        [49, 129],
        [287, 85],
      ]
    : [
        [49, 85],
        [287, 85],
      ];
  const description = graph.edges
    .map(
      (e) =>
        e.source +
        (e.attributes.effect === "activation"
          ? ` ${t("activates")} `
          : ` ${t("inhibits")} `) +
        e.target,
    )
    .join(", ");
  return (
    <svg
      className="boolean-wiring"
      viewBox="0 0 336 170"
      role="img"
      aria-label={t("{description}. State {state}", { description, state })}
    >
      {graph.edges.map((edge) => {
        const upper = edge.source === "A";
        const activate = edge.attributes.effect === "activation";
        const color = activate ? "var(--accent)" : "var(--danger)";
        const path = gate
          ? upper
            ? "M83 40 H165 Q194 40 194 59 T223 70 H252"
            : "M83 129 H165 Q194 129 194 112 T223 100 H252"
          : upper
            ? "M75 64 Q168 -10 261 64"
            : "M261 106 Q168 180 75 106";
        const end = gate
          ? upper
            ? "translate(252 70)"
            : "translate(252 100)"
          : upper
            ? "translate(261 64) rotate(38)"
            : "translate(75 106) rotate(218)";
        return (
          <g key={edge.id}>
            <path d={path} fill="none" stroke={color} strokeWidth={2} />
            <path
              d={activate ? "M-10 -6 L0 0 L-10 6" : "M0 -8 V8"}
              transform={end}
              fill="none"
              stroke={color}
              strokeWidth={3}
            />
            <text x={gate ? 135 : 168} y={upper ? 18 : 160} fill={color}>
              {activate ? `+ ${t("activates")}` : `− ${t("inhibits")}`}
            </text>
          </g>
        );
      })}
      {graph.nodes.map((node, i) => {
        const [x, y] = points[i];
        const active = state[i] === "1";
        return (
          <g key={node.id}>
            <circle
              cx={x}
              cy={y}
              r={30}
              fill={active ? "var(--accent)" : "var(--paper)"}
              stroke="var(--accent)"
              strokeWidth={2}
            />
            <text
              x={x}
              y={y + 5}
              fill={active ? "var(--on-accent)" : "var(--ink)"}
            >
              {node.id} {active ? t("on") : t("off")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CircuitResults({
  report,
  onUse,
}: {
  report: CircuitReport;
  onUse: () => void;
}) {
  const { t } = useMessages(scienceMessages);
  const [step, setStep] = useState(0);
  const { trajectory, graph, attractors, successors, query } = report;
  const state = trajectory[step];
  return (
    <>
      <div className="boolean-results">
        <div>
          <Diagram graph={graph} state={state} />
          <p>
            {graph.nodes
              .map((node) => node.id + "′ = " + node.attributes.rule)
              .join(" · ")}
            {query.hold &&
              t(" · Held {node} = {value}", {
                node: query.hold[0],
                value: query.hold[1],
              })}
          </p>
          <div className="button-pair">
            <button
              type="button"
              disabled={!step}
              onClick={() => setStep(step - 1)}
            >
              {t("Previous step")}
            </button>
            <output aria-label={t("Current circuit state")}>
              {t("Step {step} · {state}", { step, state })}
            </output>
            <button
              type="button"
              disabled={step === trajectory.length - 1}
              onClick={() => setStep(step + 1)}
            >
              {t("Next step")}
            </button>
          </div>
          <input
            aria-label={t("Circuit step")}
            type="range"
            min={0}
            max={trajectory.length - 1}
            value={step}
            onChange={(event) => setStep(Number(event.target.value))}
          />
          <p className="boolean-path" aria-label={t("Sampled path")}>
            {trajectory.map((bits, i) => (
              <span key={i} aria-current={i === step ? "step" : undefined}>
                {bits}
              </span>
            ))}
          </p>
        </div>
        <div>
          <h4>
            {t("Attractors across all {count} states", {
              count: Object.keys(successors).length,
            })}
          </h4>
          <table aria-label={t("Circuit attractors")}>
            <thead>
              <tr>
                <th>{t("States")}</th>
                <th>{t("Type")}</th>
                <th>{t("Reachable from {state}", { state: trajectory[0] })}</th>
              </tr>
            </thead>
            <tbody>
              {attractors.map((group) => (
                <tr key={group.states[0]}>
                  <th scope="row">{group.states.join(", ")}</th>
                  <td>
                    {group.states.length === 1
                      ? t("Fixed point")
                      : query.update === "synchronous"
                        ? t("Cycle")
                        : t("Recurrent set")}
                  </td>
                  <td>{group.reachable ? t("Yes") : t("No")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {t(
              "Each set contains states that can reach one another and have no exit. Reachable means at least one path can enter the set. The displayed path shows one run.",
            )}
          </p>
          <details className="run-details">
            <summary>{t("All state transitions")}</summary>
            <table aria-label={t("Circuit transitions")}>
              <thead>
                <tr>
                  <th>{t("From")}</th>
                  <th>{t("Possible next states")}</th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(successors)
                  .sort()
                  .map((key) => (
                    <tr key={key}>
                      <th scope="row">{key}</th>
                      <td>{successors[key].join(t(" or "))}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </div>
      </div>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              "circuit.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          {t("Download circuit report")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use signed graph")}
        </button>
      </div>
    </>
  );
}

export default function BooleanCircuits({ onPreview, onUse }: ModelPanelProps) {
  const { t } = useMessages(scienceMessages);
  const [circuit, setCircuit] =
    useState<CircuitQueryInput["circuit"]>("mutual");
  const [update, setUpdate] =
    useState<CircuitQueryInput["update"]>("synchronous");
  const { report, issue, pending, clear, run } = useModelPreview(
    simulateCircuit,
    onPreview,
  );
  const letters = circuit === "inputs" ? ["A", "B", "C"] : ["A", "B"];
  return (
    <>
      <p>
        {t(
          "Explore a fictional model of gene regulation. Bits follow {letters} in order. A 1 means on. Holding a switch overrides its initial value and every update. Steps have no biological time scale.",
          { letters: letters.join(", ") },
        )}
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run({
            circuit,
            update,
            initial: String(fields.get("initial")),
            hold: String(fields.get("hold") || "") || null,
            steps: Number(fields.get("steps")),
            seed: Number(fields.get("seed") ?? 1),
          });
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            {t("Circuit")}
            <select
              value={circuit}
              onChange={(event) =>
                setCircuit(event.target.value as CircuitQueryInput["circuit"])
              }
            >
              <option value="mutual">{t("Mutual inhibition")}</option>
              <option value="feedback">{t("Negative feedback")}</option>
              <option value="inputs">{t("Two inputs")}</option>
            </select>
          </label>
          <label className="edit-field">
            {t("Update rule")}
            <select
              value={update}
              onChange={(event) =>
                setUpdate(event.target.value as CircuitQueryInput["update"])
              }
            >
              <option value="synchronous">{t("Synchronous")}</option>
              <option value="asynchronous">{t("Asynchronous")}</option>
            </select>
          </label>
          <label className="edit-field">
            {t("Initial state")}
            <select name="initial" key={letters.length}>
              {Array.from({ length: 2 ** letters.length }, (_, i) => (
                <option key={i}>
                  {i.toString(2).padStart(letters.length, "0")}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            {t("Hold switch")}
            <select name="hold" key={letters.length}>
              <option value="">{t("None")}</option>
              {letters.flatMap((letter) =>
                ["0", "1"].map((bit) => (
                  <option key={letter + bit} value={letter + bit}>
                    {letter} {bit === "1" ? t("on") : t("off")}
                  </option>
                )),
              )}
            </select>
          </label>
          <label className="edit-field">
            {t("Steps")}
            <input
              type="number"
              name="steps"
              min={1}
              max={64}
              required
              defaultValue={8}
            />
          </label>
          {update === "asynchronous" && (
            <label className="edit-field">
              {t("Seed")}
              <input
                type="number"
                name="seed"
                defaultValue={1}
                min={0}
                max={2147483647}
                required
              />
            </label>
          )}
          <button type="submit" className="primary" disabled={pending}>
            {t("Run circuit")}
          </button>
        </div>
        <p className="inspector-hint">
          {update === "synchronous"
            ? t("Update all switches together from the same state.")
            : t(
                "Pick one switch uniformly from those that would change. The seed selects one path.",
              )}{" "}
          {t("A fixed point repeats.")}
        </p>
      </form>
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {report && <CircuitResults report={report} onUse={onUse} />}
    </>
  );
}
