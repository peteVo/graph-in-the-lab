import NestedExperiment from "./NestedExperiment";
import { nestedMessages } from "./nestedMessages";
import type { Graph } from "./graph";
import FailureStudy from "./FailureStudy";
import { failureMessages } from "./failureMessages";
import type {
  ProjectDetails,
  SimulationGraphRef,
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
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";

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
  const { t, number, locale } = useMessages(simulationMessages);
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
      {error && <p role="alert">{t(error)}</p>}
      {!page.length && !error && (
        <p className="inspector-hint">
          {t("Preview a design and queue it to save your first experiment.")}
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
                  {number(entry.completed)}/{number(entry.total)}{" "}
                  {t("complete")}
                  {entry.active > 0 && t(" · Active")}
                  {entry.paused > 0 && t(" · Paused")}
                  {entry.completed + entry.active + entry.paused <
                    entry.total && t(" · Incomplete")}
                </small>
                <small>
                  {new Date(entry.created_at).toLocaleString(locale)}
                </small>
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
            {t("Newer")}
          </button>
          <button
            type="button"
            disabled={page.length <= size}
            onClick={() => setOffset(offset + size)}
          >
            {t("Older")}
          </button>
        </div>
      )}
      <h3>{t("Local queue")}</h3>
      <p className="inspector-hint">
        {t(
          "One run at a time. Each experiment allows up to 32 runs, 2,000 transitions and 100,000 node snapshots.",
        )}
      </p>
      <h3>{t("Network settings")}</h3>
      <p className="inspector-hint">
        {t(
          "Erdős–Rényi uses twice as many edges as nodes. Watts–Strogatz uses four neighbors and 0.2 rewiring. Barabási–Albert adds two links per new node. Edge counts can differ.",
        )}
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
  const { t, number } = useMessages(simulationMessages);
  const { design, runs } = preview.plan;
  const sir = design.sweep.model === "sir";
  return (
    <>
      <div className="structure-scroll experiment-table">
        <table aria-label={t("Experiment runs")}>
          <thead>
            <tr>
              <th>{t("Family")}</th>
              <th>{t("Strategy")}</th>
              <th>{t(sir ? "Vaccinated" : "Removed")}</th>
              {sir && <th>{t("Probability")}</th>}
              <th>{t("Repeat")}</th>
              {record ? (
                <>
                  <th>{t("Status")}</th>
                  <th>{t(sir ? "Ever infectious" : "Largest share")}</th>
                  <th>{t("Run")}</th>
                </>
              ) : (
                <>
                  <th>{t("Graph seed")}</th>
                  <th>{t("Process seed")}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {runs.map((job, i) => {
              const result = record?.results[i];
              return (
                <tr key={i}>
                  <th scope="row">{t(families[job.cell.family])}</th>
                  <td>{t(strategies[job.cell.strategy])}</td>
                  <td>{number(job.cell.count)}</td>
                  {sir && (
                    <td>
                      {job.cell.probability === null
                        ? "—"
                        : number(job.cell.probability)}
                    </td>
                  )}
                  <td>{number(job.repetition)}</td>
                  {result ? (
                    <>
                      <td>
                        {t(result.status)}
                        {result.issue && " · " + t(result.issue)}
                      </td>
                      <td>
                        {result.endpoint === null
                          ? "—"
                          : number(Number(result.endpoint.toFixed(4)))}
                      </td>
                      <td>
                        <button
                          type="button"
                          aria-label={t("Replay run {index}", {
                            index: number(i + 1),
                          })}
                          disabled={busy}
                          onClick={() => open(result.id)}
                        >
                          {t("Replay")}
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{number(job.graph_seed)}</td>
                      <td>{number(job.process_seed)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="run-details">
        <summary>{t("Plan and reproducibility")}</summary>
        <p>{t("Plan SHA-256 · {hash}", { hash: preview.plan_sha256 })}</p>
        <p>
          {t("Design {design} · Python ", {
            design: preview.plan.design_version,
          })}
          {runs[0].manifest.python_version} · {t("NetworkX")}{" "}
          {runs[0].manifest.networkx_version} · {t("Engine")}{" "}
          {runs[0].manifest.engine_version}
        </p>
        <pre>{JSON.stringify(design, null, 2)}</pre>
        {record &&
          record.results.map((result, i) => (
            <p key={result.id}>
              {t(
                "Run {index} · graph seed {graph} · process seed {process} · output SHA-256 {hash}",
                {
                  index: number(i + 1),
                  graph: number(runs[i].graph_seed),
                  process: number(runs[i].process_seed),
                  hash: result.output_sha256,
                },
              )}
            </p>
          ))}
      </details>
    </>
  );
}

export default function GraphExperiments({
  project,
  projects,
  onBranch,
  details,
  open,
  opening,
  record,
  setRecord,
}: {
  project: SimulationGraphRef | null;
  projects: ProjectDetails[];
  onBranch: (graph: Graph) => void;
  details: HTMLElement | null;
  open: (id: string) => void;
  opening: boolean;
  record: ExperimentRecord | null;
  setRecord: (record: ExperimentRecord | null) => void;
}) {
  const { t, number } = useMessages(simulationMessages);
  const { t: label } = useMessages(failureMessages);
  const { t: nestedLabel } = useMessages(nestedMessages);
  const [mode, setMode] = useState<"generated" | "saved" | "nested">(
    "generated",
  );
  const saved = mode === "saved";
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
          saved ? (
            <div className="run-history">
              <p className="inspector-hint">
                {label(
                  "Downloads include only the selected revisions and the comparison. Save the JSON file to reopen it later.",
                )}
              </p>
              <h3>{label("Read the results")}</h3>
              <p>
                {label(
                  "A reachable pair consists of two distinct nodes joined by a path. Each pair counts once. Isolated nodes each form a component.",
                )}
              </p>
            </div>
          ) : (
            <History
              key={record?.id ?? "design"}
              busy={disabled}
              selected={record}
              select={(id) => {
                setMode("generated");
                void perform((signal) => getExperiment(id, signal));
              }}
            />
          ),
          details,
        )}
      {issue && (
        <p role="alert" className="graph-issue">
          {t(issue)}
        </p>
      )}
      {!record && (
        <>
          {!draft && (
            <div
              className="button-pair file-options"
              role="group"
              aria-label={label("Experiment input")}
            >
              <button
                type="button"
                disabled={disabled}
                aria-pressed={mode === "generated"}
                onClick={() => setMode("generated")}
              >
                {label("Generated networks")}
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={saved}
                onClick={() => setMode("saved")}
              >
                {label("Saved networks")}
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={mode === "nested"}
                onClick={() => setMode("nested")}
              >
                {nestedLabel("Nested repetitions")}
              </button>
            </div>
          )}
          {saved && (
            <FailureStudy
              onBranch={onBranch}
              key={project?.id ?? "library"}
              project={project}
              projects={projects}
            />
          )}
          {mode === "nested" && <NestedExperiment />}
          <div hidden={!!draft || mode !== "generated"}>
            <ExperimentForm
              busy={disabled}
              submit={(fields) =>
                void perform((signal) =>
                  previewExperiment(readDesign(fields), signal),
                )
              }
            />
          </div>
        </>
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
              {t(record ? "New design" : "Edit design")}
            </button>
          </header>
          <p>
            {number(preview.plan.design.nodes)} {t("nodes")} ·{" "}
            {number(preview.plan.runs.length / preview.plan.design.repetitions)}{" "}
            {t("cells")} × {number(preview.plan.design.repetitions)}{" "}
            {t("repetitions")} · {t(preview.plan.design.pairing)} ·{" "}
            {t("Master seed")} {number(preview.plan.design.master_seed)}
          </p>
          {record ? (
            <div className="run-progress">
              <span role="status">
                {number(completed ?? 0)} {t("of")}{" "}
                {number(record.results.length)} {t("complete")} ·{" "}
                {number(steps ?? 0)} {t("of")} {number(record.plan.transitions)}{" "}
                {t("transitions")}
              </span>
              <progress
                aria-label={t("Experiment progress")}
                value={steps}
                max={record.plan.transitions}
              />
              {active && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("pause")}
                >
                  {t("Pause batch")}
                </button>
              )}
              {resumable && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("resume")}
                >
                  {t("Resume batch")}
                </button>
              )}
              {(active || resumable) && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => control("cancel")}
                >
                  {t("Cancel unfinished")}
                </button>
              )}
            </div>
          ) : (
            <p>
              {number(preview.plan.runs.length)} {t("runs")} ·{" "}
              {number(preview.plan.transitions)} {t("transitions")} ·{" "}
              {number(preview.plan.node_snapshots)} {t("node snapshots")}
            </p>
          )}
          {!active && !resumable && (
            <div className="button-pair">
              <span className="active-input">
                {label("Generated networks")} ·{" "}
                {preview.plan.design.families
                  .map((f) => t(families[f]))
                  .join(", ")}{" "}
                · {preview.plan.design.nodes} {t("Nodes per graph")}
              </span>
              <label className="start-paused">
                <input
                  type="checkbox"
                  checked={paused}
                  onChange={(e) => setPaused(e.target.checked)}
                />
                {t("Start paused")}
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
                {t(record ? "Rerun plan" : "Queue experiment")}
              </button>
            </div>
          )}
          <p className="inspector-hint">
            {preview.plan.design.sweep.model === "sir"
              ? t(
                  "Fraction ever infectious in this classroom model. No clinical interpretation.",
                )
              : t(
                  "Largest share is the fraction of all original nodes still in the largest connected group after removal. A larger value means more nodes stayed connected.",
                )}{" "}
            {record && t("Only completed runs have endpoints.")}
          </p>
          {record && completed === record.results.length && (
            <>
              <button
                type="button"
                aria-expanded={showReport}
                onClick={() => setShowReport(!showReport)}
              >
                {t(showReport ? "Show runs" : "Compare results")}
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
