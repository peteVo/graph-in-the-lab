import { useState } from "react";
import { families, strategies } from "./experimentDesign";

export default function ExperimentForm({
  submit,
  busy,
}: {
  submit: (values: FormData) => void;
  busy: boolean;
}) {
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
        Experiments generate new networks for each repetition. To run the graph
        open in the editor, choose Simulate.
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          Experiment name
          <input
            required
            name="name"
            maxLength={120}
            defaultValue="Network comparison"
          />
        </label>
        <label className="edit-field">
          Template
          <select
            name="template"
            onChange={(e) => setSir(e.target.value === "sir")}
          >
            <option value="robustness">Node removal</option>
            <option value="sir">Classroom SIR</option>
          </select>
        </label>
        <label className="edit-field">
          Nodes per graph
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
        <legend>Generated networks</legend>
        {Object.entries(families).map(([id, name]) => (
          <label key={id}>
            <input type="checkbox" name="family" value={id} defaultChecked />
            {name}
          </label>
        ))}
      </fieldset>
      <fieldset key={String(sir)}>
        <legend>{sir ? "Vaccination strategy" : "Removal order"}</legend>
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
              {name}
            </label>
          ))}
      </fieldset>
      <div className="analytics-controls">
        <label className="edit-field">
          {sir ? "Vaccinated nodes" : "Nodes removed"}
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
            Probability per contact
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
          Sweep
          <select onChange={(e) => setSampled(e.target.value === "sample")}>
            <option value="full">Full factorial</option>
            <option value="sample">Sample cells</option>
          </select>
        </label>
        {sampled && (
          <label className="edit-field">
            Cells to sample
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
        Enter one value, a list like 2, 4, 6 or a start:stop:step range like
        2:6:2. Each combination of family, strategy and values forms one cell.
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          Repetitions per cell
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
          Seed strategy
          <select name="pairing">
            <option value="independent">Independent draws</option>
            <option value="paired">Paired within family</option>
          </select>
        </label>
        <label className="edit-field">
          Master seed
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
        Within each family and repetition, paired settings share the same graph
        and process seed.
      </p>
      <p>
        {sir
          ? "Illustrative SIR with one initial case and two infectious ticks. The endpoint is the fraction ever infectious. No clinical interpretation."
          : "The endpoint is the largest connected component after the last removal, divided by the original node count."}
      </p>
      <button className="primary" type="submit" disabled={busy}>
        Preview design
      </button>
    </form>
  );
}
