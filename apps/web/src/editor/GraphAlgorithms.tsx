import type {
  AlgorithmRequest,
  AlgorithmTrace,
} from "@graph-in-the-lab/contracts";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { replayAlgorithm, type AlgorithmFrame } from "./algorithmReplay";
import { computeAlgorithmTrace } from "./api";
import type { Graph } from "./graph";

const methods = {
  bfs: "Breadth-first search",
  dfs: "Depth-first search",
  dijkstra: "Dijkstra",
  bellman_ford: "Bellman–Ford",
  astar: "A* search",
  topological: "Topological sort",
  mst: "Minimum spanning forest",
  maximum_flow: "Maximum flow and minimum cut",
  coloring: "Greedy graph coloring",
} as const;
type Method = AlgorithmRequest["method"];

const comparisons: Record<Method, string> = {
  bfs: "Visits the graph in increasing hop distance.",
  dfs: "Follows each branch before backtracking.",
  dijkstra: "Finds a shortest path using nonnegative costs.",
  bellman_ford: "Accepts signed costs and rejects reachable negative cycles.",
  astar: "Uses a coordinate lower bound when positions are available.",
  topological:
    "Orders a directed acyclic graph so each source precedes its targets.",
  mst: "Connects each undirected component at minimum total cost.",
  maximum_flow: "Treats nonnegative weights on directed edges as capacities.",
  coloring:
    "Assigns different colors to adjacent nodes in an undirected, loop-free graph.",
};

