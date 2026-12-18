import { useEffect, useEffectEvent, useState } from "react";
import type {
  TaskReport,
  LinkScores,
  GraphScores,
} from "@graph-in-the-lab/contracts";
import { download } from "./api";
import type { ModelPanelProps } from "./useModelPreview";
import { LossCurve, LossHistory } from "./TrainingResults";

function Confidence({ value }: { value: number }) {
  return (
    <span className="model-score">
      <meter min={0} max={1} value={value} aria-label="Model score" />
      {value.toFixed(3)}
    </span>
  );
}

function LinkMetrics({ scores }: { scores: LinkScores }) {
  const methods = {
    autoencoder: "GCN autoencoder",
    common: "Common neighbors",
    jaccard: "Jaccard",
  };
  return (
    <table aria-label="Link ranking">
      <thead>
        <tr>
          <th>Method</th>
          <th>ROC AUC</th>
          <th>Avg. precision</th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(methods) as Array<keyof typeof methods>).map((key) => (
          <tr key={key}>
            <th scope="row">{methods[key]}</th>
            <td>{scores[key].auc.toFixed(3)}</td>
            <td>{scores[key].average_precision.toFixed(3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GraphMetrics({ scores }: { scores: GraphScores }) {
  const methods = {
    pooled: "Pooled GCN",
    degree: "Max degree",
    majority: "Majority",
  };
  return (
    <table aria-label="Graph classification scores">
      <thead>
        <tr>
          <th>Method</th>
          <th>Accuracy</th>
          <th>Macro F1</th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(methods) as Array<keyof typeof methods>).map((key) => (
          <tr key={key}>
            <th scope="row">{methods[key]}</th>
            <td>{(scores[key].accuracy * 100).toFixed(1)}%</td>
            <td>{scores[key].macro_f1.toFixed(3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function TaskResults({
  report,
  onUse,
  onPreview,
}: ModelPanelProps & { report: TaskReport }) {
  const { request, result } = report;
  const [part, setPart] = useState<"validation" | "test">("validation");
  const [index, setIndex] = useState(0);
  const scores = result[part];
  const graph =
    result.method === "gcn-autoencoder-1"
      ? result.graph
      : result[part].predictions[index].graph;
  const preview = useEffectEvent(onPreview);
  useEffect(() => {
    preview(graph);
  }, [graph]);
  return (
    <>
      <p role="status">
        <strong>
          {result.method === "gcn-autoencoder-1"
            ? "Link reconstruction"
            : "Graph classification"}{" "}
          completed
        </strong>{" "}
        ·{" "}
        {result.method === "gcn-autoencoder-1"
          ? graph.name + " · " + graph.edges.length + " edges"
          : "60 graphs · 36 train · 12 validation · 12 test"}{" "}
        · Split seed {request.split_seed} · Weight seed {request.seed} ·{" "}
        {request.epochs} epochs
      </p>
      <div className="training-summary">
        <LossCurve report={report} />
        <div>
          <div
            className="button-pair"
            role="group"
            aria-label="Evaluation split"
          >
            <button
              type="button"
              aria-pressed={part === "validation"}
              onClick={() => {
                setIndex(0);
                setPart("validation");
              }}
            >
              Validation scores
            </button>
            <button
              type="button"
              aria-pressed={part === "test"}
              onClick={() => {
                setIndex(0);
                setPart("test");
              }}
            >
              Show test scores
            </button>
          </div>
          <p>
            Compare validation scores first. Reserve the test set for a final
            check.
          </p>
          <div className="structure-scroll">
            {"candidates" in scores ? (
              <LinkMetrics scores={scores} />
            ) : (
              <GraphMetrics scores={scores} />
            )}
          </div>
          {"candidates" in scores ? (
            <p>
              {scores.candidates.length / 2} held-out edges and the same number
              of sampled nonedges. AUC measures ranking, with half credit for
              ties.
            </p>
          ) : (
            <p>
              Each graph has 16 nodes and 24 edges. A maximum degree above three
              identifies the hub class by construction.
            </p>
          )}
        </div>
      </div>
      {"candidates" in scores ? (
        <>
          <p>
            Ranked {part} pairs · A high reconstruction score does not establish
            a link. The preview contains only training edges and eight latent
            coordinates per node.
          </p>
          <div className="structure-scroll task-cases">
            <table aria-label="Ranked pairs">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Actual</th>
                  <th>Reconstruction</th>
                  <th>Common neighbors</th>
                  <th>Jaccard</th>
                </tr>
              </thead>
              <tbody>
                {[...scores.candidates]
                  .sort((a, b) => b.score - a.score)
                  .map((row) => (
                    <tr key={row.source + row.target}>
                      <th scope="row">
                        {row.source} – {row.target}
                      </th>
                      <td>{row.present ? "Edge" : "Nonedge"}</td>
                      <td>
                        <Confidence value={row.score} />
                      </td>
                      <td>{row.common}</td>
                      <td>{row.jaccard.toFixed(3)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <p>
            Inspect a {part} graph. Confidence is the highest softmax score and
            may be poorly calibrated.
          </p>
          <div className="structure-scroll task-cases">
            <table aria-label="Graph predictions">
              <thead>
                <tr>
                  <th>Preview graph</th>
                  <th>Actual</th>
                  <th>Prediction</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {scores.predictions.map((row, i) => (
                  <tr key={row.graph.name}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-pressed={i === index}
                        onClick={() => setIndex(i)}
                      >
                        {row.graph.name.split(" · ")[0]}
                      </button>
                    </th>
                    <td>{row.actual}</td>
                    <td>{row.predicted}</td>
                    <td>
                      <Confidence value={row.confidence} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <LossHistory report={report} />
      <p className="inspector-hint">
        The report includes both evaluation splits and numeric weights. Scores
        apply to these synthetic examples and this seed only.
      </p>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              request.model + ".json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          Download checkpoint and scores
        </button>
        <button type="button" onClick={onUse}>
          {"candidates" in scores ? "Use training graph" : "Use selected graph"}
        </button>
      </div>
    </>
  );
}
