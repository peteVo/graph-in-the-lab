import type { NestedDesign, NestedReport } from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "../locale";
import { download, nestedRemoval } from "./api";
import { families } from "./experimentDesign";
import { nestedMessages } from "./nestedMessages";

function VarianceReport({ report }: { report: NestedReport }) {
  const { t, number } = useMessages(nestedMessages);
  const { design } = report;
  const format = (value: number) =>
    value === 0 ? "0" : number(value, 5, "significant");
  return (
    <section className="nested-report" aria-label={t("Sources of variation")}>
      <h4>{t("Sources of variation")}</h4>
      <p role="status">
        {t(
          "{graphs} independent networks · {runs} runs · Overall mean {mean}",
          {
            graphs: design.networks,
            runs: design.networks * design.repetitions,
            mean: format(report.grand_mean),
          },
        )}
      </p>
      <p>
        {t(
          "Each point is the largest surviving component divided by the original node count. A line marks the network mean. Coincident points overlap.",
        )}
      </p>
      <div className="structure-scroll experiment-table">
        <table aria-label={t("Repeated removals by network")}>
          <thead>
            <tr>
              <th>{t("Network")}</th>
              <th>{t("Outcomes from 0 to 1")}</th>
              <th>{t("Mean")}</th>
              <th>{t("Sample variance")}</th>
              <th>{t("Graph seed")}</th>
            </tr>
          </thead>
          <tbody>
            {report.networks.map((row) => (
              <tr key={row.network}>
                <th scope="row">{row.network}</th>
                <td>
                  <svg
                    role="img"
                    aria-label={row.outcomes
                      .map((r) => format(r.endpoint))
                      .join(" · ")}
                    viewBox="0 0 210 30"
                    width="210"
                  >
                    <line
                      x1="5"
                      x2="205"
                      y1="15"
                      y2="15"
                      stroke="var(--control-line)"
                    />
                    <line
                      x1={5 + 200 * row.mean}
                      x2={5 + 200 * row.mean}
                      y1="1"
                      y2="29"
                      stroke="var(--ink)"
                      strokeWidth="2"
                    />
                    {row.outcomes.map((point) => (
                      <circle
                        key={point.repetition}
                        cx={5 + 200 * point.endpoint}
                        cy="15"
                        r="4"
                        fill="var(--accent)"
                        opacity=".72"
                      >
                        <title>
                          {point.repetition} · {format(point.endpoint)}
                        </title>
                      </circle>
                    ))}
                  </svg>
                </td>
                <td>{format(row.mean)}</td>
                <td>{format(row.sample_variance)}</td>
                <td>{row.graph_seed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          "Variances use squared fractions. Each graph contributes one mean. Runs on the same graph share its topology.",
        )}
      </p>
      <dl>
        {(
          [
            ["Within networks", report.within_variance],
            ["Variance of network means", report.sample_network_mean_variance],
            ["Between networks after correction", report.between_variance_raw],
            [
              "Between networks with a lower limit of zero",
              report.between_variance_truncated,
            ],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="nested-value">
            <dt>{t(label)}</dt>
            <dd>{format(value)}</dd>
          </div>
        ))}
      </dl>
      <p>
        {t(
          "The correction subtracts the average within-network variance divided by {repeats} from the variance of network means.",
          { repeats: design.repetitions },
        )}
      </p>
      {report.between_variance_raw < 0 && (
        <p className="analytics-notice">
          {t(
            "The corrected estimate is negative because of sampling noise. The true variance cannot be negative. More networks can help distinguish the sources.",
          )}
        </p>
      )}
      <details className="run-details">
        <summary>{t("Outcomes, seeds and graph digests")}</summary>
        <p>
          {report.version} · {report.generator} · NetworkX{" "}
          {report.generator_networkx} · Python {report.generator_python}
        </p>
        {report.networks.map((row) => (
          <details className="run-details" key={row.network}>
            <summary>
              {t("Network")} {row.network} · {t("Graph seed")} {row.graph_seed}
            </summary>
            <p>SHA-256 · {row.graph_sha256}</p>
            <div className="structure-scroll experiment-table">
              <table
                aria-label={t("Removals on network {index}", {
                  index: row.network,
                })}
              >
                <thead>
                  <tr>
                    <th>{t("Repeat")}</th>
                    <th>{t("Process seed")}</th>
                    <th>{t("Endpoint fraction")}</th>
                  </tr>
                </thead>
                <tbody>
                  {row.outcomes.map((point) => (
                    <tr key={point.repetition}>
                      <th scope="row">{point.repetition}</th>
                      <td>{point.process_seed}</td>
                      <td>{number(point.endpoint)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </details>
      <button
        type="button"
        onClick={() =>
          download(
            "nested-removal.json",
            "application/json",
            JSON.stringify(report, null, 2),
          )
        }
      >
        {t("Download variation report")}
      </button>
    </section>
  );
}

export default function NestedExperiment() {
  const { t } = useMessages(nestedMessages);
  const [report, setReport] = useState<NestedReport | null>(null);
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [nodes, setNodes] = useState(20);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function clear() {
    active.current?.abort();
    setBusy(false);
    setReport(null);
    setIssue("");
  }
  async function calculate(data: FormData) {
    clear();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    try {
      const design: NestedDesign = {
        family: data.get("family") as NestedDesign["family"],
        nodes,
        networks: Number(data.get("networks")),
        repetitions: Number(data.get("repetitions")),
        removals: Number(data.get("removals")),
        seed: Number(data.get("seed")),
      };
      const result = await nestedRemoval(design, request.signal);
      if (!request.signal.aborted) setReport(result);
    } catch (error) {
      if (!request.signal.aborted)
        setIssue(
          error instanceof Error
            ? error.message
            : t("Could not run the experiment."),
        );
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="nested-experiment">
      <h4>{t("How much variation comes from the network?")}</h4>
      <p>
        {t(
          "Generate independent networks from one family. Repeat random node removal on each unchanged starting network with a fresh process seed. Download the results before leaving this view.",
        )}
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          void calculate(new FormData(event.currentTarget));
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            {t("Network family")}
            <select name="family">
              {Object.entries(families).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            {t("Nodes per network")}
            <input
              type="number"
              defaultValue={20}
              min={10}
              max={100}
              required
              onChange={(e) => setNodes(Number(e.currentTarget.value))}
            />
          </label>
          <label className="edit-field">
            {t("Random removals")}
            <input
              name="removals"
              type="number"
              defaultValue={4}
              min={1}
              max={Math.max(1, nodes - 1)}
              required
            />
          </label>
        </div>
        <div className="analytics-controls">
          <label className="edit-field">
            {t("Independent networks")}
            <input
              name="networks"
              type="number"
              defaultValue={5}
              min={2}
              max={12}
              required
            />
          </label>
          <label className="edit-field">
            {t("Runs per network")}
            <input
              name="repetitions"
              type="number"
              defaultValue={4}
              min={2}
              max={16}
              required
            />
          </label>
          <label className="edit-field">
            {t("Master seed")}
            <input
              name="seed"
              type="number"
              defaultValue={17}
              min={0}
              max={4294967295}
              required
            />
          </label>
          {busy ? (
            <button type="button" onClick={clear}>
              {t("Cancel")}
            </button>
          ) : (
            <button className="primary" type="submit">
              {t("Measure variation")}
            </button>
          )}
        </div>
      </form>
      {issue && (
        <p className="graph-issue" role="alert">
          {issue}
        </p>
      )}
      {report && <VarianceReport report={report} />}
    </div>
  );
}
