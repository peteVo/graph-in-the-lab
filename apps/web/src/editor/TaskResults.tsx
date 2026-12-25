import { useEffect, useEffectEvent, useState } from "react";
import type {
  TaskReport,
  LinkScores,
  GraphScores,
} from "@graph-in-the-lab/contracts";
import { download } from "./api";
import type { ModelPanelProps } from "./useModelPreview";
import { LossCurve, LossHistory } from "./TrainingResults";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

function Confidence({ value }: { value: number }) {
  const { t, number } = useMessages(scienceMessages);
  return (
    <span className="model-score">
      <meter min={0} max={1} value={value} aria-label={t("Model score")} />
      {number(value, 3)}
    </span>
  );
}

function LinkMetrics({ scores }: { scores: LinkScores }) {
  const { t, number } = useMessages(scienceMessages);
  const methods = {
    autoencoder: t("GCN autoencoder"),
    common: t("Common neighbors"),
    jaccard: t("Jaccard"),
  };
  return (
    <table aria-label={t("Link ranking")}>
      <thead>
        <tr>
          <th>{t("Method")}</th>
          <th>{t("ROC AUC")}</th>
          <th>{t("Avg. precision")}</th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(methods) as Array<keyof typeof methods>).map((key) => (
          <tr key={key}>
            <th scope="row">{methods[key]}</th>
            <td>{number(scores[key].auc, 3)}</td>
            <td>{number(scores[key].average_precision, 3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GraphMetrics({ scores }: { scores: GraphScores }) {
  const { t, number } = useMessages(scienceMessages);
  const methods = {
    pooled: t("Pooled GCN"),
    degree: t("Max degree"),
    majority: t("Majority"),
  };
  return (
    <table aria-label={t("Graph classification scores")}>
      <thead>
        <tr>
          <th>{t("Method")}</th>
          <th>{t("Accuracy")}</th>
          <th>{t("Macro F1")}</th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(methods) as Array<keyof typeof methods>).map((key) => (
          <tr key={key}>
            <th scope="row">{methods[key]}</th>
            <td>{number(scores[key].accuracy * 100, 1)}%</td>
            <td>{number(scores[key].macro_f1, 3)}</td>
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
  const { t, number } = useMessages(scienceMessages);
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
            ? t("Link reconstruction")
            : t("Graph classification")}{" "}
          {t("completed")}
        </strong>{" "}
        ·{" "}
        {result.method === "gcn-autoencoder-1"
          ? graph.name +
            " · " +
            number(graph.edges.length) +
            " " +
            t("Edges").toLowerCase()
          : t("60 graphs · 36 train · 12 validation · 12 test")}{" "}
        · {t("Split seed")} {request.split_seed} · {t("Weight seed")}{" "}
        {request.seed} · {number(request.epochs)} {t("Epochs").toLowerCase()}
      </p>
      <div className="training-summary">
        <LossCurve report={report} />
        <div>
          <div
            className="button-pair"
            role="group"
            aria-label={t("Evaluation split")}
          >
            <button
              type="button"
              aria-pressed={part === "validation"}
              onClick={() => {
                setIndex(0);
                setPart("validation");
              }}
            >
              {t("Validation scores")}
            </button>
            <button
              type="button"
              aria-pressed={part === "test"}
              onClick={() => {
                setIndex(0);
                setPart("test");
              }}
            >
              {t("Show test scores")}
            </button>
          </div>
          <p>
            {t(
              "Compare validation scores first. Reserve the test set for a final check.",
            )}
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
              {t(
                "{count} held-out edges and the same number of sampled nonedges. AUC measures ranking, with half credit for ties.",
                { count: number(scores.candidates.length / 2) },
              )}
            </p>
          ) : (
            <p>
              {t(
                "Each graph has 16 nodes and 24 edges. A maximum degree above three identifies the hub class by construction.",
              )}
            </p>
          )}
        </div>
      </div>
      {"candidates" in scores ? (
        <>
          <p>
            {t(
              "Ranked {part} pairs · A high reconstruction score does not establish a link. The preview contains only training edges and eight latent coordinates per node.",
              { part: t(part === "validation" ? "Validation" : "Test") },
            )}
          </p>
          <div className="structure-scroll task-cases">
            <table aria-label={t("Ranked pairs")}>
              <thead>
                <tr>
                  <th>{t("Pair")}</th>
                  <th>{t("Actual")}</th>
                  <th>{t("Reconstruction")}</th>
                  <th>{t("Common neighbors")}</th>
                  <th>{t("Jaccard")}</th>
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
                      <td>{row.present ? t("Edge") : t("Nonedge")}</td>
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
            {t(
              "Inspect a {part} graph. Confidence is the highest softmax score and may be poorly calibrated.",
              { part: t(part === "validation" ? "Validation" : "Test") },
            )}
          </p>
          <div className="structure-scroll task-cases">
            <table aria-label={t("Graph predictions")}>
              <thead>
                <tr>
                  <th>{t("Preview graph")}</th>
                  <th>{t("Actual")}</th>
                  <th>{t("Prediction")}</th>
                  <th>{t("Confidence")}</th>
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
        {t(
          "The report includes both evaluation splits and numeric weights. Scores apply to these synthetic examples and this seed only.",
        )}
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
          {t("Download checkpoint and scores")}
        </button>
        <button type="button" onClick={onUse}>
          {t(
            "candidates" in scores
              ? "Use training graph"
              : "Use selected graph",
          )}
        </button>
      </div>
    </>
  );
}
