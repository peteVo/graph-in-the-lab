import { ActiveInput } from "./GraphReadiness";
import type {
  ExperimentRecord,
  ProjectDetails,
  SimulationFrame,
  SimulationGraphRef,
  SimulationRequest,
  SimulationRun,
  SimulationSummary,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  controlSimulation,
  createSimulation,
  getSimulation,
  getExperiment,
  recentSimulations,
  simulationFrames,
  simulationStatus,
  type RunAction,
} from "./api";
import {
  CompartmentControls,
  CompartmentReport,
  compartmentInput,
} from "./CompartmentControls";
import {
  DiffusionControls,
  DiffusionReport,
  diffusionInput,
  diffusionModels,
  isDiffusion,
} from "./DiffusionControls";
import type { CanvasTheme } from "./useWorkbenchTheme";
import GraphExperiments from "./GraphExperiments";
import type { Graph } from "./graph";
import {
  RobustnessControls,
  RobustnessReport,
  robustnessInput,
} from "./RobustnessControls";
import { remainingGraph, type SimulationReplay } from "./simulationReplay";
import { useMessages } from "../locale";
import simulationMessages from "./simulationMessages";

type Model = NonNullable<SimulationRequest["settings"]["process"]["model"]>;
const models: Record<Model, string> = {
  token_walk: "Token walk",
  si: "SI",
  sis: "SIS",
  sir: "SIR",
  seir: "SEIR",
  ...diffusionModels,
  robustness: "Robustness",
};

type ReplayProps = {
  theme: CanvasTheme;
  onReplay: (value: SimulationReplay | null) => void;
  details: HTMLElement | null;
};

function message(reason: unknown) {
  return reason instanceof Error
    ? reason.message
    : "The simulation request failed.";
}

function active(run: SimulationSummary) {
  return run.status === "queued" || run.status === "running";
}

