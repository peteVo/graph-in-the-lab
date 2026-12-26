import TopologyComparison from "./TopologyComparison";
import RecoveryComparison from "./RecoveryComparison";
import { LinkChallenge } from "./LinkChallenge";
import type { Graph } from "./graph";
import { useEffect, useRef, useState } from "react";
import type {
  FailureDesign,
  FailureSnapshotOutput,
  ProjectDetails,
  SimulationGraphRef,
} from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import { download, failureStudy } from "./api";
import { failureMessages } from "./failureMessages";
import { nodePosition } from "./graph";

type Source = SimulationGraphRef;
type Result = Awaited<ReturnType<typeof failureStudy>>;
type Snapshot = FailureSnapshotOutput;

function SourceFields({
  projects,
  source,
  onChange,
  second,
}: {
  projects: ProjectDetails[];
  source: Source;
  onChange: (value: Source) => void;
  second: boolean;
}) {
  const { t } = useMessages(failureMessages);
  const current = projects.find((entry) => entry.id === source.id);
  return (
    <div className="analytics-controls">
      <label className="edit-field study-source">
        {t(second ? "Comparison graph" : "Source graph")}
        <select
          value={source.id}
          required
          onChange={(event) => {
            const item = projects.find(
              (entry) => entry.id === event.currentTarget.value,
            );
            if (item) onChange({ id: item.id, revision: item.revision });
          }}
        >
          {!current && <option value="">{t("Choose a saved graph")}</option>}
          {projects.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name} · {entry.id.slice(0, 8)}
            </option>
          ))}
        </select>
      </label>
      <label className="edit-field">
        {t(second ? "Comparison revision" : "Source revision")}
        <input
          name={second ? "comparison" : "source"}
          type="number"
          min={1}
          max={current?.revision}
          required
          disabled={!current}
          value={source.revision || ""}
          onChange={(event) =>
            onChange({ ...source, revision: Number(event.currentTarget.value) })
          }
        />
      </label>
    </div>
  );
}

