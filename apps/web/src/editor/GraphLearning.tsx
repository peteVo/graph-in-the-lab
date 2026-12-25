import { lazy, Suspense, useEffect, useState } from "react";
import type {
  BaselineReport,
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
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

import DatasetFields, { names, initialSource } from "./DatasetFields";
const TrainingPanel = lazy(() => import("./TrainingPanel"));
const NavigationPanel = lazy(() => import("./NavigationPanel"));
const CausalPanel = lazy(() => import("./CausalPanel"));
const tasks = [
  "Baselines",
  "Embeddings",
  "Neural networks",
  "Navigation",
  "Causal graphs",
] as const;
function PackageStatus() {
  const { t } = useMessages(scienceMessages);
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
      {t("Baselines run locally with NumPy.")}{" "}
      {failed
        ? t("Optional package status unavailable.")
        : info
          ? info.torch && info.pyg
            ? t("Installed · PyTorch {torch} · PyG {pyg}", {
                torch: info.torch,
                pyg: info.pyg,
              })
            : t(
                "Optional ML packages are absent. All three baselines remain available.",
              )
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
  const { t, number } = useMessages(scienceMessages);
  const [part, setPart] = useState<"validation" | "test">("validation");
  const { graph, counts, baselines } = report;
  const rows = graph.nodes.filter((n) => n.attributes.split === part);
  const irisPetalSummary =
    report.request.dataset === "iris" && part === "test"
      ? report.classes
          .map((species) => {
            const values = graph.nodes
              .filter((row) => row.attributes.target === species)
              .map((row) => row.attributes.petal_length)
              .filter((value): value is number => typeof value === "number");
            return values.length
              ? {
                  species,
                  count: values.length,
                  mean:
                    values.reduce((total, value) => total + value, 0) /
                    values.length,
                  minimum: Math.min(...values),
                  maximum: Math.max(...values),
                }
              : null;
          })
          .filter((row) => row !== null)
      : null;
  return (
    <>
      <p role="status">
        {t(
          "{nodes} nodes · {edges} edges · {train} train · {validation} validation · {test} test",
          {
            nodes: number(graph.nodes.length),
            edges: number(graph.edges.length),
            train: number(counts.train),
            validation: number(counts.validation),
            test: number(counts.test),
          },
        )}
      </p>
      <p>
        {graph.attributes.credit} · {graph.attributes.license}
      </p>
      <p>
        {t(
          "{topology}. During fitting, {nodes} nodes and {edges} edges are visible. Only {train} training labels are used.",
          {
            topology: String(graph.attributes.topology),
            nodes: number(report.fit_nodes),
            edges: number(report.fit_edges),
            train: number(counts.train),
          },
        )}
      </p>
      <div
        className="button-pair"
        role="group"
        aria-label={t("Evaluation split")}
      >
        <button
          type="button"
          aria-pressed={part === "validation"}
          onClick={() => setPart("validation")}
        >
          {t("Validation scores")}
        </button>
        <button
          type="button"
          aria-pressed={part === "test"}
          onClick={() => setPart("test")}
        >
          {t("Show test scores")}
        </button>
      </div>
      <p className="inspector-hint">
        {t(
          "Use validation for comparison. Reserve the test set for a final check. These scores describe one split.",
        )}
      </p>
      <div className="structure-scroll">
        <table
          aria-label={t(
            part === "validation" ? "Validation scores" : "Test scores",
          )}
        >
          <thead>
            <tr>
              <th>{t("Baseline")}</th>
              <th>{t("Nodes")}</th>
              <th>{t("Accuracy")}</th>
              <th>{t("Macro F1")}</th>
            </tr>
          </thead>
          <tbody>
            {baselines.map((model) => (
              <tr key={model.method}>
                <th scope="row">{names[model.method]}</th>
                <td>{number(model[part].count)}</td>
                <td>{number(100 * model[part].accuracy, 1)}%</td>
                <td>{number(model[part].macro_f1, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {irisPetalSummary && (
        <details className="run-details">
          <summary>{t("Describe Iris petal lengths")}</summary>
          <p>
            {t(
              "Descriptive summaries of raw petal length values for all 150 flowers. This activity opens with the test-score view so the descriptive labels are not shown during validation comparisons. These values describe this dataset and do not establish a biological rule or identify an unknown flower.",
            )}
          </p>
          <div className="structure-scroll">
            <table aria-label={t("Iris petal length summaries in centimeters")}>
              <thead>
                <tr>
                  <th scope="col">{t("Species")}</th>
                  <th scope="col">{t("Flowers")}</th>
                  <th scope="col">{t("Mean (cm)")}</th>
                  <th scope="col">{t("Minimum (cm)")}</th>
                  <th scope="col">{t("Maximum (cm)")}</th>
                </tr>
              </thead>
              <tbody>
                {irisPetalSummary.map((summary) => (
                  <tr key={summary.species}>
                    <th scope="row">{summary.species}</th>
                    <td>{number(summary.count)}</td>
                    <td>{number(summary.mean, 3)}</td>
                    <td>{number(summary.minimum, 1)}</td>
                    <td>{number(summary.maximum, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <p>
        {t(
          "Neighbor voting uses training neighbors only, falling back to the majority class. Nearest centroid uses standardized features alone. Macro F1 gives every class equal weight.",
        )}
      </p>
      <details className="run-details">
        <summary>
          {t("Inspect {part} predictions", {
            part: t(part === "validation" ? "Validation" : "Test"),
          })}
        </summary>
        <div className="structure-scroll">
          <table aria-label={t("Held-out predictions")}>
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("Actual")}</th>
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
                        ? " (" + t("miss") + ")"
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
        <summary>{t("Training statistics and source")}</summary>
        <p>
          {graph.attributes.source} · SHA-256 {graph.attributes.source_hash}
        </p>
        <p>
          {t(
            "Each feature is centered and scaled using the training rows. Equal measurement vectors stay in the same split. The target, node ID and split are excluded from the features.",
          )}
        </p>
        <div className="structure-scroll">
          <table aria-label={t("Feature scaling")}>
            <thead>
              <tr>
                <th>{t("Feature")}</th>
                <th>{t("Mean")}</th>
                <th>{t("Divisor")}</th>
              </tr>
            </thead>
            <tbody>
              {report.measurements.map((name, i) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{number(report.mean[i], 5)}</td>
                  <td>{number(report.scale[i], 5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="inspector-hint">
        {t(
          "The graph includes the original labels and split assignments. The JSON report also includes both evaluation sets and their predictions.",
        )}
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
          {t("Download baseline report")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use dataset graph")}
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
  const { t } = useMessages(scienceMessages);
  const taskLabels = {
    Baselines: t("Baselines"),
    Embeddings: t("Embeddings"),
    "Neural networks": t("Neural networks"),
    Navigation: t("Navigation"),
    "Causal graphs": t("Causal graphs"),
  };
  const [source, setSource] = useState(initialSource);
  const { dataset, protocol } = source;
  const [task, setTask] = useState<(typeof tasks)[number]>("Baselines");
  const embedding = task === "Embeddings";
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
        <h3 id="graph-learning-title">{t("Graph learning")}</h3>
        <button type="button" onClick={onClose}>
          {t("Close graph learning")}
        </button>
      </header>
      <div
        className="button-pair learning-modes"
        role="group"
        aria-label={t("Learning task")}
      >
        {tasks.map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={task === item}
            onClick={() => {
              if (task !== item) {
                clear();
                if (task !== "Baselines" && task !== "Embeddings")
                  onPreview(null);
                setTask(item);
              }
            }}
          >
            {taskLabels[item]}
          </button>
        ))}
      </div>
      {task === "Causal graphs" ? (
        <Suspense fallback={<p role="status">{t("Loading causal graphs…")}</p>}>
          <CausalPanel onUse={onUse} onPreview={onPreview} />
        </Suspense>
      ) : task === "Navigation" ? (
        <Suspense fallback={<p role="status">{t("Loading navigation…")}</p>}>
          <NavigationPanel onUse={onUse} onPreview={onPreview} />
        </Suspense>
      ) : task === "Neural networks" ? (
        <Suspense
          fallback={<p role="status">{t("Loading training tools…")}</p>}
        >
          <TrainingPanel
            onPreview={onPreview}
            onUse={onUse}
            source={source}
            onChange={setSource}
          />
        </Suspense>
      ) : (
        <>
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
              <DatasetFields source={source} onChange={setSource} />
              {embedding && <EmbeddingFields />}
              <button type="submit" className="primary" disabled={pending}>
                {t(embedding ? "Compare embeddings" : "Compare baselines")}
              </button>
            </div>
            {embedding ? (
              <p>
                {protocol === "inductive"
                  ? t("Only training nodes are embedded.")
                  : t("All nodes are embedded.")}{" "}
                {t(
                  "Neither method assigns coordinates to new nodes. Walks start eight times per node. Lower p favors returns and lower q favors exploration. The seed controls splitting, walks and clustering.",
                )}
              </p>
            ) : (
              <p>
                {dataset === "iris" || dataset === "wine"
                  ? t(
                      "Predict the {target} on a graph built from five nearest neighbors. Edges encode feature similarity.",
                      {
                        target: t(dataset === "iris" ? "species" : "cultivar"),
                      },
                    )
                  : t(
                      "Predict synthetic group labels. Links are more likely {relationship}",
                      {
                        relationship: t(
                          dataset === "clustered"
                            ? "within groups."
                            : "between groups.",
                        ),
                      },
                    )}{" "}
                {protocol === "inductive"
                  ? t(
                      "Unseen nodes join training neighbors only at prediction time.",
                    )
                  : t(
                      "All nodes and links are visible during training. Held-out labels stay hidden from the models.",
                    )}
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
        </>
      )}
    </section>
  );
}
