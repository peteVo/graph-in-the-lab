import { useState } from "react";
import { families, strategies } from "./experimentDesign";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";

export default function ExperimentForm({
  submit,
  busy,
}: {
  submit: (values: FormData) => void;
  busy: boolean;
}) {
  const { t } = useMessages(simulationMessages);
  const [sir, setSir] = useState(false);
  const [sampled, setSampled] = useState(false);
  return (
    <form
      className="experiment-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      <p>
        {t(
          "Experiments generate new networks for each repetition in this mode. Choose Saved networks to compare existing revisions.",
        )}
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          {t("Experiment name")}
          <input
            required
            name="name"
            maxLength={120}
            defaultValue="Network comparison"
          />
        </label>
        <label className="edit-field">
          {t("Template")}
          <select
            name="template"
            onChange={(e) => setSir(e.target.value === "sir")}
          >
            <option value="robustness">{t("Node removal")}</option>
            <option value="sir">{t("Classroom SIR")}</option>
          </select>
        </label>
        <label className="edit-field">
          {t("Nodes per graph")}
          <input
            type="number"
            name="nodes"
            min={6}
            max={100}
            defaultValue={20}
            required
          />
        </label>
      </div>
      <fieldset>
        <legend>{t("Generated networks")}</legend>
        {Object.entries(families).map(([id, name]) => (
          <label key={id}>
            <input type="checkbox" name="family" value={id} defaultChecked />
            {t(name)}
          </label>
        ))}
      </fieldset>
      <fieldset key={String(sir)}>
        <legend>{t(sir ? "Vaccination strategy" : "Removal order")}</legend>
        {Object.entries(strategies)
          .filter(([id]) => !sir || id === "random" || id === "degree")
          .map(([id, name]) => (
            <label key={id}>
              <input
                type="checkbox"
                name="strategy"
                value={id}
                defaultChecked={id === "random" || id === "degree"}
              />
              {t(name)}
            </label>
          ))}
      </fieldset>
      <div className="analytics-controls">
        <label className="edit-field">
          {t(sir ? "Vaccinated nodes" : "Nodes removed")}
          <input
            required
            name="counts"
            maxLength={480}
            defaultValue="4"
            aria-describedby="range-help"
          />
        </label>
        {sir && (
          <label className="edit-field">
            {t("Probability per contact")}
            <input
              required
              name="probabilities"
              maxLength={480}
              defaultValue="0.2"
              aria-describedby="range-help"
            />
          </label>
        )}
        <label className="edit-field">
          {t("Sweep")}
          <select onChange={(e) => setSampled(e.target.value === "sample")}>
            <option value="full">{t("Full factorial")}</option>
            <option value="sample">{t("Sample cells")}</option>
          </select>
        </label>
        {sampled && (
          <label className="edit-field">
            {t("Cells to sample")}
            <input
              name="sample"
              type="number"
              min={1}
              max={32}
              defaultValue={3}
              required
            />
          </label>
        )}
      </div>
      <p className="inspector-hint" id="range-help">
        {t(
          "Enter one value, a list like 2, 4, 6 or a start:stop:step range like 2:6:2. Each combination of family, strategy and values forms one cell.",
        )}
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          {t("Repetitions per cell")}
          <input
            type="number"
            name="repetitions"
            min={1}
            max={32}
            defaultValue={2}
            required
          />
        </label>
        <label className="edit-field">
          {t("Seed strategy")}
          <select name="pairing">
            <option value="independent">{t("Independent draws")}</option>
            <option value="paired">{t("Paired within family")}</option>
          </select>
        </label>
        <label className="edit-field">
          {t("Master seed")}
          <input
            type="number"
            name="seed"
            min={0}
            max={2147483647}
            defaultValue={1}
            required
          />
        </label>
      </div>
      <p>
        {t(
          "Within each family and repetition, paired settings share the same graph and process seed.",
        )}
      </p>
      <p>
        {t(
          sir
            ? "Illustrative SIR with one initial case and two infectious ticks. The endpoint is the fraction ever infectious. No clinical interpretation."
            : "The endpoint is the largest connected component after the last removal, divided by the original node count.",
        )}
      </p>
      <button className="primary" type="submit" disabled={busy}>
        {t("Preview design")}
      </button>
    </form>
  );
}
