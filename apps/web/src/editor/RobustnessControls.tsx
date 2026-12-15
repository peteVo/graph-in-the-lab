import { useState } from "react";
import type {
  RobustnessSettingsOutput,
  SimulationFrame,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

type Settings = RobustnessSettingsOutput;

export function robustnessInput(fields: FormData): Settings {
  const strategy = fields.get("strategy") as Settings["strategy"];
  return {
    model: "robustness",
    target: fields.get("target") as Settings["target"],
    strategy,
    adaptive: strategy !== "random" && fields.get("ranking") === "adaptive",
    removals: Number(fields.get("removals")),
    recovery: fields.get("recovery") as Settings["recovery"],
  };
}

export function RobustnessControls({ graph }: { graph: Graph }) {
  const [target, setTarget] = useState("node");
  const [strategy, setStrategy] = useState("random");
  const [recovery, setRecovery] = useState("none");
  const maximum = Math.min(
    target === "edge" ? graph.edges.length : graph.nodes.length,
    recovery === "none" ? 500 : 447,
  );
  return (
    <>
      <label className="edit-field">
        <span>Remove</span>
        <select
          name="target"
          value={target}
          onChange={(event) => setTarget(event.currentTarget.value)}
        >
          <option value="node">Nodes</option>
          <option value="edge" disabled={!graph.edges.length}>
            Edges
          </option>
        </select>
      </label>
      <label className="edit-field">
        <span>Removal order</span>
        <select
          name="strategy"
          value={strategy}
          onChange={(event) => setStrategy(event.currentTarget.value)}
        >
          <option value="random">Random</option>
          <option value="degree">Highest degree</option>
          <option value="betweenness">Highest betweenness</option>
        </select>
      </label>
      {strategy !== "random" && (
        <label className="edit-field">
          <span>Ranking</span>
          <select name="ranking">
            <option value="static">Static</option>
            <option value="adaptive">Adaptive</option>
          </select>
        </label>
      )}
      <label className="edit-field">
        <span>Recovery</span>
        <select
          name="recovery"
          value={recovery}
          onChange={(event) => setRecovery(event.currentTarget.value)}
        >
          <option value="none">None</option>
          <option value="reverse">Reverse order</option>
          <option value="degree">Original degree</option>
          <option value="random">Random</option>
        </select>
      </label>
      <label className="edit-field">
        <span>Removals</span>
        <input
          key={target}
          name="removals"
          type="number"
          min={1}
          max={maximum}
          defaultValue={Math.min(5, maximum)}
          required
        />
      </label>
      <p className="model-note">
        Use a simple undirected graph with up to 150 nodes and 500 edges. Each
        step removes or restores one element. Adaptive ranking updates after
        each removal. Distances use hops.
      </p>
    </>
  );
}

const ratio = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

function PercolationPlot({
  frames,
  frame,
  removals,
  theme,
}: {
  frames: SimulationFrame[];
  frame: SimulationFrame;
  removals: number;
  theme: CanvasTheme;
}) {
  const [metric, setMetric] = useState("largest_original");
  const { category } = graphPalette[theme];
  const extent =
    Math.max(...frames.map((f) => f.metrics.fraction_removed)) || 1;
  const x = (f: SimulationFrame) =>
    22 + (186 * f.metrics.fraction_removed) / extent;
  const y = (f: SimulationFrame) => 103 - 93 * f.metrics[metric];
  const recovery = frames.length > removals + 1;
  return (
    <figure className="counts-plot">
      <figcaption>Percolation curve</figcaption>
      <label className="edit-field">
        <span>Measure</span>
        <select
          value={metric}
          onChange={(event) => setMetric(event.currentTarget.value)}
        >
          <option value="largest_original">Largest / original</option>
          <option value="largest_remaining">Largest / remaining</option>
          <option value="efficiency_original">Efficiency · original</option>
          <option value="efficiency_remaining">Efficiency · remaining</option>
        </select>
      </label>
      <svg
        viewBox="0 0 220 130"
        role="img"
        aria-label={`Percolation curve at step ${frame.step}, ${ratio.format(frame.metrics[metric])}`}
      >
        <path d="M22 10 V103 H208" fill="none" stroke="currentColor" />
        <text x="7" y="15">
          1
        </text>
        <text x="7" y="107">
          0
        </text>
        <text x="22" y="121">
          0
        </text>
        <text x="115" y="121" textAnchor="middle">
          Fraction absent
        </text>
        <text x="208" y="121" textAnchor="end">
          {ratio.format(extent)}
        </text>
        <polyline
          points={frames
            .slice(0, removals + 1)
            .map((f) => `${x(f)},${y(f)}`)
            .join(" ")}
          fill="none"
          stroke={category[0]}
          strokeWidth={2.5}
        />
        {recovery && (
          <polyline
            points={frames
              .slice(removals)
              .map((f) => `${x(f)},${y(f)}`)
              .join(" ")}
            fill="none"
            stroke={category[1]}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
        <circle cx={x(frame)} cy={y(frame)} r={3.5} fill="currentColor" />
      </svg>
      <span style={{ color: category[0] }}>━ Removal</span>
      {recovery && <span style={{ color: category[1] }}> ┄ Recovery</span>}
    </figure>
  );
}

export function RobustnessReport({
  process,
  frames,
  frame,
  theme,
}: {
  process: Settings;
  frames: SimulationFrame[];
  frame: SimulationFrame;
  theme: CanvasTheme;
}) {
  const m = frame.metrics;
  const missing = Object.entries(frame.states).sort(
    (a, b) => Number(a[1].removed_at) - Number(b[1].removed_at),
  );
  const phase =
    frame.step === 0
      ? "Initial graph"
      : frame.step <= process.removals
        ? "Removal"
        : "Recovery";
  return (
    <>
      <p>
        {phase} · {m.missing} {process.target}
        {m.missing === 1 ? "" : "s"} absent
      </p>
      <p>
        {process.strategy === "random"
          ? "Random"
          : (process.adaptive ? "Adaptive " : "Static ") +
            process.strategy}{" "}
        · Recovery {process.recovery}
      </p>
      <PercolationPlot
        frame={frame}
        frames={frames}
        removals={process.removals}
        theme={theme}
      />
      <dl className="analytics-summary" aria-label="Robustness metrics">
        <div>
          <dt>Fraction absent</dt>
          <dd>{ratio.format(m.fraction_removed)}</dd>
        </div>
        <div>
          <dt>Connected</dt>
          <dd>{m.connected ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt>Components</dt>
          <dd>{m.components}</dd>
        </div>
        <div>
          <dt>Largest component</dt>
          <dd>{m.largest}</dd>
        </div>
      </dl>
      <table
        className="denominators"
        aria-label="Original and remaining denominators"
      >
        <thead>
          <tr>
            <th>Basis</th>
            <th>Largest share</th>
            <th>Efficiency</th>
          </tr>
        </thead>
        <tbody>
          {["original", "remaining"].map((key) => (
            <tr key={key}>
              <th scope="row">
                {key === "original" ? "Original" : "Remaining"}
              </th>
              <td>{ratio.format(m["largest_" + key])}</td>
              <td>{ratio.format(m["efficiency_" + key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {missing.length > 0 && (
        <div className="structure-scroll">
          <table aria-label="Removed elements">
            <thead>
              <tr>
                <th>Absent {process.target}</th>
                <th>Removed at</th>
              </tr>
            </thead>
            <tbody>
              {missing.map(([id, state]) => (
                <tr key={id}>
                  <th scope="row">{id}</th>
                  <td>{state.removed_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
