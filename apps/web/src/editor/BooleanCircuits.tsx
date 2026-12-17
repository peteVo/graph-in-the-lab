import type {
  CircuitQueryInput,
  CircuitReport,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { download, simulateCircuit } from "./api";
import type { Graph } from "./graph";

function Diagram({ graph, state }: { graph: Graph; state: string }) {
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
        (e.attributes.effect === "activation" ? " activates " : " inhibits ") +
        e.target,
    )
    .join(", ");
  return (
    <svg
      className="boolean-wiring"
      viewBox="0 0 336 170"
      role="img"
      aria-label={description + ". State " + state}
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
              {activate ? "+ activates" : "− inhibits"}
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
              {node.id} {active ? "on" : "off"}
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
            {query.hold && " · Held " + query.hold[0] + " = " + query.hold[1]}
          </p>
          <div className="button-pair">
            <button
              type="button"
              disabled={!step}
              onClick={() => setStep(step - 1)}
            >
              Previous step
            </button>
            <output aria-label="Current circuit state">
              Step {step} · {state}
            </output>
            <button
              type="button"
              disabled={step === trajectory.length - 1}
              onClick={() => setStep(step + 1)}
            >
              Next step
            </button>
          </div>
          <input
            aria-label="Circuit step"
            type="range"
            min={0}
            max={trajectory.length - 1}
            value={step}
            onChange={(event) => setStep(Number(event.target.value))}
          />
          <p className="boolean-path" aria-label="Sampled path">
            {trajectory.map((bits, i) => (
              <span key={i} aria-current={i === step ? "step" : undefined}>
                {bits}
              </span>
            ))}
          </p>
        </div>
        <div>
          <h4>Attractors across all {Object.keys(successors).length} states</h4>
          <table aria-label="Circuit attractors">
            <thead>
              <tr>
                <th>States</th>
                <th>Type</th>
                <th>Reachable from {trajectory[0]}</th>
              </tr>
            </thead>
            <tbody>
              {attractors.map((group) => (
                <tr key={group.states[0]}>
                  <th scope="row">{group.states.join(", ")}</th>
                  <td>
                    {group.states.length === 1
                      ? "Fixed point"
                      : query.update === "synchronous"
                        ? "Cycle"
                        : "Recurrent set"}
                  </td>
                  <td>{group.reachable ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Each set contains states that can reach one another and have no
            exit. Reachable means at least one path can enter the set. The
            displayed path shows one run.
          </p>
          <details className="run-details">
            <summary>All state transitions</summary>
            <table aria-label="Circuit transitions">
              <thead>
                <tr>
                  <th>From</th>
                  <th>Possible next states</th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(successors)
                  .sort()
                  .map((key) => (
                    <tr key={key}>
                      <th scope="row">{key}</th>
                      <td>{successors[key].join(" or ")}</td>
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
          Download circuit report
        </button>
        <button type="button" onClick={onUse}>
          Use signed graph
        </button>
      </div>
    </>
  );
}

export default function BooleanCircuits({
  onPreview,
  onUse,
}: {
  onPreview: (graph: Graph | null) => void;
  onUse: () => void;
}) {
  const [circuit, setCircuit] =
    useState<CircuitQueryInput["circuit"]>("mutual");
  const [update, setUpdate] =
    useState<CircuitQueryInput["update"]>("synchronous");
  const [report, setReport] = useState<CircuitReport | null>(null);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const letters = circuit === "inputs" ? ["A", "B", "C"] : ["A", "B"];
  function clear() {
    request.current?.abort();
    setIssue("");
    setPending(false);
    if (report) {
      setReport(null);
      onPreview(null);
    }
  }
  async function run(fields: FormData) {
    clear();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const data = await simulateCircuit(
        {
          circuit,
          update,
          initial: String(fields.get("initial")),
          hold: String(fields.get("hold") || "") || null,
          steps: Number(fields.get("steps")),
          seed: Number(fields.get("seed") ?? 1),
        },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setReport(data);
        onPreview(data.graph);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error ? error.message : "Could not run the circuit.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <>
      <p>
        Explore a fictional model of gene regulation. Bits follow{" "}
        {letters.join(", ")} in order. A 1 means on. Holding a switch overrides
        its initial value and every update. Steps have no biological time scale.
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          void run(new FormData(event.currentTarget));
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            Circuit
            <select
              value={circuit}
              onChange={(event) =>
                setCircuit(event.target.value as CircuitQueryInput["circuit"])
              }
            >
              <option value="mutual">Mutual inhibition</option>
              <option value="feedback">Negative feedback</option>
              <option value="inputs">Two inputs</option>
            </select>
          </label>
          <label className="edit-field">
            Update rule
            <select
              value={update}
              onChange={(event) =>
                setUpdate(event.target.value as CircuitQueryInput["update"])
              }
            >
              <option value="synchronous">Synchronous</option>
              <option value="asynchronous">Asynchronous</option>
            </select>
          </label>
          <label className="edit-field">
            Initial state
            <select name="initial" key={letters.length}>
              {Array.from({ length: 2 ** letters.length }, (_, i) => (
                <option key={i}>
                  {i.toString(2).padStart(letters.length, "0")}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            Hold switch
            <select name="hold" key={letters.length}>
              <option value="">None</option>
              {letters.flatMap((letter) =>
                ["0", "1"].map((bit) => (
                  <option key={letter + bit} value={letter + bit}>
                    {letter} {bit === "1" ? "on" : "off"}
                  </option>
                )),
              )}
            </select>
          </label>
          <label className="edit-field">
            Steps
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
              Seed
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
            Run circuit
          </button>
        </div>
        <p className="inspector-hint">
          {update === "synchronous"
            ? "Update all switches together from the same state."
            : "Pick one switch uniformly from those that would change. The seed selects one path."}{" "}
          A fixed point repeats.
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
