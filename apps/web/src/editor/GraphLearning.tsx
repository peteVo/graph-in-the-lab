import { useEffect, useState } from "react";
import type {
  Baseline,
  BaselineReport,
  DatasetRequest,
  EmbeddingRequest,
  MlPackages,
} from "@graph-in-the-lab/contracts";
import EmbeddingResults, { EmbeddingFields } from "./EmbeddingResults";
import type { CanvasTheme } from "./useWorkbenchTheme";
import {
  compareEmbeddings,
  download,
  graphLearningPackages,
  runBaselines,
} from "./api";
import { type ModelPanelProps, useModelPreview } from "./useModelPreview";

const sources = {
  clustered: "Clustered blocks",
  cross_group: "Cross-group blocks",
  iris: "Iris · UCI",
  wine: "Wine · UCI",
};
const names: Record<Baseline["method"], string> = {
  majority: "Training majority",
  neighbor_vote: "Neighbor vote",
  centroid: "Nearest centroid",
};
function PackageStatus() {
  const [info, setInfo] = useState<MlPackages | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    void graphLearningPackages(request.signal)
      .then((result) => {
        if (!request.signal.aborted) setInfo(result);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, []);
  return (
    <p className="inspector-hint">
      Baselines run locally with NumPy.{" "}
      {failed
        ? "Optional package status unavailable."
        : info
          ? info.torch && info.pyg
            ? "Installed · PyTorch " + info.torch + " · PyG " + info.pyg
            : "Optional ML packages are absent. All three baselines remain available."
          : ""}
    </p>
  );
}

function BaselineResults({
  report,
  onUse,
}: {
  report: BaselineReport;
  onUse: () => void;
}) {
  const [part, setPart] = useState<"validation" | "test">("validation");
  const { graph, counts, baselines } = report;
  const rows = graph.nodes.filter((n) => n.attributes.split === part);
  return (
    <>
      <p role="status">
        {graph.nodes.length} nodes · {graph.edges.length} edges · {counts.train}{" "}
        train · {counts.validation} validation · {counts.test} test
      </p>
      <p>
        {graph.attributes.credit} · {graph.attributes.license}
      </p>
      <p>
        {graph.attributes.topology}. During fitting, {report.fit_nodes} nodes
        and {report.fit_edges} edges are visible. Only {counts.train} training
        labels are used.
      </p>
      <div className="button-pair" role="group" aria-label="Evaluation split">
        <button
          type="button"
          aria-pressed={part === "validation"}
          onClick={() => setPart("validation")}
        >
          Validation scores
        </button>
        <button
          type="button"
          aria-pressed={part === "test"}
          onClick={() => setPart("test")}
        >
          Show test scores
        </button>
      </div>
      <p className="inspector-hint">
        Use validation for comparison. Reserve the test set for a final check.
        These scores describe one split.
      </p>
      <div className="structure-scroll">
        <table
          aria-label={
            part === "validation" ? "Validation scores" : "Test scores"
          }
        >
          <thead>
            <tr>
              <th>Baseline</th>
              <th>Nodes</th>
              <th>Accuracy</th>
              <th>Macro F1</th>
            </tr>
          </thead>
          <tbody>
            {baselines.map((model) => (
              <tr key={model.method}>
                <th scope="row">{names[model.method]}</th>
                <td>{model[part].count}</td>
                <td>{(100 * model[part].accuracy).toFixed(1)}%</td>
                <td>{model[part].macro_f1.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Neighbor voting uses training neighbors only, falling back to the
        majority class. Nearest centroid uses standardized features alone. Macro
        F1 gives every class equal weight.
      </p>
      <details className="run-details">
        <summary>Inspect {part} predictions</summary>
        <div className="structure-scroll">
          <table aria-label="Held-out predictions">
            <thead>
              <tr>
                <th>ID</th>
                <th>Actual</th>
                {baselines.map((b) => (
                  <th key={b.method}>{names[b.method]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.id}</th>
                  <td>{row.attributes.target}</td>
                  {baselines.map((b) => (
                    <td key={b.method}>
                      {b.predictions[row.id]}
                      {row.attributes.target !== b.predictions[row.id]
                        ? " (miss)"
                        : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="run-details">
        <summary>Training statistics and source</summary>
        <p>
          {graph.attributes.source} · SHA-256 {graph.attributes.source_hash}
        </p>
        <p>
          Each feature is centered and scaled using the training rows. Equal
          measurement vectors stay in the same split. The target, node ID and
          split are excluded from the features.
        </p>
        <div className="structure-scroll">
          <table aria-label="Feature scaling">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Mean</th>
                <th>Divisor</th>
              </tr>
            </thead>
            <tbody>
              {report.measurements.map((name, i) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{report.mean[i].toPrecision(5)}</td>
                  <td>{report.scale[i].toPrecision(5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="inspector-hint">
        The graph includes the original labels and split assignments. The JSON
        report also includes both evaluation sets and their predictions.
      </p>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              "baselines.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          Download baseline report
        </button>
        <button type="button" onClick={onUse}>
          Use dataset graph
        </button>
      </div>
    </>
  );
}

async function embeddingPreview(body: EmbeddingRequest, signal: AbortSignal) {
  const comparison = await compareEmbeddings(body, signal);
  return { graph: comparison.spectral.graph, comparison };
}

export default function GraphLearning({
  theme,
  onPreview,
  onUse,
  onClose,
}: ModelPanelProps & { theme: CanvasTheme; onClose: () => void }) {
  const [dataset, setDataset] =
    useState<DatasetRequest["dataset"]>("clustered");
  const [protocol, setProtocol] =
    useState<DatasetRequest["protocol"]>("inductive");
  const [embedding, setEmbedding] = useState(false);
  const vectors = useModelPreview(embeddingPreview, onPreview);
  const scores = useModelPreview(runBaselines, onPreview);
  const { issue, pending, clear } = embedding ? vectors : scores;
  return (
    <section
      className="generator-panel graph-learning"
      aria-labelledby="graph-learning-title"
      id="graph-learning"
    >
      <header className="project-header">
        <h3 id="graph-learning-title">Graph learning</h3>
        <button type="button" onClick={onClose}>
          Close graph learning
        </button>
      </header>
      <div
        className="button-pair learning-modes"
        role="group"
        aria-label="Learning task"
      >
        <button
          type="button"
          aria-pressed={!embedding}
          onClick={() => {
            if (embedding) {
              clear();
              setEmbedding(false);
            }
          }}
        >
          Baselines
        </button>
        <button
          type="button"
          aria-pressed={embedding}
          onClick={() => {
            if (!embedding) {
              clear();
              setEmbedding(true);
            }
          }}
        >
          Embeddings
        </button>
      </div>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const source = {
            dataset,
            protocol,
            seed: Number(fields.get("seed")),
          };
          if (embedding)
            void vectors.run({
              source,
              dimensions: Number(fields.get("dimensions")),
              clusters: Number(fields.get("clusters")),
              p: Number(fields.get("p")),
              q: Number(fields.get("q")),
            });
          else void scores.run(source);
        }}
      >
        <div className="analytics-controls">
          <label className="edit-field">
            Dataset
            <select
              value={dataset}
              onChange={(event) =>
                setDataset(event.target.value as DatasetRequest["dataset"])
              }
            >
              {Object.entries(sources).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            Split protocol
            <select
              value={protocol}
              onChange={(event) =>
                setProtocol(event.target.value as DatasetRequest["protocol"])
              }
            >
              <option value="inductive">Inductive</option>
              <option value="transductive">Transductive</option>
            </select>
          </label>
          <label className="edit-field">
            Split seed
            <input
              name="seed"
              type="number"
              min={0}
              max={2147483647}
              defaultValue={7}
              required
            />
          </label>
          {embedding && <EmbeddingFields />}
          <button type="submit" className="primary" disabled={pending}>
            {embedding ? "Compare embeddings" : "Compare baselines"}
          </button>
        </div>
        {embedding ? (
          <p>
            {protocol === "inductive"
              ? "Only training nodes are embedded."
              : "All nodes are embedded."}{" "}
            Neither method assigns coordinates to new nodes. Walks start eight
            times per node. Lower p favors returns and lower q favors
            exploration. The seed controls splitting, walks and clustering.
          </p>
        ) : (
          <p>
            {dataset === "iris" || dataset === "wine"
              ? "Predict the " +
                (dataset === "iris" ? "species" : "cultivar") +
                " on a graph built from five nearest neighbors. Edges encode feature similarity."
              : "Predict synthetic group labels. Links are more likely " +
                (dataset === "clustered"
                  ? "within groups."
                  : "between groups.")}{" "}
            {protocol === "inductive"
              ? "Unseen nodes join training neighbors only at prediction time."
              : "All nodes and links are visible during training. Held-out labels stay hidden from the models."}
          </p>
        )}
      </form>
      {!embedding && <PackageStatus />}
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {scores.report && (
        <BaselineResults report={scores.report} onUse={onUse} />
      )}
      {vectors.report && (
        <EmbeddingResults
          report={vectors.report.comparison}
          theme={theme}
          onUse={onUse}
          onPreview={onPreview}
        />
      )}
    </section>
  );
}
