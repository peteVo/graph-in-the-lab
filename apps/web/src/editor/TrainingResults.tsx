import { useState } from "react";
import type { TrainingReport } from "@graph-in-the-lab/contracts";
import { download } from "./api";
import { names } from "./DatasetFields";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

export function LossCurve({
  report,
}: {
  report: Pick<TrainingReport, "history" | "best_epoch">;
}) {
  const { t, number } = useMessages(scienceMessages);
  const { history, best_epoch } = report;
  const limit = Math.max(
    0.001,
    ...history.flatMap((r) => [r.train, r.validation]),
  );
  const x = (epoch: number) =>
    history.length === 1
      ? 202
      : 42 + (320 * (epoch - 1)) / (history.length - 1);
  const y = (loss: number) => 146 - (130 * loss) / limit;
  const selected = history[best_epoch - 1];
  return (
    <div className="loss-curve">
      <strong>{t("Cross-entropy by epoch")}</strong>
      <svg
        viewBox="0 0 380 178"
        role="img"
        aria-label={t(
          "Training and validation loss. Lowest validation loss {loss} at epoch {epoch}",
          { loss: number(selected.validation, 4), epoch: best_epoch },
        )}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <text x="35" y={y(f * limit) + 4} textAnchor="end">
              {number(f * limit, 2)}
            </text>
            <line
              x1="42"
              x2="362"
              y1={y(f * limit)}
              y2={y(f * limit)}
              stroke="var(--line)"
            />
          </g>
        ))}
        <line
          x1={x(best_epoch)}
          x2={x(best_epoch)}
          y1={12}
          y2={146}
          stroke="var(--secondary)"
          strokeDasharray="3 3"
        />
        {(["train", "validation"] as const).map((key) => (
          <g
            key={key}
            stroke={key === "train" ? "var(--accent)" : "var(--danger)"}
          >
            <polyline
              fill="none"
              strokeWidth="2"
              strokeDasharray={key === "validation" ? "6 3" : undefined}
              points={history
                .map((row) => x(row.epoch) + "," + y(row[key]))
                .join(" ")}
            />
            <circle
              cx={x(best_epoch)}
              cy={y(selected[key])}
              r="3"
              fill="var(--paper)"
              strokeWidth="2"
            />
          </g>
        ))}
        {history.length > 1 && (
          <text x={42} y={164} textAnchor="middle">
            1
          </text>
        )}
        <text x={x(history.length)} y={164} textAnchor="middle">
          {history.length}
        </text>
      </svg>
      <strong>{t("Checkpoint at epoch {epoch}", { epoch: best_epoch })}</strong>
      <p>
        {t("Training")} {number(selected.train, 4)} {t("(solid)")} ·{" "}
        {t("Validation")} {number(selected.validation, 4)} {t("(dashed)")}
      </p>
    </div>
  );
}

