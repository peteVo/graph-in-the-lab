import { useEffect, useEffectEvent, useState } from "react";
import type {
  TrainingJob,
  StartTrainingData,
  TaskRequest,
  MlPackages,
} from "@graph-in-the-lab/contracts";
import {
  currentTraining,
  startTraining,
  cancelTraining,
  graphLearningPackages,
} from "./api";
import type { ModelPanelProps } from "./useModelPreview";
import DatasetFields, { type DatasetForm } from "./DatasetFields";
import TaskResults from "./TaskResults";
import TrainingResults from "./TrainingResults";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

export default function TrainingPanel({
  onPreview,
  onUse,
  source,
  onChange,
}: ModelPanelProps & {
  source: DatasetForm;
  onChange: (source: DatasetForm) => void;
}) {
  const { t, number } = useMessages(scienceMessages);
  const [task, setTask] = useState<"nodes" | TaskRequest["model"]>("nodes");
  const nodes = task === "nodes";
  const [packages, setPackages] = useState<MlPackages | null>(null);
  const [job, setJob] = useState<TrainingJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [refresh, setRefresh] = useState(0);
  const running = job?.status === "running";
  const report = job?.report;
  const preview = useEffectEvent(onPreview);
  useEffect(() => {
    if (!report || "graph" in report) preview(report?.graph ?? null);
  }, [report]);

  useEffect(() => {
    if (busy) return;
    const request = new AbortController();
    const { signal } = request;
    let timer: number | undefined;
    async function check() {
      try {
        const latest = await currentTraining(signal);
        if (signal.aborted) return;
        setJob(latest);
        if (latest?.status === "running")
          timer = window.setTimeout(() => void check(), 400);
      } catch (error) {
        if (!signal.aborted) setIssue(String(error));
      }
    }
    void check();
    if (!packages)
      void graphLearningPackages(signal)
        .then((info) => {
          if (!signal.aborted) setPackages(info);
        })
        .catch((error) => {
          if (!signal.aborted) setIssue(String(error));
        });
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [busy, refresh, packages]);

  async function update(action: () => Promise<TrainingJob>) {
    setBusy(true);
    setIssue("");
    try {
      setJob(await action());
    } catch (error) {
      setIssue(
        error instanceof Error
          ? error.message
          : t("Could not change training status."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {packages?.torch && packages.pyg ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const body: StartTrainingData["body"] =
              task !== "nodes"
                ? {
                    model: task,
                    dataset:
                      task === "graph_classifier"
                        ? null
                        : fields.get("network") === "cross_group"
                          ? "cross_group"
                          : "clustered",
                    split_seed: Number(fields.get("split")),
                    seed: Number(fields.get("weights")),
                    epochs: Number(fields.get("epochs")),
                  }
                : {
                    source: { ...source, seed: Number(source.seed) },
                    model: fields.get("model") === "sage" ? "sage" : "gcn",
                    device: fields.get("device") === "cuda" ? "cuda" : "cpu",
                    epochs: Number(fields.get("epochs")),
                    hidden: Number(fields.get("hidden")),
                    seed: Number(fields.get("weights")),
                    learning_rate: Number(fields.get("rate")),
                  };
            void update(() => startTraining(body));
          }}
        >
          <fieldset
            className="analytics-controls training-controls"
            disabled={running || busy}
          >
            <legend>{t("New training run")}</legend>
            <label className="edit-field">
              {t("Prediction task")}
              <select
                value={task}
                onChange={(event) => setTask(event.target.value as typeof task)}
              >
                <option value="nodes">{t("Node classification")}</option>
                <option value="autoencoder">{t("Link prediction")}</option>
                <option value="graph_classifier">
                  {t("Graph classification")}
                </option>
              </select>
            </label>
            {!nodes && (
              <>
                {task === "autoencoder" && (
                  <label className="edit-field">
                    {t("Network")}
                    <select name="network">
                      <option value="clustered">{t("Clustered blocks")}</option>
                      <option value="cross_group">
                        {t("Cross-group blocks")}
                      </option>
                    </select>
                  </label>
                )}
                <label className="edit-field">
                  {t("Split seed")}
                  <input
                    required
                    type="number"
                    name="split"
                    min={0}
                    max={2147483647}
                    defaultValue={7}
                  />
                </label>
              </>
            )}
            {nodes && (
              <>
                <DatasetFields source={source} onChange={onChange} />
                <label className="edit-field">
                  {t("Model")}
                  <select name="model">
                    <option value="gcn">{t("GCN")}</option>
                    <option value="sage">{t("GraphSAGE")}</option>
                  </select>
                </label>
              </>
            )}
            <label className="edit-field">
              {t("Weight seed")}
              <input
                name="weights"
                min={0}
                max={2147483647}
                type="number"
                defaultValue={42}
                required
              />
            </label>
            {nodes && (
              <label className="edit-field">
                {t("Hidden channels")}
                <input
                  name="hidden"
                  min={4}
                  max={64}
                  type="number"
                  defaultValue={16}
                  required
                />
              </label>
            )}
            <label className="edit-field">
              {t("Epochs")}
              <input
                name="epochs"
                min={1}
                max={nodes ? 300 : 150}
                type="number"
                defaultValue={80}
                required
              />
            </label>
            {nodes && (
              <>
                <label className="edit-field">
                  {t("Learning rate")}
                  <input
                    name="rate"
                    min={0.0001}
                    max={0.1}
                    step="any"
                    type="number"
                    defaultValue={0.01}
                    required
                  />
                </label>
                <label className="edit-field">
                  {t("Device")}
                  <select name="device">
                    <option value="cpu">{t("CPU")}</option>
                    <option
                      value="cuda"
                      disabled={packages.torch.includes("+cpu")}
                    >
                      {t("CUDA")}
                    </option>
                  </select>
                </label>
              </>
            )}
            <button type="submit" className="primary">
              {t(
                task === "autoencoder"
                  ? "Train autoencoder"
                  : "Train classifier",
              )}
            </button>
          </fieldset>
          <p className="inspector-hint">
            {task === "autoencoder"
              ? t(
                  "Reconstruct missing edges with a GCN autoencoder. Only training edges carry messages. CPU · rate 0.01.",
                )
              : task === "graph_classifier"
                ? t(
                    "Classify 60 distinct graphs with two GCN layers and mean pooling. The split holds out whole graphs. CPU · rate 0.01.",
                  )
                : source.protocol === "inductive"
                  ? t(
                      "Unseen nodes only receive messages from training neighbors at evaluation.",
                    )
                  : t(
                      "All nodes exchange messages. Only training labels guide the optimizer.",
                    )}{" "}
            {t(
              "The API keeps the latest completed run. Download it before replacing it.",
            )}
          </p>
        </form>
      ) : packages ? (
        <p>
          {t(
            "Neural networks need PyTorch and PyG. Restart the API from the repository with",
          )}{" "}
          <code>
            uv run --locked --extra ml uvicorn backend.app:app --host 127.0.0.1
            --port 8000
          </code>
          {t(". Baselines and embeddings work without them.")}
        </p>
      ) : (
        !issue && <p>{t("Checking installed ML packages…")}</p>
      )}
      {issue && (
        <p role="alert">
          {issue}{" "}
          <button
            type="button"
            onClick={() => {
              setIssue("");
              setRefresh((value) => value + 1);
            }}
          >
            {t("Refresh status")}
          </button>
        </p>
      )}
      {job?.issue && <p role="alert">{job.issue}</p>}
      {job && running && (
        <div className="button-pair">
          <span role="status">
            {job.latest
              ? t("Epoch {current} of {total} · validation loss {loss}", {
                  current: number(job.latest.epoch),
                  total: number(job.request.epochs),
                  loss: number(job.latest.validation, 4),
                })
              : t("Starting {model}…", {
                  model: {
                    sage: "GraphSAGE",
                    gcn: "GCN",
                    autoencoder: "graph autoencoder",
                    graph_classifier: "graph classifier",
                  }[job.request.model],
                })}
          </span>
          <progress
            aria-label={t("Training epochs")}
            max={job.request.epochs}
            value={job.latest?.epoch ?? 0}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void update(() => cancelTraining(job.id))}
          >
            {t("Cancel training")}
          </button>
        </div>
      )}
      {job?.status === "cancelled" && (
        <p role="status">{t("Training cancelled.")}</p>
      )}
      {report &&
        ("result" in report ? (
          <TaskResults
            key={job.id}
            report={report}
            onUse={onUse}
            onPreview={onPreview}
          />
        ) : (
          <TrainingResults key={job.id} report={report} onUse={onUse} />
        ))}
    </>
  );
}