function RunHistory({
  open,
  disabled,
}: {
  open: (id: string) => void;
  disabled: boolean;
}) {
  const { t, number, locale } = useMessages(simulationMessages);
  const pageSize = 6;
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<SimulationSummary[]>([]);
  const [issue, setIssue] = useState("");
  useEffect(() => {
    const request = new AbortController();
    let timer: number | undefined;
    async function load() {
      try {
        const results = await recentSimulations(
          offset,
          pageSize + 1,
          request.signal,
        );
        if (request.signal.aborted) return;
        setPage(results);
        setIssue("");
        if (results.some(active))
          timer = window.setTimeout(() => void load(), 1000);
      } catch (error) {
        if (!request.signal.aborted) setIssue(message(error));
      }
    }
    void load();
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [offset]);
  return (
    <section className="run-history" aria-labelledby="history-heading">
      <h3 id="history-heading">{t("Saved runs")}</h3>
      {issue && <p role="alert">{t(issue)}</p>}
      {!page.length && !issue && (
        <p className="inspector-hint">
          {t("Runs from all graphs appear here.")}
        </p>
      )}
      <ul className="graph-list">
        {page.slice(0, pageSize).map((run) => (
          <li key={run.id}>
            <button
              type="button"
              className="library-graph"
              disabled={disabled}
              onClick={() => open(run.id)}
            >
              <span>
                {run.manifest.graph_name} ·{" "}
                {t(models[run.manifest.settings.process.model])}
              </span>
              <small>
                {t("Seed {seed} · {status}", {
                  seed: number(run.manifest.settings.seed),
                  status: t(run.status),
                })}
              </small>
              <small>{new Date(run.created_at).toLocaleString(locale)}</small>
            </button>
          </li>
        ))}
      </ul>
      {(offset > 0 || page.length > pageSize) && (
        <div className="button-pair">
          <button
            type="button"
            disabled={!offset}
            onClick={() => setOffset(offset - pageSize)}
          >
            {t("Newer")}
          </button>
          <button
            type="button"
            disabled={page.length <= pageSize}
            onClick={() => setOffset(offset + pageSize)}
          >
            {t("Older")}
          </button>
        </div>
      )}
    </section>
  );
}

function RunDetails({
  run,
  frame,
  frames,
  theme,
}: {
  frames: SimulationFrame[];
  theme: CanvasTheme;
  run: SimulationSummary;
  frame: SimulationFrame | undefined;
}) {
  const { t, number } = useMessages(simulationMessages);
  const { manifest } = run;
  const { process, seed, mode } = manifest.settings;
  return (
    <div className="run-details">
      <p>
        {manifest.project
          ? t("Revision {revision}", {
              revision: number(manifest.project.revision),
            })
          : t("Draft snapshot")}{" "}
        · {t("Seed")} {number(seed)}
      </p>
      {process.model === "token_walk" ? (
        <>
          {" "}
          <p>
            {number(process.tokens)}{" "}
            {t("tokens from {source} · ", { source: process.source })}{" "}
            {t(mode === "step" ? "Synchronous" : "Event driven")}
          </p>
          {frame && (
            <>
              <dl className="analytics-summary" aria-label={t("Frame metrics")}>
                <div>
                  <dt>{t("Model time")}</dt>
                  <dd>{number(frame.time)}</dd>
                </div>
                <div>
                  <dt>{t("Total tokens")}</dt>
                  <dd>{number(frame.metrics.total_tokens)}</dd>
                </div>
                <div>
                  <dt>{t("Occupied nodes")}</dt>
                  <dd>{number(frame.metrics.occupied_nodes)}</dd>
                </div>
                <div>
                  <dt>{t("Moves this step")}</dt>
                  <dd>{number(frame.metrics.moves)}</dd>
                </div>
              </dl>
              <div className="structure-scroll">
                <table aria-label={t("Tokens by node")}>
                  <thead>
                    <tr>
                      <th>{t("Node")}</th>
                      <th>{t("Tokens")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(frame.states).map(([id, state]) => (
                      <tr key={id}>
                        <th scope="row">{id}</th>
                        <td>{number(Number(state.tokens ?? 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : process.model === "robustness" ? (
        frame && (
          <RobustnessReport
            process={process}
            frame={frame}
            frames={frames}
            theme={theme}
          />
        )
      ) : "initial" in process ? (
        frame && <DiffusionReport process={process} frame={frame} />
      ) : (
        frame && (
          <CompartmentReport
            process={process}
            frames={frames}
            frame={frame}
            theme={theme}
          />
        )
      )}
      <details className="structure-section">
        <summary>{t("Run record")}</summary>
        <p>
          {t("Engine")} {manifest.engine_version} · {t("Python")}{" "}
          {manifest.python_version}
          {manifest.networkx_version && (
            <>
              {" "}
              · {t("NetworkX")} {manifest.networkx_version}
            </>
          )}
        </p>
        <p>
          {t("Random stream")}
          <br />
          {manifest.rng_version}
        </p>
        <p>
          {t("Graph SHA-256")}
          <br />
          <code>{manifest.graph_sha256}</code>
        </p>
        <p>
          {t("Parameters SHA-256")}
          <br />
          <code>{manifest.parameters_sha256}</code>
        </p>
        <p>
          {t("Output SHA-256")}
          <br />
          <code>{run.output_sha256}</code>
        </p>
      </details>
    </div>
  );
}

function Playback({
  initial,
  theme,
  details,
  onReplay,
}: ReplayProps & { initial: SimulationRun }) {
  const { t, number } = useMessages(simulationMessages);
  const [run, setRun] = useState<SimulationSummary>(initial);
  const [frames, setFrames] = useState<SimulationFrame[]>([]);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const actionRequest = useRef<AbortController | null>(null);
  const last = frames.length - 1;
  const frame = frames[cursor];

  useEffect(() => {
    const process = initial.manifest.settings.process;
    const graph =
      frame && process.model === "robustness"
        ? remainingGraph(initial.graph, frame, process.target)
        : initial.graph;
    onReplay({ id: initial.id, graph, frame });
  }, [initial, frame, onReplay]);
  useEffect(
    () => () => {
      onReplay(null);
      actionRequest.current?.abort();
    },
    [onReplay],
  );

  useEffect(() => {
    if (pending) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;

    async function read() {
      try {
        const status = await simulationStatus(initial.id, signal);
        if (signal.aborted) return;
        setRun(status);
        if (active(status)) timer = window.setTimeout(() => void read(), 350);
      } catch (error) {
        if (!signal.aborted) setIssue(message(error));
      }
    }
    void read();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [initial.id, pending, refresh]);

  useEffect(() => {
    const next = frames.length;
    if (next > run.completed_steps) return;
    const controller = new AbortController();
    const { signal } = controller;
    void simulationFrames(initial.id, next, signal)
      .then((chunk) => {
        if (signal.aborted) return;
        if (
          !chunk.length ||
          chunk.some((item, index) => item.step !== next + index)
        )
          throw new Error("Missing frame in the saved timeline.");
        setFrames((current) => [...current, ...chunk]);
      })
      .catch((error) => {
        if (!signal.aborted) setIssue(message(error));
      });
    return () => controller.abort();
  }, [initial.id, run.completed_steps, refresh, frames.length]);

  useEffect(() => {
    if (!playing || cursor >= last) return;
    const timer = window.setTimeout(() => {
      setCursor(cursor + 1);
      if (cursor + 1 === last) setPlaying(false);
    }, 500 / speed);
    return () => window.clearTimeout(timer);
  }, [cursor, last, playing, speed]);

  async function act(action: RunAction) {
    const controller = new AbortController();
    actionRequest.current = controller;
    setIssue("");
    setPending(true);
    try {
      const changed = await controlSimulation(
        run.id,
        action,
        controller.signal,
      );
      if (!controller.signal.aborted) setRun(changed);
    } catch (error) {
      if (!controller.signal.aborted) setIssue(message(error));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function seek(value: number) {
    setPlaying(false);
    setCursor(value);
  }

  const limit = run.manifest.settings.transitions;
  return (
    <>
      <div className="run-progress">
        <span role="status">
          {t(run.status)} · {number(run.completed_steps)} {t("of")}{" "}
          {number(limit)} {t("transitions")}
        </span>
        <progress
          aria-label={t("Job progress")}
          max={limit}
          value={run.completed_steps}
        />
        {(active(run) || run.status === "paused") && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                void act(run.status === "paused" ? "resume" : "pause")
              }
            >
              {t(run.status === "paused" ? "Resume job" : "Pause job")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void act("cancel")}
            >
              {t("Cancel job")}
            </button>
          </>
        )}
      </div>
      {run.status === "completed" && run.completed_steps < limit && (
        <p className="analytics-notice">{t("No more events are scheduled.")}</p>
      )}
      {run.issue && <p role="alert">{run.issue}</p>}
      {issue && (
        <p role="alert">
          {t(issue)}{" "}
          <button
            type="button"
            onClick={() => {
              setIssue("");
              setRefresh((value) => value + 1);
            }}
          >
            {t("Reload timeline")}
          </button>
        </p>
      )}
      {frame && (
        <div
          className="trace-controls"
          role="group"
          aria-label={t("Simulation playback")}
        >
          <button
            type="button"
            disabled={last < 1}
            onClick={() => {
              if (cursor === last) setCursor(0);
              setPlaying(!playing);
            }}
          >
            {t(playing ? "Pause replay" : "Play replay")}
          </button>
          <button
            type="button"
            disabled={cursor === 0}
            onClick={() => seek(cursor - 1)}
          >
            {t("Previous step")}
          </button>
          <button
            type="button"
            disabled={cursor >= last}
            onClick={() => seek(cursor + 1)}
          >
            {t("Next step")}
          </button>
          <label className="edit-field trace-seek">
            <span>
              {t("Step {step} of {total}", {
                step: number(cursor),
                total: number(last),
              })}
            </span>
            <input
              aria-label={t("Simulation timeline")}
              type="range"
              min={0}
              max={last}
              value={cursor}
              onChange={(event) => seek(Number(event.currentTarget.value))}
            />
          </label>
          <label className="edit-field">
            <span>{t("Speed")}</span>
            <select
              value={speed}
              onChange={(event) => setSpeed(Number(event.currentTarget.value))}
            >
              {[0.5, 1, 2, 4].map((rate) => (
                <option key={rate} value={rate}>
                  {rate}×
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {details &&
        createPortal(
          <RunDetails run={run} frame={frame} frames={frames} theme={theme} />,
          details,
        )}
    </>
  );
}

export default function GraphSimulation({
  initialId,
  experiments,
  projects,
  onBranch,
  graph,
  theme,
  project,
  details,
  onReplay,
  close,
}: ReplayProps & {
  graph: Graph;
  initialId?: string;
  experiments: boolean;
  projects: ProjectDetails[];
  onBranch: (graph: Graph) => void;
  project: SimulationGraphRef | null;
  close: () => void;
}) {
  const { t } = useMessages(simulationMessages);
  const [record, setRecord] = useState<ExperimentRecord | null>(null);
  const [run, setRun] = useState<SimulationRun | null>(null);
  const [model, setModel] = useState<Model>("token_walk");
  const [mode, setMode] = useState<"step" | "event">("step");
  const [busy, setBusy] = useState(Boolean(initialId));
  const [issue, setIssue] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!initialId) return;
    const controller = new AbortController();
    const load = experiments
      ? getExperiment(initialId, controller.signal).then((result) => {
          if (!controller.signal.aborted) setRecord(result);
        })
      : getSimulation(initialId, controller.signal).then((result) => {
          if (!controller.signal.aborted) setRun(result);
        });
    void load
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setIssue(message(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [initialId, experiments]);

  async function open(input: string | SimulationRequest) {
    setIssue("");
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const result =
        typeof input === "string"
          ? await getSimulation(input, controller.signal)
          : await createSimulation(input, controller.signal);
      if (!controller.signal.aborted) setRun(result);
    } catch (error) {
      if (!controller.signal.aborted) setIssue(message(error));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const displayed = run?.manifest.settings.process.model ?? model;
  const supported =
    graph.nodes.length > 0 &&
    graph.nodes.length <= 500 &&
    graph.edges.length <= 4000;
  return (
    <section
      className="simulation-panel"
      id="graph-simulation"
      aria-labelledby="simulation-title"
    >
      <header className="project-header">
        <h3 id="simulation-title">
          {experiments && !run
            ? t("Experiment designer")
            : t(models[displayed])}
        </h3>
        <div className="button-pair">
          {run && (
            <button type="button" onClick={() => setRun(null)}>
              {t(experiments ? "Back to experiment" : "Back to setup")}
            </button>
          )}
          <button type="button" onClick={close}>
            {t(experiments ? "Close experiments" : "Close simulation")}
          </button>
        </div>
      </header>
      {["si", "sis", "sir", "seir"].includes(displayed) && (
        <p className="analytics-notice">
          {t(
            "Synthetic classroom model · One step is one model tick. Probabilities are illustrative, with no clinical interpretation.",
          )}
        </p>
      )}
      {run ? (
        <Playback
          theme={theme}
          initial={run}
          details={details}
          onReplay={onReplay}
        />
      ) : experiments ? (
        <GraphExperiments
          onBranch={onBranch}
          project={project}
          projects={projects}
          record={record}
          setRecord={setRecord}
          details={details}
          opening={busy}
          open={(id) => void open(id)}
        />
      ) : (
        <>
          {!supported && (
            <p className="analytics-notice">
              {t(
                "Use a graph with 1–500 nodes and at most 4,000 edges, or reopen a saved run.",
              )}
            </p>
          )}
          {supported && (
            <>
              <form
                className="analytics-controls"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const process =
                    model === "robustness"
                      ? robustnessInput(fields)
                      : isDiffusion(model)
                        ? diffusionInput(model, fields)
                        : model !== "token_walk"
                          ? compartmentInput(model, fields)
                          : {
                              model: "token_walk" as const,
                              source: String(fields.get("source")),
                              tokens: Number(fields.get("tokens")),
                            };
                  void open({
                    ...(project ? { project } : { graph }),
                    start_paused: fields.has("paused"),
                    settings: {
                      mode: model === "token_walk" ? mode : "step",
                      transitions:
                        process.model === "robustness"
                          ? process.removals *
                            (process.recovery === "none" ? 1 : 2)
                          : Number(fields.get("transitions")),
                      seed: Number(fields.get("seed")),
                      process,
                    },
                  });
                }}
              >
                <label className="edit-field">
                  <span>{t("Model")}</span>
                  <select
                    value={model}
                    onChange={(event) =>
                      setModel(event.currentTarget.value as Model)
                    }
                  >
                    {Object.entries(models).map(([key, name]) => (
                      <option key={key} value={key}>
                        {t(name)}
                      </option>
                    ))}
                  </select>
                </label>
                {model === "token_walk" ? (
                  <>
                    <label className="edit-field">
                      <span>{t("Update rule")}</span>
                      <select
                        value={mode}
                        onChange={(event) =>
                          setMode(
                            event.currentTarget.value === "step"
                              ? "step"
                              : "event",
                          )
                        }
                      >
                        <option value="step">{t("Synchronous")}</option>
                        <option value="event">{t("Event driven")}</option>
                      </select>
                    </label>
                    <label className="edit-field">
                      <span>{t("Source node")}</span>
                      <select name="source" required>
                        {graph.nodes.map(({ id, label }) => (
                          <option key={id} value={id}>
                            {label ? `${label} (${id})` : id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="edit-field">
                      <span>{t("Tokens")}</span>
                      <input
                        type="number"
                        name="tokens"
                        required
                        min={1}
                        max={10000}
                        defaultValue={10}
                      />
                    </label>
                  </>
                ) : model === "robustness" ? (
                  <RobustnessControls graph={graph} />
                ) : isDiffusion(model) ? (
                  <DiffusionControls model={model} graph={graph} />
                ) : (
                  <CompartmentControls model={model} graph={graph} />
                )}
                {model !== "robustness" && (
                  <label className="edit-field">
                    <span>{t("Transitions")}</span>
                    <input
                      type="number"
                      name="transitions"
                      required
                      min={1}
                      max={Math.min(
                        1000,
                        Math.floor(200000 / graph.nodes.length) - 1,
                      )}
                      defaultValue={100}
                    />
                  </label>
                )}
                <label className="edit-field">
                  <span>{t("Seed")}</span>
                  <input
                    type="number"
                    name="seed"
                    required
                    min={0}
                    max={2147483647}
                    defaultValue={1}
                  />
                </label>
                <label className="start-paused">
                  <input name="paused" type="checkbox" /> {t("Start paused")}
                </label>
                <ActiveInput graph={graph} revision={project?.revision} />
                <button type="submit" className="primary" disabled={busy}>
                  {t("Run simulation")}
                </button>
              </form>
              {model === "token_walk" && (
                <p className="analytics-notice">
                  {mode === "step"
                    ? t(
                        "Each occupied node with an outgoing link sends one token per tick.",
                      )
                    : t(
                        "One randomly chosen eligible node sends a token per event. The run ends when no moves remain.",
                      )}{" "}
                  {t("Neighbors have equal chances. Edge weights are ignored.")}
                </p>
              )}
            </>
          )}
          {details &&
            createPortal(
              <RunHistory disabled={busy} open={(id) => void open(id)} />,
              details,
            )}
        </>
      )}
      {issue && (
        <p role="alert" className="graph-issue">
          {t(issue)}
        </p>
      )}
    </section>
  );
}
