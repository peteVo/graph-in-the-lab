import { useState } from "react";
import type {
  FoodWebReport,
  PredatorReport,
  RemovalQuery,
} from "@graph-in-the-lab/contracts";
import { compareRemovals, comparePopulations, download } from "./api";
import { useModelPreview, type ModelPanelProps } from "./useModelPreview";

const species: RemovalQuery["removed"] = [
  "Reed",
  "Moss",
  "Snail",
  "Mite",
  "Darter",
  "Skimmer",
];

function Actions({
  report,
  onUse,
}: {
  report: FoodWebReport | PredatorReport;
  onUse: () => void;
}) {
  return (
    <div className="button-pair">
      <button
        type="button"
        onClick={() =>
          download(
            "ecology.json",
            "application/json",
            JSON.stringify(report, null, 2),
          )
        }
      >
        Download ecology report
      </button>
      <button type="button" onClick={onUse}>
        Use ecology graph
      </button>
    </div>
  );
}

function Cascade({ onPreview, onUse }: ModelPanelProps) {
  const { pending, issue, clear, report, run } = useModelPreview(
    compareRemovals,
    onPreview,
  );
  return (
    <>
      <p>
        Reed feeds Snail, Moss feeds Mite, and Snail feeds Darter. Skimmer eats
        either grazer. Each round, all consumers that lost their last food
        source disappear together. Producers need no prey.
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run({ removed: species.filter((id) => fields.has(id)) });
        }}
      >
        <fieldset className="ecology-selection">
          <legend>Remove in round 0</legend>
          <div className="button-pair">
            {species.map((id) => (
              <label key={id} className="start-paused">
                <input
                  type="checkbox"
                  name={id}
                  defaultChecked={id === "Reed"}
                />
                {id}
              </label>
            ))}
            <button type="submit" className="primary" disabled={pending}>
              Compare removals
            </button>
          </div>
        </fieldset>
      </form>
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {report && (
        <>
          <p role="status">
            {report.comparison.richness} of {report.reference.richness} species
            remain. {report.comparison.survivors.join(", ")}
          </p>
          <div className="structure-scroll">
            <table aria-label="Food web diversity">
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Richness</th>
                  <th>Persistence</th>
                  <th>Shannon diversity (nats)</th>
                </tr>
              </thead>
              <tbody>
                {[report.reference, report.comparison].map((row, i) => (
                  <tr key={i}>
                    <th scope="row">{i ? "After removals" : "Reference"}</th>
                    <td>{row.richness}</td>
                    <td>{(row.persistence * 100).toFixed(1)}%</td>
                    <td>{row.shannon?.toFixed(4) ?? "Undefined"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Persistence uses the six original species as its denominator.
            Shannon diversity uses the unchanged abundance indices of survivors.
          </p>
          <h4>Losses by round</h4>
          {report.losses.length ? (
            <ol start={0}>
              {report.losses.map((loss, i) => (
                <li key={i}>
                  {i ? "Secondary loss" : "Primary removal"} · {loss.join(", ")}
                </li>
              ))}
            </ol>
          ) : (
            <p>No species lost.</p>
          )}
          <details className="run-details">
            <summary>Species and diet</summary>
            <div className="structure-scroll">
              <table aria-label="Species and diet">
                <thead>
                  <tr>
                    <th>Species</th>
                    <th>Role</th>
                    <th>Food</th>
                    <th>Abundance index</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {report.graph.nodes.map((node) => (
                    <tr key={node.id}>
                      <th scope="row">{node.id}</th>
                      <td>{node.attributes.role}</td>
                      <td>
                        {report.graph.edges
                          .filter((edge) => edge.target === node.id)
                          .map((edge) => edge.source)
                          .join(", ") || "—"}
                      </td>
                      <td>{node.attributes.abundance}</td>
                      <td>{node.attributes.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="inspector-hint">
            The graph keeps all six species and labels the outcome on each node.
            A missing food source is the only cause of secondary losses in this
            exercise.
          </p>
          <Actions report={report} onUse={onUse} />
        </>
      )}
    </>
  );
}

function PopulationPlot({ report }: { report: PredatorReport }) {
  const [index, setIndex] = useState(0);
  const { samples, reference } = report;
  const last = samples[samples.length - 1];
  const sample = samples[index];
  const top = Math.max(
    2,
    Math.ceil(Math.max(...samples.map((s) => Math.max(s.prey, s.predator)))),
  );
  const x = (t: number) => 38 + (554 * t) / last.time;
  const y = (n: number) => 200 - (178 * n) / top;
  return (
    <figure className="population-plot">
      <figcaption>Relative abundance over model time</figcaption>
      <svg
        viewBox="0 0 612 245"
        role="img"
        aria-label="Prey and predator abundances over time, compared with the equilibrium of one"
      >
        {Array.from({ length: top + 1 }, (_, i) => (
          <g key={i}>
            <line
              x1={x(0)}
              x2={x(last.time)}
              y1={y(i)}
              y2={y(i)}
              stroke={i === reference ? "var(--secondary)" : "var(--line)"}
              strokeDasharray={i === reference ? "3 3" : undefined}
            />
            <text x="24" y={y(i) + 5} textAnchor="end">
              {i}
            </text>
          </g>
        ))}
        {[0, 5, 10, 15, 20].map((t) => (
          <text x={x(t)} y={222} key={t} textAnchor="middle">
            {t}
          </text>
        ))}
        <line
          x1={x(sample.time)}
          x2={x(sample.time)}
          y1={y(0)}
          y2={y(top)}
          stroke="var(--secondary)"
        />
        {(["prey", "predator"] as const).map((key) => {
          const color = key === "prey" ? "var(--accent)" : "var(--danger)";
          return (
            <g key={key}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth={2.5}
                strokeDasharray={key === "prey" ? undefined : "8 4"}
                points={samples
                  .map((s) => x(s.time) + "," + y(s[key]))
                  .join(" ")}
              />
              <circle
                r={4.5}
                cx={x(sample.time)}
                cy={y(sample[key])}
                fill={color}
              />
            </g>
          );
        })}
      </svg>
      <output aria-label="Selected populations">
        Time {sample.time.toFixed(1)} · Prey (solid) {sample.prey.toFixed(3)} ·
        Predator (dashed) {sample.predator.toFixed(3)}
      </output>
      <input
        type="range"
        min={0}
        max={samples.length - 1}
        aria-label="Population sample"
        aria-valuetext={"Time " + sample.time}
        value={index}
        onChange={(event) => setIndex(Number(event.target.value))}
      />
    </figure>
  );
}

function Populations({ onPreview, onUse }: ModelPanelProps) {
  const { pending, issue, clear, report, run } = useModelPreview(
    comparePopulations,
    onPreview,
  );
  return (
    <>
      <p>
        At equilibrium both populations stay at 1. Change their initial
        abundances and compare the two curves with that dotted reference. All
        four Lotka–Volterra coefficients equal one. This model has no removal
        rounds.
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run({
            prey: Number(fields.get("prey")),
            predator: Number(fields.get("predator")),
          });
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            Initial prey
            <input
              name="prey"
              type="number"
              defaultValue={1.5}
              required
              min={0.5}
              max={2}
              step="any"
            />
          </label>
          <label className="edit-field">
            Initial predator
            <input
              name="predator"
              type="number"
              defaultValue={1}
              required
              min={0.5}
              max={2}
              step="any"
            />
          </label>
          <button type="submit" className="primary" disabled={pending}>
            Compare populations
          </button>
        </div>
      </form>
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {report && (
        <>
          <PopulationPlot report={report} />
          <p>
            Maximum absolute deviation from equilibrium · Prey{" "}
            {report.prey_deviation.toFixed(4)} · Predator{" "}
            {report.predator_deviation.toFixed(4)}
          </p>
          <p>
            The numerical invariant drifted by at most{" "}
            {report.invariant_drift.toExponential(2)}. This checks integration
            accuracy. The ideal model oscillates without damping away from
            equilibrium. The observation window cannot establish ecosystem
            stability.
          </p>
          <details className="run-details">
            <summary>Equations and all {report.samples.length} samples</summary>
            <p>
              dx/dt = x(1 − y) and dy/dt = y(x − 1), with prey x and predator y.
              The invariant is x − ln x + y − ln y. {report.method}.
            </p>
            <div className="structure-scroll">
              <table aria-label="Population samples">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Prey</th>
                    <th>Predator</th>
                  </tr>
                </thead>
                <tbody>
                  {report.samples.map((s) => (
                    <tr key={s.time}>
                      <th scope="row">{s.time.toFixed(1)}</th>
                      <td>{s.prey.toFixed(5)}</td>
                      <td>{s.predator.toFixed(5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <Actions report={report} onUse={onUse} />
        </>
      )}
    </>
  );
}

export default function FoodWebs(props: ModelPanelProps) {
  const [pair, setPair] = useState(false);
  return (
    <>
      <label className="edit-field">
        Ecology exercise
        <select
          value={pair ? "pair" : "web"}
          onChange={(event) => {
            props.onPreview(null);
            setPair(event.target.value === "pair");
          }}
        >
          <option value="web">Removal cascade</option>
          <option value="pair">Predator and prey</option>
        </select>
      </label>
      <p className="inspector-hint">
        Arrows point from food to consumer. The figures describe fictional
        species in abstract units.
      </p>
      {pair ? <Populations {...props} /> : <Cascade {...props} />}
    </>
  );
}
