import { useState } from "react";
import type {
  RobustnessSettingsOutput,
  SimulationFrame,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";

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
  const { t } = useMessages(simulationMessages);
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
        <span>{t("Remove")}</span>
        <select
          name="target"
          value={target}
          onChange={(event) => setTarget(event.currentTarget.value)}
        >
          <option value="node">{t("Nodes")}</option>
          <option value="edge" disabled={!graph.edges.length}>
            {t("Edges")}
          </option>
        </select>
      </label>
      <label className="edit-field">
        <span>{t("Removal order")}</span>
        <select
          name="strategy"
          value={strategy}
          onChange={(event) => setStrategy(event.currentTarget.value)}
        >
          <option value="random">{t("Random")}</option>
          <option value="degree">{t("Highest degree")}</option>
          <option value="betweenness">{t("Highest betweenness")}</option>
        </select>
      </label>
      {strategy !== "random" && (
        <label className="edit-field">
          <span>{t("Ranking")}</span>
          <select name="ranking">
            <option value="static">{t("Static")}</option>
            <option value="adaptive">{t("Adaptive")}</option>
          </select>
        </label>
      )}
      <label className="edit-field">
        <span>{t("Recovery")}</span>
        <select
          name="recovery"
          value={recovery}
          onChange={(event) => setRecovery(event.currentTarget.value)}
        >
          <option value="none">{t("None")}</option>
          <option value="reverse">{t("Reverse order")}</option>
          <option value="degree">{t("Original degree")}</option>
          <option value="random">{t("Random")}</option>
        </select>
      </label>
      <label className="edit-field">
        <span>{t("Removals")}</span>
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
        {t(
          "Use a simple undirected graph with up to 150 nodes and 500 edges. Each step removes or restores one element. Adaptive ranking updates after each removal. Distances use hops.",
        )}
      </p>
    </>
  );
}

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
  const { t, number } = useMessages(simulationMessages);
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
      <figcaption>{t("Percolation curve")}</figcaption>
      <label className="edit-field">
        <span>{t("Measure")}</span>
        <select
          value={metric}
          onChange={(event) => setMetric(event.currentTarget.value)}
        >
          <option value="largest_original">{t("Largest / original")}</option>
          <option value="largest_remaining">{t("Largest / remaining")}</option>
          <option value="efficiency_original">
            {t("Efficiency · original")}
          </option>
          <option value="efficiency_remaining">
            {t("Efficiency · remaining")}
          </option>
        </select>
      </label>
      <svg
        viewBox="0 0 220 130"
        role="img"
        aria-label={t("Percolation curve at step {step}, {value}", {
          step: number(frame.step),
          value: number(Number(frame.metrics[metric].toFixed(3))),
        })}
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
          {t("Fraction absent")}
        </text>
        <text x="208" y="121" textAnchor="end">
          {number(Number(extent.toFixed(3)))}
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
      <span style={{ color: category[0] }}>━ {t("Removal")}</span>
      {recovery && (
        <span style={{ color: category[1] }}> ┄ {t("Recovery")}</span>
      )}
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
  const { t, number } = useMessages(simulationMessages);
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
        {t(phase)} · {number(m.missing)}{" "}
        {t(process.target === "node" ? "Absent nodes" : "Absent edges")}
      </p>
      <p>
        {process.strategy === "random"
          ? t("Random")
          : `${t(process.adaptive ? "Adaptive" : "Static")} ${t(process.strategy)}`}{" "}
        · {t("Recovery")} {t(process.recovery)}
      </p>
      <PercolationPlot
        frame={frame}
        frames={frames}
        removals={process.removals}
        theme={theme}
      />
      <dl className="analytics-summary" aria-label={t("Robustness metrics")}>
        <div>
          <dt>{t("Fraction absent")}</dt>
          <dd>{number(Number(m.fraction_removed.toFixed(3)))}</dd>
        </div>
        <div>
          <dt>{t("Connected")}</dt>
          <dd>{t(m.connected ? "Yes" : "No")}</dd>
        </div>
        <div>
          <dt>{t("Components")}</dt>
          <dd>{number(m.components)}</dd>
        </div>
        <div>
          <dt>{t("Largest component")}</dt>
          <dd>{number(m.largest)}</dd>
        </div>
      </dl>
      <table
        className="denominators"
        aria-label={t("Original and remaining denominators")}
      >
        <thead>
          <tr>
            <th>{t("Basis")}</th>
            <th>{t("Largest share")}</th>
            <th>{t("Efficiency")}</th>
          </tr>
        </thead>
        <tbody>
          {["original", "remaining"].map((key) => (
            <tr key={key}>
              <th scope="row">
                {t(key === "original" ? "Original" : "Remaining")}
              </th>
              <td>{number(Number(m["largest_" + key].toFixed(3)))}</td>
              <td>{number(Number(m["efficiency_" + key].toFixed(3)))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {missing.length > 0 && (
        <div className="structure-scroll">
          <table aria-label={t("Removed elements")}>
            <thead>
              <tr>
                <th>
                  {t(
                    process.target === "node" ? "Absent nodes" : "Absent edges",
                  )}
                </th>
                <th>{t("Removed at")}</th>
              </tr>
            </thead>
            <tbody>
              {missing.map(([id, state]) => (
                <tr key={id}>
                  <th scope="row">{id}</th>
                  <td>{number(Number(state.removed_at ?? 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
