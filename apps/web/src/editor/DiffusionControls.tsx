import type {
  DiffusionSettingsInput,
  DiffusionSettingsOutput,
  SimulationFrame,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";

export type DiffusionModel = DiffusionSettingsInput["model"];

export const diffusionModels = {
  cascade: "Independent cascade",
  threshold: "Linear threshold",
  walk: "Random walk",
  opinion: "Opinion averaging",
  phase: "Phase synchronization",
} satisfies Record<DiffusionModel, string>;

export function isDiffusion(model: string): model is DiffusionModel {
  return Object.hasOwn(diffusionModels, model);
}

const notes: Record<DiffusionModel, string> = {
  cascade:
    "Newly active nodes get one chance to activate each inactive neighbor. Active nodes stay active.",
  threshold:
    "A node activates when its active incoming fraction reaches the threshold. A zero threshold includes isolates.",
  walk: "One walker starts at each initial node. Each walker takes a uniform outgoing step or stays at a sink.",
  opinion:
    "Initial nodes start at 1 and others at 0. Each node blends its opinion with the mean of incoming opinions.",
  phase:
    "Initial nodes start at π/2 radians and others at 0. Neighbors adjust their phases by the mean sine of incoming differences.",
};

const parameters = {
  cascade: { key: "probability", label: "Attempt probability", value: 0.5 },
  threshold: { key: "threshold", label: "Activation threshold", value: 0.5 },
  opinion: { key: "self_weight", label: "Self-weight", value: 0.5 },
  phase: { key: "coupling", label: "Coupling", value: 0.25 },
} as const;

export function diffusionInput(
  model: DiffusionModel,
  fields: FormData,
): DiffusionSettingsInput {
  const parameter =
    model === "walk"
      ? {}
      : { [parameters[model].key]: Number(fields.get("parameter")) };
  return {
    model,
    initial: fields.getAll("initial").map(String),
    excluded: fields.getAll("excluded").map(String),
    ...parameter,
  };
}

export function DiffusionControls({
  model,
  graph,
}: {
  model: DiffusionModel;
  graph: Graph;
}) {
  const options = graph.nodes.map(({ id, label }) => (
    <option key={id} value={id}>
      {label ? `${label} (${id})` : id}
    </option>
  ));
  return (
    <>
      {model !== "walk" && (
        <label className="edit-field">
          <span>{parameters[model].label}</span>
          <input
            key={model}
            type="number"
            step="any"
            name="parameter"
            required
            min={0}
            max={1}
            defaultValue={parameters[model].value}
          />
        </label>
      )}
      <label className="edit-field">
        <span>Initial nodes</span>
        <select
          multiple
          size={3}
          name="initial"
          defaultValue={[graph.nodes[0].id]}
          required
        >
          {options}
        </select>
      </label>
      <label className="edit-field">
        <span>Exclude nodes</span>
        <select multiple size={3} name="excluded">
          {options}
        </select>
      </label>
      <div className="model-note">
        <p>{notes[model]}</p>
        <p>
          Excluded nodes stay outside the process. Each distinct neighbor counts
          once. Weights and loops are ignored.
        </p>
      </div>
    </>
  );
}

const metricLabels: Record<string, string> = {
  active: "Active nodes",
  newly_active: "Newly active",
  active_fraction: "Active fraction",
  participants: "Participants",
  walkers: "Walkers",
  occupied: "Occupied nodes",
  visited: "Nodes visited",
  mean_opinion: "Mean opinion",
  opinion_range: "Opinion range",
  coherence: "Phase coherence",
  phase_range: "Range in radians",
};
const format = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });

function nodeValue(node: SimulationFrame["states"][string]) {
  if (node.excluded) return "Excluded";
  if (typeof node.walkers === "number")
    return `${node.walkers} · ${node.visits} visits`;
  if (typeof node.value === "number") return format.format(node.value);
  return node.new ? "Newly active" : node.active ? "Active" : "Inactive";
}

export function DiffusionReport({
  process,
  frame,
}: {
  process: DiffusionSettingsOutput;
  frame: SimulationFrame;
}) {
  const { model } = process;
  return (
    <>
      <p>{notes[model]}</p>
      <dl className="analytics-summary" aria-label="Diffusion metrics">
        {Object.entries(frame.metrics).map(([key, value]) => (
          <div key={key}>
            <dt>{metricLabels[key]}</dt>
            <dd>{format.format(value)}</dd>
          </div>
        ))}
      </dl>
      <details className="structure-section">
        <summary>Model settings</summary>
        <p>Initial nodes · {process.initial.join(", ")}</p>
        <p>Excluded · {process.excluded.join(", ") || "None"}</p>
        {model !== "walk" && (
          <p>
            {parameters[model].label} · {process[parameters[model].key]}
          </p>
        )}
      </details>
      <div className="structure-scroll">
        <table aria-label="Diffusion by node">
          <thead>
            <tr>
              <th>Node</th>
              <th>
                {model === "phase"
                  ? "Radians"
                  : model === "walk"
                    ? "Walkers · visits"
                    : model === "opinion"
                      ? "Opinion"
                      : "State"}
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(frame.states).map(([id, node]) => (
              <tr key={id}>
                <th scope="row">{id}</th>
                <td>{nodeValue(node)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