function Diagram({
  entry,
  removed,
}: {
  entry: Snapshot;
  removed: string | undefined;
}) {
  const { t } = useMessages(failureMessages);
  const { graph, report } = entry;
  if (!graph.nodes.length) return null;
  const points = graph.nodes.map((node, i) => nodePosition(graph, node, i));
  const extent = Math.max(
    1,
    ...points.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]),
  );
  const xs = points.map((p) => p.x / extent);
  const ys = points.map((p) => p.y / extent);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const scale = Math.min(
    380 / (Math.max(...xs) - Math.min(...xs) || 1),
    194 / (Math.max(...ys) - Math.min(...ys) || 1),
  );
  const where = new Map(
    graph.nodes.map((node, i) => [
      node.id,
      { x: 240 + scale * (xs[i] - midX), y: 122 - scale * (ys[i] - midY) },
    ]),
  );
  const lost = report.target === "node" ? removed : undefined;
  const size = graph.nodes.length > 40 ? 3 : 7;
  return (
    <svg
      className="failure-diagram"
      role="img"
      aria-label={t("Dashed links show the selected removal.")}
      viewBox="0 0 480 250"
    >
      {graph.edges.map((edge) => {
        const from = where.get(edge.source)!;
        const to = where.get(edge.target)!;
        const missing =
          lost === edge.source ||
          lost === edge.target ||
          (report.target === "edge" && edge.id === removed);
        return (
          <line
            key={edge.id}
            x1={from.x}
            x2={to.x}
            y1={from.y}
            y2={to.y}
            stroke={missing ? "var(--danger)" : "var(--control-line)"}
            strokeWidth={missing ? 3 : 1.5}
            strokeDasharray={missing ? "6 5" : undefined}
          >
            <title>{edge.id}</title>
          </line>
        );
      })}
      {graph.nodes.map((node) => {
        const pos = where.get(node.id)!;
        const label = node.label || node.id;
        return (
          <g key={node.id} transform={`translate(${pos.x} ${pos.y})`}>
            <title>
              {label} ({node.id})
            </title>
            <circle
              r={size}
              fill={node.id === lost ? "var(--paper)" : "var(--accent)"}
              stroke={node.id === lost ? "var(--danger)" : "var(--paper)"}
              strokeWidth={2}
            />
            {node.id === lost && (
              <path
                d="M-5 -5L5 5M5 -5L-5 5"
                stroke="var(--danger)"
                strokeWidth="2"
              />
            )}
            {graph.nodes.length <= 12 && label.length <= 12 && (
              <text
                x={0}
                y={pos.y < 122 ? -12 : 21}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize={12}
              >
                {label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function defaultCase({ report }: Snapshot) {
  return (
    report.cases.find(
      (c) => c.metrics.components > report.baseline.components,
    ) ?? report.cases[0]
  )?.id;
}

function RemovalTable({
  entry,
  selected,
  onBranch,
  select,
}: {
  entry: Snapshot;
  selected: string | undefined;
  onBranch?: (graph: Graph) => void;
  select: (id: string) => void;
}) {
  const { graph, report } = entry;
  const { t, number } = useMessages(failureMessages);
  const [onlySplits, setOnlySplits] = useState(false);
  const names = new Map(graph.nodes.map((n) => [n.id, n.label || n.id]));
  const edges = new Map(graph.edges.map((e) => [e.id, e]));
  const splits = report.cases.filter(
    (c) => c.metrics.components > report.baseline.components,
  );
  const rows = onlySplits ? splits : report.cases;
  const inspected = rows.find((c) => c.id === selected);
  const lost = graph.edges.filter((edge) =>
    report.target === "node"
      ? edge.source === inspected?.id || edge.target === inspected?.id
      : edge.id === inspected?.id,
  );
  const isolated = new Set(graph.nodes.map((node) => node.id));
  if (inspected && report.target === "node") isolated.delete(inspected.id);
  for (const edge of graph.edges) {
    if (!lost.includes(edge)) {
      isolated.delete(edge.source);
      isolated.delete(edge.target);
    }
  }
  const baseline = report.baseline;
  function label(id: string) {
    const edge = edges.get(id);
    return report.target === "edge" && edge
      ? `${names.get(edge.source)} – ${names.get(edge.target)}`
      : (names.get(id) ?? id);
  }
  const fraction = (n: number, d: number) => (d ? n + "/" + d : "—");
  return (
    <section className="failure-case">
      <h4>
        {graph.name} · {t("Revision {revision}", { revision: report.revision })}
      </h4>
      <p>
        {t(
          "Original · Nodes {nodes} · Edges {edges} · Components {components} · Reachable pairs {pairs}",
          {
            nodes: baseline.nodes,
            edges: baseline.edges,
            components: baseline.components,
            pairs: baseline.reachable_pairs,
          },
        )}
      </p>
      {report.cases.length > 0 ? (
        <p className="analytics-notice">
          {t("{splits} of {total} removals split a component ({percent}%).", {
            splits: report.splits,
            total: report.cases.length,
            percent: number((100 * report.splits) / report.cases.length, 1),
          })}
        </p>
      ) : (
        <p>{t("There are no elements of this type to remove.")}</p>
      )}
      <Diagram entry={entry} removed={inspected?.id} />
      {inspected && (
        <p aria-live="polite">
          {t(
            "After removing {element} · Components {count} · Reachable pairs {pairs}",
            {
              element: label(inspected.id),
              count: inspected.metrics.components,
              pairs: inspected.metrics.reachable_pairs,
            },
          )}
        </p>
      )}
      {inspected && (
        <div className="button-pair">
          <details className="run-details">
            <summary>
              {t("Isolated nodes ({count})", { count: isolated.size })}
            </summary>
            <p>
              {[...isolated]
                .map((id) => names.get(id) + " (" + id + ")")
                .join(", ") || "—"}
            </p>
          </details>
          {report.target === "node" && (
            <details className="run-details">
              <summary>
                {t("Lost edges ({count})", { count: lost.length })}
              </summary>
              <p>{lost.map((edge) => edge.id).join(", ") || "—"}</p>
            </details>
          )}
        </div>
      )}
      {!inspected && rows.length > 0 && (
        <p>{t("No matching removal is visible in this revision.")}</p>
      )}
      {!!report.cases.length && (
        <>
          <label className="check-field">
            <input
              type="checkbox"
              checked={onlySplits}
              onChange={(e) => {
                setOnlySplits(e.currentTarget.checked);
                if (
                  e.currentTarget.checked &&
                  splits.length &&
                  !splits.some((c) => c.id === selected)
                )
                  select(splits[0].id);
              }}
            />
            {t("Only removals that split a component")}
          </label>
          {rows.length ? (
            <div
              className="structure-scroll experiment-table"
              role="region"
              aria-label={t("Individual removals")}
              tabIndex={0}
            >
              <table aria-label={t("Individual removals")}>
                <thead>
                  <tr>
                    <th>
                      {t(
                        report.target === "edge"
                          ? "Removed edge"
                          : "Removed node",
                      )}
                    </th>
                    <th>{t("Components")}</th>
                    <th>{t("Largest / original")}</th>
                    <th>{t("Largest / remaining")}</th>
                    <th>{t("Reachable pairs")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ id, metrics }) => (
                    <tr data-selected={id === inspected?.id} key={id}>
                      <th scope="row">
                        <button
                          type="button"
                          aria-pressed={id === inspected?.id}
                          onClick={() => select(id)}
                        >
                          {label(id)}
                          {label(id) !== id && <small>{id}</small>}
                        </button>
                      </th>
                      <td>{metrics.components}</td>
                      <td>{fraction(metrics.largest, baseline.nodes)}</td>
                      <td>{fraction(metrics.largest, metrics.nodes)}</td>
                      <td>{metrics.reachable_pairs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>{t("No single removal splits a component.")}</p>
          )}
        </>
      )}
      {onBranch && report.target === "edge" && !!report.cases.length && (
        <RecoveryComparison entry={entry} />
      )}
      <LinkChallenge entry={entry} onBranch={onBranch} />
      <details className="run-details">
        <summary>{t("Source and result digests")}</summary>
        <p>
          {report.version} · {report.graph_id}
        </p>
        <p>
          {t("Graph")} · {report.graph_sha256}
        </p>
        <p>
          {t("Result")} · {report.result_sha256}
        </p>
      </details>
    </section>
  );
}

function Results({
  result,
  verified,
  onBranch,
}: {
  result: Result;
  verified: boolean;
  onBranch: (graph: Graph) => void;
}) {
  const { t } = useMessages(failureMessages);
  const { study, raw } = result;
  const [a, b] = study.snapshots;
  const same = a.report.graph_id === b?.report.graph_id;
  const [link, setLink] = useState(same);
  function matched(index: number, id: string | undefined) {
    const next = [undefined, undefined] as (string | undefined)[];
    next[index] = id;
    if (b) {
      const own = study.snapshots[index],
        other = study.snapshots[1 - index];
      const edge = own.graph.edges.find((edge) => edge.id === id);
      next[1 - index] =
        own.report.target === "node" ||
        (edge &&
          other.graph.edges.some(
            (candidate) =>
              candidate.id === id &&
              edge.source === candidate.source &&
              edge.target === candidate.target,
          ))
          ? id
          : undefined;
    }
    return next;
  }
  const [ids, setIds] = useState(() =>
    same ? matched(0, defaultCase(a)) : study.snapshots.map(defaultCase),
  );
  function choose(index: number, id: string | undefined, sync = link) {
    setIds(
      sync
        ? matched(index, id)
        : ids.map((value, i) => (index === i ? id : value)),
    );
  }
  return (
    <>
      <p className="analytics-notice" role="status">
        {t(verified ? "Study verified · Read only" : "Comparison complete")}
      </p>
      {study.note && <p className="study-note">{study.note}</p>}
      <p>
        {t(
          study.snapshots[0].report.target === "edge"
            ? "Each edge is removed once from the original graph."
            : "Each node is removed once with its incident edges.",
        )}{" "}
        {t(
          "Each choice has equal probability. The table enumerates every possible single removal on this graph.",
        )}
      </p>
      <p>
        {t(
          "Select a row to inspect the removal. Dashed links disappear. A dash in the table means the denominator is zero.",
        )}
      </p>
      {b && <TopologyComparison study={study} inspect={setIds} />}
      {same && (
        <label className="check-field">
          <input
            type="checkbox"
            checked={link}
            onChange={(e) => {
              const enabled = e.currentTarget.checked;
              setLink(enabled);
              if (enabled) choose(0, ids[0] ?? defaultCase(a), true);
              else
                setIds(
                  ids.map((id, i) => id ?? defaultCase(study.snapshots[i])),
                );
            }}
          />
          {t("Match identical IDs across these revisions")}
        </label>
      )}
      <div className="failure-grid">
        {study.snapshots.map((entry, index) => (
          <RemovalTable
            onBranch={verified ? undefined : onBranch}
            key={entry.report.result_sha256}
            entry={entry}
            selected={ids[index]}
            select={(id) => choose(index, id)}
          />
        ))}
      </div>
      <p className="inspector-hint">
        {t(
          "The file contains the selected graphs, attributes, positions, notes and results. Check private data before sharing.",
        )}
      </p>
      <button
        type="button"
        onClick={() => download("failure-study.json", "application/json", raw)}
      >
        {t("Download study JSON")}
      </button>
      <details className="run-details">
        <summary>{t("Study SHA-256")}</summary>
        <p>{study.study_sha256}</p>
      </details>
    </>
  );
}

export default function FailureStudy({
  projects,
  project,
  onBranch,
}: {
  projects: ProjectDetails[];
  project: Source | null;
  onBranch: (graph: Graph) => void;
}) {
  const { t } = useMessages(failureMessages);
  const [first, setFirst] = useState<Source>(
    project ?? { id: "", revision: 1 },
  );
  const [second, setSecond] = useState<Source>({ id: "", revision: 1 });
  const [compare, setCompare] = useState(false);
  const [target, setTarget] = useState<FailureDesign["target"]>("edge");
  const [result, setResult] = useState<Result | null>(null);
  const [verified, setVerified] = useState(false);
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function clear() {
    request.current?.abort();
    setBusy(false);
    setResult(null);
    setIssue("");
  }
  async function run(input: File | FailureDesign) {
    clear();
    if (input instanceof File && input.size > 16 * 1024 * 1024) {
      setIssue("This study exceeds 16 MiB. Use smaller graphs.");
      return;
    }
    const task = new AbortController();
    request.current = task;
    setBusy(true);
    try {
      const answer = await failureStudy(input, task.signal);
      if (!task.signal.aborted) {
        setResult(answer);
        setVerified(input instanceof File);
      }
    } catch (error) {
      if (!task.signal.aborted)
        setIssue(
          error instanceof Error
            ? error.message
            : "Unable to compare networks.",
        );
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="failure-study">
      {verified && result && (
        <button type="button" onClick={clear}>
          {t("Return to comparison")}
        </button>
      )}
      <div hidden={verified && !!result}>
        <h4>{t("Which removal breaks a connection?")}</h4>
        <p>
          {t(
            "Choose complete saved revisions. Draft edits and view filters are excluded. Compare up to 150 nodes and 500 edges per graph.",
          )}
        </p>
        {!projects.length ? (
          <p>
            {t(
              "Save a graph before running a comparison, or open a study file below.",
            )}
          </p>
        ) : (
          <form
            onChange={clear}
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              void run({
                target,
                sources: compare ? [first, second] : [first],
                note: String(fields.get("note") ?? ""),
              });
            }}
          >
            <SourceFields
              source={first}
              projects={projects}
              second={false}
              onChange={setFirst}
            />
            <label className="check-field">
              <input
                type="checkbox"
                checked={compare}
                onChange={(e) => setCompare(e.currentTarget.checked)}
              />
              {t("Compare another revision or graph")}
            </label>
            {compare && (
              <SourceFields
                source={second}
                projects={projects}
                second
                onChange={setSecond}
              />
            )}
            <div className="analytics-controls">
              <label className="edit-field">
                {t("Remove one at a time")}
                <select
                  value={target}
                  onChange={(e) =>
                    setTarget(
                      e.currentTarget.value === "node" ? "node" : "edge",
                    )
                  }
                >
                  <option value="edge">{t("Edges")}</option>
                  <option value="node">{t("Nodes")}</option>
                </select>
              </label>
              <label className="edit-field study-source">
                {t("Prediction or note (optional)")}
                <input name="note" maxLength={2000} />
              </label>
              <button type="submit" className="primary" disabled={busy}>
                {t("Compare removals")}
              </button>
            </div>
          </form>
        )}
      </div>
      <details className="run-details">
        <summary>{t("Open and verify a study")}</summary>
        <p>
          {t(
            "Recalculate every result locally. No project will be imported or changed. Matching digests cannot identify the author.",
          )}
        </p>
        <label className="edit-field">
          {t("Study JSON file")}
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void run(file);
            }}
          />
        </label>
      </details>
      {busy && (
        <button type="button" onClick={clear}>
          {t("Cancel comparison")}
        </button>
      )}
      {issue && (
        <p role="alert" className="graph-issue">
          {t(issue)}
        </p>
      )}
      {result && (
        <Results
          onBranch={onBranch}
          key={result.study.study_sha256}
          result={result}
          verified={verified}
        />
      )}
    </div>
  );
}
