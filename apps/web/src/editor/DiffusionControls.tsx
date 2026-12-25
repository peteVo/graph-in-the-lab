import type {
  DiffusionSettingsInput,
  DiffusionSettingsOutput,
  SimulationFrame,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";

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
  const { t } = useMessages(simulationMessages);
  const options = graph.nodes.map(({ id, label }) => (
    <option key={id} value={id}>
      {label ? `${label} (${id})` : id}
    </option>
  ));
  return (
    <>
      {model !== "walk" && (
        <label className="edit-field">
          <span>{t(parameters[model].label)}</span>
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
        <span>{t("Initial nodes")}</span>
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
        <span>{t("Exclude nodes")}</span>
        <select multiple size={3} name="excluded">
          {options}
        </select>
      </label>
      <div className="model-note">
        <p>{t(notes[model])}</p>
        <p>
          {t(
            "Excluded nodes stay outside the process. Each distinct neighbor counts once. Weights and loops are ignored.",
          )}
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
function nodeValue(
  node: SimulationFrame["states"][string],
  t: (key: string) => string,
  number: (value: number, digits?: number) => string,
) {
  if (node.excluded) return t("Excluded");
  if (typeof node.walkers === "number")
    return `${number(node.walkers)} · ${number(Number(node.visits ?? 0))}${t(" visits")}`;
  if (typeof node.value === "number")
    return number(Number(node.value.toFixed(4)));
  return t(node.new ? "Newly active" : node.active ? "Active" : "Inactive");
}

export function DiffusionReport({
  process,
  frame,
}: {
  process: DiffusionSettingsOutput;
  frame: SimulationFrame;
}) {
  const { t, number } = useMessages(simulationMessages);
  const { model } = process;
  return (
    <>
      <p>{t(notes[model])}</p>
      <dl className="analytics-summary" aria-label={t("Diffusion metrics")}>
        {Object.entries(frame.metrics).map(([key, value]) => (
          <div key={key}>
            <dt>{t(metricLabels[key])}</dt>
            <dd>{number(Number(value.toFixed(4)))}</dd>
          </div>
        ))}
      </dl>
      <details className="structure-section">
        <summary>{t("Model settings")}</summary>
        <p>
          {t("Initial nodes")} · {process.initial.join(", ")}
        </p>
        <p>
          {t("Excluded")} · {process.excluded.join(", ") || t("None")}
        </p>
        {model !== "walk" && (
          <p>
            {t(parameters[model].label)} ·{" "}
            {number(process[parameters[model].key])}
          </p>
        )}
      </details>
      <div className="structure-scroll">
        <table aria-label={t("Diffusion by node")}>
          <thead>
            <tr>
              <th>{t("Node")}</th>
              <th>
                {model === "phase"
                  ? t("Radians")
                  : model === "walk"
                    ? t("Walkers · visits")
                    : model === "opinion"
                      ? t("Opinion")
                      : t("State")}
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(frame.states).map(([id, node]) => (
              <tr key={id}>
                <th scope="row">{id}</th>
                <td>{nodeValue(node, t, number)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
