import { useState } from "react";
import type { TrainingReport } from "@graph-in-the-lab/contracts";
import { download } from "./api";
import { names } from "./DatasetFields";

export function LossCurve({
  report,
}: {
  report: Pick<TrainingReport, "history" | "best_epoch">;
}) {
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
      <strong>Cross-entropy by epoch</strong>
      <svg
        viewBox="0 0 380 178"
        role="img"
        aria-label={
          "Training and validation loss. Lowest validation loss " +
          selected.validation.toFixed(4) +
          " at epoch " +
          best_epoch
        }
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <text x="35" y={y(f * limit) + 4} textAnchor="end">
              {(f * limit).toFixed(2)}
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
      <strong>Checkpoint at epoch {best_epoch}</strong>
      <p>
        Training {selected.train.toFixed(4)} (solid) · Validation{" "}
        {selected.validation.toFixed(4)} (dashed)
      </p>
    </div>
  );
}

export function LossHistory({
  report,
}: {
  report: Pick<TrainingReport, "history" | "best_epoch">;
}) {
  return (
    <details className="run-details">
      <summary>Inspect loss history</summary>
      <div className="structure-scroll">
        <table aria-label="Loss history">
          <thead>
            <tr>
              <th>Epoch</th>
              <th>Train</th>
              <th>Validation</th>
            </tr>
          </thead>
          <tbody>
            {report.history.map((r) => (
              <tr key={r.epoch}>
                <th scope="row">
                  {r.epoch}
                  {r.epoch === report.best_epoch ? " (selected)" : ""}
                </th>
                <td>{r.train.toFixed(6)}</td>
                <td>{r.validation.toFixed(6)}</td>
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
        <strong>{label} completed</strong> · {graph.name} ·{" "}
        {request.source.protocol} · {request.device.toUpperCase()} · Split seed{" "}
        {request.source.seed} · Weight seed {request.seed} · {request.hidden}{" "}
        hidden channels · Rate {request.learning_rate} · {request.epochs} epochs
      </p>
      <div className="training-summary">
        <LossCurve report={report} />
        <div>
          <div
            className="button-pair"
            role="group"
            aria-label="Classifier evaluation"
          >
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
          <p>
            Use validation to compare. Reserve test scores for the final model.
            Results describe one split and initialization.
          </p>
          <div className="structure-scroll">
            <table aria-label={part + " model comparison"}>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Nodes</th>
                  <th>Accuracy</th>
                  <th>Macro F1</th>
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
        <table aria-label={part + " confusion matrix"}>
          <caption>
            {label} confusion matrix · {part} · rows are actual classes, columns
            are predictions
          </caption>
          <thead>
            <tr>
              <th>Actual</th>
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
        <summary>Inspect {part} predictions</summary>
        <p>
          Confidence is the largest softmax score. It may be poorly calibrated.
        </p>
        <div className="structure-scroll">
          <table aria-label="Classifier predictions">
            <thead>
              <tr>
                <th>ID</th>
                <th>Actual</th>
                <th>Prediction</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {cases.map(({ id, attributes: a }) => (
                <tr key={id}>
                  <th scope="row">{id}</th>
                  <td>{a.target}</td>
                  <td>
                    {a.prediction}
                    {a.prediction !== a.target ? " (miss)" : ""}
                  </td>
                  <td>{(100 * Number(a.confidence)).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <LossHistory report={report} />
      <p className="inspector-hint">
        {graph.attributes.credit} · {graph.attributes.license}. The lowest
        validation loss selects the checkpoint. JSON includes its numeric
        weights and both holdouts. The graph includes both sets of predictions
        and original labels.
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
          Download checkpoint and scores
        </button>
        <button type="button" onClick={onUse}>
          Use prediction graph
        </button>
      </div>
    </>
  );
}