function TraceResult({ trace }: { trace: AlgorithmTrace }) {
  const { result } = trace;
  const assignments = Object.entries(result.colors);
  const flows = Object.entries(result.flows);
  return (
    <section className="trace-result" aria-labelledby="trace-result-title">
      <h4 id="trace-result-title">Result</h4>
      {result.reachable === false && <p>The target is unreachable.</p>}
      {result.value !== null && (
        <p>
          {new Intl.NumberFormat(undefined, {
            maximumSignificantDigits: 8,
          }).format(result.value)}
          {trace.unit && ` ${trace.unit}`}
        </p>
      )}
      {result.path.length > 0 && (
        <p className="trace-ids">Path {result.path.join(" → ")}</p>
      )}
      {result.order.length > 0 && !result.path.length && (
        <p className="trace-ids">Order {result.order.join(", ")}</p>
      )}
      {result.edges.length > 0 && !result.path.length && (
        <p className="trace-ids">
          {trace.method === "maximum_flow" ? "Cut edges" : "Selected edges"}{" "}
          {result.edges.join(", ")}
        </p>
      )}
      {result.source_side.length > 0 && (
        <p className="trace-ids">Source side {result.source_side.join(", ")}</p>
      )}
      {result.target_side.length > 0 && (
        <p className="trace-ids">Target side {result.target_side.join(", ")}</p>
      )}
      {assignments.length > 0 && (
        <details>
          <summary>Vertex colors</summary>
          <ul>
            {assignments.map(([node, color]) => (
              <li key={node}>
                {node} · C{color + 1}
              </li>
            ))}
          </ul>
        </details>
      )}
      {flows.length > 0 && (
        <details>
          <summary>Edge flows</summary>
          <ul>
            {flows.map(([edge, flow]) => (
              <li key={edge}>
                {edge} · {flow}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export default function GraphAlgorithms({
  graph,
  onFrame,
  details,
  close,
}: {
  graph: Graph;
  onFrame: (frame: AlgorithmFrame | null) => void;
  details: HTMLElement | null;
  close: () => void;
}) {
  const [method, setMethod] = useState<Method>("bfs");
  const nodeIds = graph.nodes.map((node) => node.id);
  const [source, setSource] = useState(nodeIds[0] ?? "");
  const [target, setTarget] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trace, setTrace] = useState<AlgorithmTrace | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [speed, setSpeed] = useState(1);
  const controller = useRef<AbortController>(null);
  const count = trace?.steps.length ?? 0;
  const current = trace?.steps[cursor - 1];
  const optionalTarget = method === "bfs" || method === "dfs";
  const targetRequired =
    method === "dijkstra" ||
    method === "bellman_ford" ||
    method === "astar" ||
    method === "maximum_flow";
  const usesSource = optionalTarget || targetRequired;
  const frame = useMemo(
    () => (trace ? replayAlgorithm(trace.steps, cursor) : null),
    [trace, cursor],
  );

  useEffect(() => {
    onFrame(frame);
  }, [frame, onFrame]);

  useEffect(
    () => () => {
      controller.current?.abort();
      onFrame(null);
    },
    [onFrame],
  );

  useEffect(() => {
    if (!playing || cursor >= count) return;
    const timer = window.setTimeout(() => {
      setCursor(cursor + 1);
      if (cursor + 1 === count) setPlaying(false);
    }, 650 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, cursor, count, speed]);

  function reset() {
    setTrace(null);
    setCursor(0);
    setPlaying(false);
    setError(null);
  }

  function seek(index: number) {
    setPlaying(false);
    setCursor(index);
  }

  function changeMethod(next: Method) {
    reset();
    setMethod(next);
    setTarget(next === "bfs" || next === "dfs" ? "" : (nodeIds.at(-1) ?? ""));
  }

  async function run() {
    const request = new AbortController();
    controller.current = request;
    reset();
    setRunning(true);
    try {
      setTrace(
        await computeAlgorithmTrace(
          {
            graph,
            method,
            source: usesSource ? source || null : null,
            target: usesSource ? target || null : null,
          },
          AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]),
        ),
      );
    } catch (issue) {
      if (!request.signal.aborted)
        setError(
          issue instanceof Error
            ? issue.message
            : "Could not calculate the algorithm trace.",
        );
    } finally {
      if (!request.signal.aborted) setRunning(false);
    }
  }

  return (
    <section
      className="algorithm-panel"
      id="graph-algorithms"
      aria-labelledby="algorithm-title"
    >
      <header className="project-header">
        <h3 id="algorithm-title">Animated algorithms</h3>
        <button type="button" onClick={close}>
          Close algorithms
        </button>
      </header>
      <form
        className="analytics-controls"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <label className="edit-field">
          <span>Algorithm</span>
          <select
            value={method}
            disabled={running}
            onChange={(event) =>
              changeMethod(event.currentTarget.value as Method)
            }
          >
            {Object.entries(methods).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {usesSource && (
          <label className="edit-field">
            <span>Source node</span>
            <select
              value={source}
              disabled={running}
              required
              onChange={(event) => {
                reset();
                setSource(event.currentTarget.value);
              }}
            >
              <option value="" disabled>
                Choose a node
              </option>
              {graph.nodes.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label ? `${label} (${id})` : id}
                </option>
              ))}
            </select>
          </label>
        )}
        {usesSource && (
          <label className="edit-field">
            <span>Target node</span>
            <select
              value={target}
              disabled={running}
              required={targetRequired}
              onChange={(event) => {
                reset();
                setTarget(event.currentTarget.value);
              }}
            >
              <option value="" disabled={targetRequired}>
                {targetRequired ? "Choose a node" : "All reachable nodes"}
              </option>
              {graph.nodes.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label ? `${label} (${id})` : id}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="submit"
          className="primary"
          disabled={
            running || (usesSource && !source) || (targetRequired && !target)
          }
        >
          {running ? "Calculating…" : "Run algorithm"}
        </button>
      </form>
      <p className="analytics-notice">{comparisons[method]}</p>
      {error && (
        <p className="graph-issue" role="alert">
          {error}
        </p>
      )}
      {trace && (
        <>
          <div
            className="trace-controls"
            role="group"
            aria-label="Animation playback"
          >
            <button
              type="button"
              onClick={() => {
                if (!playing && cursor === count) setCursor(0);
                setPlaying(!playing);
              }}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              disabled={cursor === 0}
              onClick={() => seek(cursor - 1)}
            >
              Previous step
            </button>
            <button
              type="button"
              disabled={cursor === count}
              onClick={() => seek(cursor + 1)}
            >
              Next step
            </button>
            <label className="edit-field">
              <span>Playback speed</span>
              <select
                value={speed}
                onChange={(event) =>
                  setSpeed(Number(event.currentTarget.value))
                }
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={2}>2×</option>
                <option value={4}>4×</option>
              </select>
            </label>
          </div>
          <label className="edit-field trace-seek">
            <span>
              Step {cursor} of {count}
            </span>
            <input
              aria-label="Seek animation step"
              type="range"
              min={0}
              max={count}
              value={cursor}
              onChange={(event) => seek(Number(event.currentTarget.value))}
            />
          </label>
          <p
            className="trace-explanation"
            aria-live={playing ? "off" : "polite"}
          >
            {current?.message ??
              "Ready to replay. Play or advance to the first step."}
            {current?.value !== null && current?.value !== undefined && (
              <>
                {" "}
                <strong>{current.value}</strong>
              </>
            )}
          </p>
          {details &&
            createPortal(
              <>
                <details className="trace-pseudocode" open>
                  <summary>Pseudocode · {trace.complexity}</summary>
                  <ol>
                    {trace.pseudocode.map((line, index) => (
                      <li
                        key={line}
                        aria-current={
                          current?.line === index ? "step" : undefined
                        }
                      >
                        {line}
                      </li>
                    ))}
                  </ol>
                </details>
                {cursor === count && <TraceResult trace={trace} />}
              </>,
              details,
            )}
        </>
      )}
    </section>
  );
}
