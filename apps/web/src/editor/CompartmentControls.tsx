import type {
  CompartmentSettingsInput,
  CompartmentSettingsOutput,
  SimulationFrame,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";
import { compartmentNames, compartmentColors } from "./simulationReplay";
import type { CanvasTheme } from "./useWorkbenchTheme";

type Model = CompartmentSettingsInput["model"];
const contacts = {
  network: "Network edges",
  weighted: "Weighted contacts",
  mixing: "Homogeneous mixing",
};
const descriptions = {
  si: "Infectious nodes stay infectious.",
  sis: "After the infectious period, nodes become susceptible again.",
  sir: "After the infectious period, nodes recover and stay immune.",
  seir: "Exposed nodes wait before becoming infectious. Recovered nodes stay immune.",
};

export function compartmentInput(
  model: Model,
  fields: FormData,
): CompartmentSettingsInput {
  const intervention = (key: string) => ({
    count: Number(fields.get(key)),
    strategy:
      fields.get(key + "-strategy") === "degree"
        ? ("degree" as const)
        : ("random" as const),
  });
  return {
    model,
    infectious: fields.getAll("infectious").map(String),
    exposed: fields.getAll("exposed").map(String),
    probability: Number(fields.get("probability")),
    contacts: fields.get("contacts") as CompartmentSettingsInput["contacts"],
    infectious_ticks: Number(fields.get("duration") ?? 2),
    exposed_ticks: Number(fields.get("latency") ?? 1),
    vaccination: intervention("vaccination"),
    isolation: intervention("isolation"),
  };
}

export function CompartmentControls({
  model,
  graph,
}: {
  model: Model;
  graph: Graph;
}) {
  const options = graph.nodes.map(({ id, label }) => (
    <option key={id} value={id}>
      {label ? `${label} (${id})` : id}
    </option>
  ));
  return (
    <>
      <label className="edit-field">
        <span>Contacts</span>
        <select name="contacts">
          {Object.entries(contacts).map(([key, title]) => (
            <option
              value={key}
              key={key}
              disabled={key === "weighted" && !graph.settings.weighted}
            >
              {title}
            </option>
          ))}
        </select>
      </label>
      <label className="edit-field">
        <span>Probability per contact</span>
        <input
          type="number"
          name="probability"
          step="any"
          min={0}
          max={1}
          required
          defaultValue={0.25}
        />
      </label>
      {model !== "si" && (
        <label className="edit-field">
          <span>Infectious ticks</span>
          <input
            type="number"
            name="duration"
            min={1}
            max={1000}
            defaultValue={2}
            required
          />
        </label>
      )}
      {model === "seir" && (
        <label className="edit-field">
          <span>Exposed ticks</span>
          <input
            type="number"
            name="latency"
            min={1}
            max={1000}
            defaultValue={1}
            required
          />
        </label>
      )}
      <div className="model-conditions">
        <label className="edit-field">
          <span>Initially infectious</span>
          <select
            name="infectious"
            required
            multiple
            size={3}
            defaultValue={[graph.nodes[0].id]}
          >
            {options}
          </select>
        </label>
        {model === "seir" && (
          <label className="edit-field">
            <span>Initially exposed</span>
            <select name="exposed" multiple size={3}>
              {options}
            </select>
          </label>
        )}
        <div className="model-note">
          <p>
            {descriptions[model]} Updates are synchronous. Choose distinct
            initial groups.
          </p>
          <p>
            Mixing samples one other node per tick. Use contact weights only for
            contact multiplicity. Distances need a separate interpretation.
          </p>
        </div>
      </div>
      <details className="structure-section interventions">
        <summary>Vaccination and isolation</summary>
        <div className="analytics-controls">
          {(["vaccination", "isolation"] as const).map((key) => (
            <div key={key} className="button-pair">
              <label className="edit-field">
                <span>
                  {key === "vaccination" ? "Vaccinate" : "Isolate"} nodes
                </span>
                <input
                  type="number"
                  name={key}
                  min={0}
                  max={graph.nodes.length}
                  required
                  defaultValue={0}
                />
              </label>
              <label className="edit-field">
                <span>
                  {key === "vaccination" ? "Vaccination" : "Isolation"} rule
                </span>
                <select name={key + "-strategy"}>
                  <option value="random">Random</option>
                  <option value="degree">Highest degree</option>
                </select>
              </label>
            </div>
          ))}
        </div>
        <p className="analytics-notice">
          Vaccination fully protects selected susceptible nodes. Isolation
          suppresses outgoing contacts while infectious. Both groups are chosen
          once at the start.
        </p>
      </details>
    </>
  );
}

function CountsPlot({
  frames,
  frame,
  theme,
}: {
  frames: SimulationFrame[];
  frame: SimulationFrame;
  theme: CanvasTheme;
}) {
  const colors = compartmentColors(theme);
  const end = frames.length - 1;
  const population = Object.keys(frame.states).length;
  const x = (step: number) => 28 + (184 * step) / Math.max(1, end);
  const y = (value: number) => 106 - (94 * value) / population;
  return (
    <figure className="counts-plot">
      <figcaption>Nodes over time</figcaption>
      <svg
        viewBox="0 0 220 130"
        role="img"
        aria-label={`Compartment counts from tick 0 to ${end}, selected tick ${frame.step}`}
      >
        <path d="M28 12 V106 H212" fill="none" stroke="currentColor" />
        <text x="22" y="16" textAnchor="end">
          {population}
        </text>
        <text x="22" y="110" textAnchor="end">
          0
        </text>
        <text x="28" y="124">
          0
        </text>
        <text x="120" y="124" textAnchor="middle">
          Tick
        </text>
        <text x="212" y="124" textAnchor="end">
          {end}
        </text>
        {Object.entries(colors).map(
          ([key, color]) =>
            frames.some((f) => f.metrics[key] > 0) && (
              <path
                key={key}
                d={frames
                  .map((f) =>
                    f.step === 0
                      ? `M28 ${y(f.metrics[key])}`
                      : `H${x(f.step)} V${y(f.metrics[key])}`,
                  )
                  .join(" ")}
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                stroke={color}
              />
            ),
        )}
        <line
          x1={x(frame.step)}
          x2={x(frame.step)}
          y1="8"
          y2="107"
          stroke="currentColor"
          strokeDasharray="3 2"
        />
        {Object.entries(colors).map(
          ([key, color]) =>
            frame.metrics[key] > 0 && (
              <circle
                key={key}
                cx={x(frame.step)}
                cy={y(frame.metrics[key])}
                r={3}
                fill={color}
              />
            ),
        )}
      </svg>
      <dl className="analytics-summary" aria-label="Compartment counts">
        {Object.entries(compartmentNames).map(([key, label]) => (
          <div key={key}>
            <dt>
              <span
                className="legend-dot"
                style={{ backgroundColor: colors[key] }}
              />{" "}
              {label} ({key})
            </dt>
            <dd>{frame.metrics[key]}</dd>
          </div>
        ))}
        <div>
          <dt>New cases</dt>
          <dd>{frame.metrics.new_cases}</dd>
        </div>
        <div>
          <dt>Isolated among I</dt>
          <dd>{frame.metrics.isolated_infectious}</dd>
        </div>
      </dl>
    </figure>
  );
}

export function CompartmentReport({
  process,
  frames,
  frame,
  theme,
}: {
  process: CompartmentSettingsOutput;
  frames: SimulationFrame[];
  frame: SimulationFrame;
  theme: CanvasTheme;
}) {
  return (
    <>
      <p>
        {contacts[process.contacts]} · p = {process.probability}
      </p>
      <CountsPlot frames={frames} frame={frame} theme={theme} />
      {process.isolation.count > 0 && (
        <p>* marks nodes selected for isolation.</p>
      )}
      <details className="structure-section">
        <summary>Model settings</summary>
        <p>Initially infectious · {process.infectious.join(", ")}</p>
        {process.model === "seir" && (
          <p>
            Initially exposed · {process.exposed.join(", ") || "None"}
            <br />
            Exposed ticks · {process.exposed_ticks}
          </p>
        )}
        {process.model !== "si" && (
          <p>Infectious ticks · {process.infectious_ticks}</p>
        )}
        <p>
          Vaccination · {process.vaccination.count} by{" "}
          {process.vaccination.strategy}
        </p>
        <p>
          Isolation · {process.isolation.count} by {process.isolation.strategy}
        </p>
      </details>
      <div className="structure-scroll">
        <table aria-label="State by node">
          <thead>
            <tr>
              <th>Node</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(frame.states).map(([id, node]) => (
              <tr key={id}>
                <th scope="row">{id}</th>
                <td>
                  {String(node.state)}
                  {node.isolated && " · isolated"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
