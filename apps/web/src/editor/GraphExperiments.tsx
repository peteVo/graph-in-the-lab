import type {
  ExperimentEntry,
  ExperimentRecord,
  ExperimentPreview,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  recentExperiments,
  getExperiment,
  previewExperiment,
  createExperiment,
  controlExperiment,
  type RunAction,
} from "./api";
import { readDesign, families, strategies } from "./experimentDesign";
import ExperimentStatistics from "./ExperimentStatistics";
import ExperimentForm from "./ExperimentForm";

function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The experiment request failed.";
}

function History({
  select,
  selected,
  busy,
}: {
  select: (id: string) => void;
  selected: ExperimentRecord | null;
  busy: boolean;
}) {
  const [page, setPage] = useState<ExperimentEntry[]>([]);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const size = 6;
  useEffect(() => {
    const request = new AbortController();
    let timer: number | undefined;
    async function refresh() {
      try {
        const entries = await recentExperiments(
          offset,
          size + 1,
          request.signal,
        );
        if (request.signal.aborted) return;
        setPage(entries);
        setError("");
        if (entries.some((e) => e.active))
          timer = window.setTimeout(() => void refresh(), 1000);
      } catch (reason) {
        if (!request.signal.aborted) setError(message(reason));
      }
    }
    void refresh();
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [offset, selected?.id, busy]);
  return (
    <section className="run-history">
      {error && <p role="alert">{error}</p>}
      {!page.length && !error && (
        <p className="inspector-hint">
          Preview a design and queue it to save your first experiment.
        </p>
      )}
      <ul className="graph-list">
        {page.slice(0, size).map((saved) => {
          const entry =
            selected?.id === saved.id
              ? {
                  ...saved,
                  completed: selected.results.filter(
                    (r) => r.status === "completed",
                  ).length,
                  active: selected.results.filter(
                    (r) => r.status === "queued" || r.status === "running",
                  ).length,
                  paused: selected.results.filter((r) => r.status === "paused")
                    .length,
                }
              : saved;
          return (
            <li key={entry.id}>
              <button
                type="button"
                className="library-graph"
                aria-current={entry.id === selected?.id}
                disabled={busy}
                onClick={() => select(entry.id)}
              >
                <span>{entry.name}</span>
                <small>
                  {entry.completed}/{entry.total} complete
                  {entry.active > 0 && " · Active"}
                  {entry.paused > 0 && " · Paused"}
                  {entry.completed + entry.active + entry.paused <
                    entry.total && " · Incomplete"}
                </small>
                <small>{new Date(entry.created_at).toLocaleString()}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {(offset > 0 || page.length > size) && (
        <div className="button-pair">
          <button
            type="button"
            disabled={!offset}
            onClick={() => setOffset(offset - size)}
          >
            Newer
          </button>
          <button
            type="button"
            disabled={page.length <= size}
            onClick={() => setOffset(offset + size)}
          >
            Older
          </button>
        </div>
      )}
      <h3>Local queue</h3>
      <p className="inspector-hint">
        One run at a time. Each experiment allows up to 32 runs, 2,000
        transitions and 100,000 node snapshots.
      </p>
      <h3>Network settings</h3>
      <p className="inspector-hint">
        Erdős–Rényi uses twice as many edges as nodes. Watts–Strogatz uses four
        neighbors and 0.2 rewiring. Barabási–Albert adds two links per new node.
        Edge counts can differ.
      </p>
    </section>
  );
}

function RunTable({
  preview,
  record,
  open,
  busy,
}: {
  preview: ExperimentPreview;
  record: ExperimentRecord | null;
  open: (id: string) => void;
  busy: boolean;
}) {
  const { design, runs } = preview.plan;
  const sir = design.sweep.model === "sir";
  return (
    <>
      <div className="structure-scroll experiment-table">
        <table aria-label="Experiment runs">
          <thead>
            <tr>
              <th>Family</th>
              <th>Strategy</th>
              <th>{sir ? "Vaccinated" : "Removed"}</th>
              {sir && <th>Probability</th>}
              <th>Repeat</th>
              {record ? (
                <>
                  <th>Status</th>
                  <th>{sir ? "Ever infectious" : "Largest share"}</th>
                  <th>Run</th>
                </>
              ) : (
                <>
                  <th>Graph seed</th>
                  <th>Process seed</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {runs.map((job, i) => {
              const result = record?.results[i];
              return (
                <tr key={i}>
                  <th scope="row">{families[job.cell.family]}</th>
                  <td>{strategies[job.cell.strategy]}</td>
                  <td>{job.cell.count}</td>
                  {sir && <td>{job.cell.probability}</td>}
                  <td>{job.repetition}</td>
                  {result ? (
                    <>
                      <td>
                        {result.status}
                        {result.issue && " · " + result.issue}
                      </td>
                      <td>
                        {result.endpoint === null
                          ? "—"
                          : Number(result.endpoint.toFixed(4))}
                      </td>
                      <td>
                        <button
                          type="button"
                          aria-label={`Replay run ${i + 1}`}
                          disabled={busy}
                          onClick={() => open(result.id)}
                        >
                          Replay
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{job.graph_seed}</td>
                      <td>{job.process_seed}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="run-details">
        <summary>Plan and reproducibility</summary>
        <p>Plan SHA-256 · {preview.plan_sha256}</p>
        <p>
          Design {preview.plan.design_version} · Python{" "}
          {runs[0].manifest.python_version} · NetworkX{" "}
          {runs[0].manifest.networkx_version} · Engine{" "}
          {runs[0].manifest.engine_version}
        </p>
        <pre>{JSON.stringify(design, null, 2)}</pre>
        {record &&
          record.results.map((result, i) => (
            <p key={result.id}>
              Run {i + 1} · graph seed {runs[i].graph_seed} · process seed{" "}
              {runs[i].process_seed} · output SHA-256 {result.output_sha256}
            </p>
          ))}
      </details>
    </>
  );
}

export default function GraphExperiments({
  details,
  open,
  opening,
  record,
  setRecord,
}: {
  details: HTMLElement | null;
  open: (id: string) => void;
  opening: boolean;
  record: ExperimentRecord | null;
  setRecord: (record: ExperimentRecord | null) => void;
}) {
  const [showReport, setShowReport] = useState(false);
  const [draft, setDraft] = useState<ExperimentPreview | null>(null);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const controller = useRef<AbortController | null>(null);
  const preview = record ?? draft;
  const active = record?.results.some(
    (r) => r.status === "running" || r.status === "queued",
  );
  const resumable = record?.results.some((r) => r.status === "paused");
  const completed = record?.results.filter(
    (r) => r.status === "completed",
  ).length;
  const steps = record?.results.reduce((n, r) => n + r.completed_steps, 0);
  const disabled = busy || opening;
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!record || busy || (!active && !resumable)) return;
    const request = new AbortController();
    const timer = window.setTimeout(
      () => {
        void getExperiment(record.id, request.signal)
          .then((result) => {
            if (!request.signal.aborted) setRecord(result);
          })
          .catch((error: unknown) => {
            if (!request.signal.aborted) setIssue(message(error));
          });
      },
      active ? 500 : 2000,
    );
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [record, setRecord, busy, active, resumable]);

  async function perform(
    task: (
      signal: AbortSignal,
    ) => Promise<ExperimentPreview | ExperimentRecord>,
  ) {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setIssue("");
    setBusy(true);
    try {
      const result = await task(request.signal);
      if (!request.signal.aborted) {
        if ("results" in result) {
          setRecord(result);
          setShowReport(false);
          setPaused(false);
          setDraft(null);
        } else setDraft(result);
      }
    } catch (reason) {
      if (!request.signal.aborted) setIssue(message(reason));
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  function control(action: RunAction) {
    if (record)
      void perform((signal) => controlExperiment(record.id, action, signal));
  }
  return (
    <div className="experiment">
      {details &&
        createPortal(
          <History
            key={record?.id ?? "design"}
            busy={disabled}
            selected={record}
            select={(id) => void perform((signal) => getExperiment(id, signal))}
          />,
          details,
        )}
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {!record && (
        <div hidden={!!draft}>
          <ExperimentForm
            busy={disabled}
            submit={(fields) =>
              void perform((signal) =>
                previewExperiment(readDesign(fields), signal),
              )
            }
          />
        </div>
      )}
      {preview && (
        <>
          <header className="project-header">
            <h3>{preview.plan.design.name}</h3>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setRecord(null);
                setDraft(null);
                setIssue("");
                setPaused(false);
              }}
            >
              {record ? "New design" : "Edit design"}
            </button>
          </header>
          <p>
            {preview.plan.design.nodes} nodes ·{" "}
            {preview.plan.runs.length / preview.plan.design.repetitions} cells ×{" "}
            {preview.plan.design.repetitions} repetitions ·{" "}
            {preview.plan.design.pairing} · master seed{" "}
            {preview.plan.design.master_seed}
          </p>
          {record ? (
            <div className="run-progress">
              <span role="status">
                {completed} of {record.results.length} complete · {steps} of{" "}
                {record.plan.transitions} transitions
              </span>
              <progress
                aria-label="Experiment progress"
                value={steps}
                max={record.plan.transitions}
              />
              {active && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("pause")}
                >
                  Pause batch
                </button>
              )}
              {resumable && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("resume")}
                >
                  Resume batch
                </button>
              )}
              {(active || resumable) && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("cancel")}
                >
                  Cancel unfinished
                </button>
              )}
            </div>
          ) : (
            <p>
              {preview.plan.runs.length} runs · {preview.plan.transitions}{" "}
              transitions · {preview.plan.node_snapshots.toLocaleString()} node
              snapshots
            </p>
          )}
          {!active && !resumable && (
            <div className="button-pair">
              <label className="start-paused">
                <input
                  type="checkbox"
                  checked={paused}
                  onChange={(e) => setPaused(e.target.checked)}
                />
                Start paused
              </label>
              <button
                type="button"
                className="primary"
                disabled={disabled}
                onClick={() =>
                  void perform((signal) =>
                    createExperiment(
                      {
                        design: preview.plan.design,
                        expected_sha256: preview.plan_sha256,
                        start_paused: paused,
                      },
                      signal,
                    ),
                  )
                }
              >
                {record ? "Rerun plan" : "Queue experiment"}
              </button>
            </div>
          )}
          <p className="inspector-hint">
            {preview.plan.design.sweep.model === "sir"
              ? "Fraction ever infectious in this classroom model. No clinical interpretation."
              : "Largest share is the fraction of all original nodes still in the largest connected group after removal. A larger value means more nodes stayed connected."}{" "}
            {record && "Only completed runs have endpoints."}
          </p>
          {record && completed === record.results.length && (
            <>
              <button
                type="button"
                aria-expanded={showReport}
                onClick={() => setShowReport(!showReport)}
              >
                {showReport ? "Show runs" : "Compare results"}
              </button>
              {showReport && (
                <ExperimentStatistics key={record.id} record={record} />
              )}
            </>
          )}
          {(!showReport || !record) && (
            <RunTable
              preview={preview}
              record={record}
              busy={disabled}
              open={open}
            />
          )}
        </>
      )}
    </div>
  );
}