export function LossHistory({
  report,
}: {
  report: Pick<TrainingReport, "history" | "best_epoch">;
}) {
  const { t, number } = useMessages(scienceMessages);
  return (
    <details className="run-details">
      <summary>{t("Inspect loss history")}</summary>
      <div className="structure-scroll">
        <table aria-label={t("Loss history")}>
          <thead>
            <tr>
              <th>{t("Epoch")}</th>
              <th>{t("Train")}</th>
              <th>{t("Validation")}</th>
            </tr>
          </thead>
          <tbody>
            {report.history.map((r) => (
              <tr key={r.epoch}>
                <th scope="row">
                  {r.epoch}
                  {r.epoch === report.best_epoch ? ` (${t("selected")})` : ""}
                </th>
                <td>{number(r.train, 6)}</td>
                <td>{number(r.validation, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function TrainingResults({
  report,
  onUse,
}: {
  report: TrainingReport;
  onUse: () => void;
}) {
  const { t, number } = useMessages(scienceMessages);
  const [part, setPart] = useState<"validation" | "test">("validation");
  const { request, graph, classes } = report;
  const label = request.model === "gcn" ? "GCN" : "GraphSAGE";
  const cases = graph.nodes.filter((n) => n.attributes.split === part);
  const rows = [
    { name: label, score: report[part] },
    ...report.baselines.map((model) => ({
      name: names[model.method],
      score: model[part],
    })),
  ];
  return (
    <>
      <p role="status">
        <strong>
          {label} {t("completed")}
        </strong>{" "}
        · {graph.name} ·{" "}
        {t(
          request.source.protocol === "inductive"
            ? "Inductive"
            : "Transductive",
        )}{" "}
        · {request.device.toUpperCase()} · {t("Split seed")}{" "}
        {number(request.source.seed)} · {t("Weight seed")}{" "}
        {number(request.seed)} · {number(request.hidden)} {t("hidden channels")}{" "}
        · {t("Rate")} {number(request.learning_rate)} · {number(request.epochs)}{" "}
        {t("Epochs").toLowerCase()}
      </p>
      <div className="training-summary">
        <LossCurve report={report} />
        <div>
          <div
            className="button-pair"
            role="group"
            aria-label={t("Classifier evaluation")}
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
          <p>
            {t(
              "Use validation to compare. Reserve test scores for the final model. Results describe one split and initialization.",
            )}
          </p>
          <div className="structure-scroll">
            <table
              aria-label={t("{part} model comparison", {
                part: t(part === "validation" ? "Validation" : "Test"),
              })}
            >
              <thead>
                <tr>
                  <th>{t("Model")}</th>
                  <th>{t("Nodes")}</th>
                  <th>{t("Accuracy")}</th>
                  <th>{t("Macro F1")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ name, score }) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{score.count}</td>
                    <td>{(100 * score.accuracy).toFixed(1)}%</td>
                    <td>{score.macro_f1.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="structure-scroll">
        <table
          aria-label={t("{part} confusion matrix", {
            part: t(part === "validation" ? "Validation" : "Test"),
          })}
        >
          <caption>
            {t(
              "{model} confusion matrix · {part} · rows are actual classes, columns are predictions",
              {
                model: label,
                part: t(part === "validation" ? "Validation" : "Test"),
              },
            )}
          </caption>
          <thead>
            <tr>
              <th>{t("Actual")}</th>
              {classes.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report[part].confusion.map((row, i) => (
              <tr key={i}>
                <th scope="row">{classes[i]}</th>
                {row.map((count, j) => (
                  <td key={j} className={i === j ? "correct-count" : undefined}>
                    {count}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="run-details">
        <summary>
          {t("Inspect {part} predictions", {
            part: t(part === "validation" ? "Validation" : "Test"),
          })}
        </summary>
        <p>
          {t(
            "Confidence is the largest softmax score. It may be poorly calibrated.",
          )}
        </p>
        <div className="structure-scroll">
          <table aria-label={t("Classifier predictions")}>
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("Actual")}</th>
                <th>{t("Prediction")}</th>
                <th>{t("Confidence")}</th>
              </tr>
            </thead>
            <tbody>
              {cases.map(({ id, attributes: a }) => (
                <tr key={id}>
                  <th scope="row">{id}</th>
                  <td>{a.target}</td>
                  <td>
                    {a.prediction}
                    {a.prediction !== a.target ? " (" + t("miss") + ")" : ""}
                  </td>
                  <td>{number(100 * Number(a.confidence), 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <LossHistory report={report} />
      <p className="inspector-hint">
        {graph.attributes.credit} · {graph.attributes.license}.{" "}
        {t(
          "The lowest validation loss selects the checkpoint. JSON includes its numeric weights and both holdouts. The graph includes both sets of predictions and original labels.",
        )}
      </p>
      <div className="button-pair">
        <button
          type="button"
          onClick={() =>
            download(
              request.model + "-checkpoint.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          {t("Download checkpoint and scores")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use prediction graph")}
        </button>
      </div>
    </>
  );
}
