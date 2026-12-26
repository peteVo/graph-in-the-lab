import LinkedRevisions from "./LinkedRevisions";
import { useMessages } from "../locale";
import type { Graph } from "./graph";
import { getGraphRevision } from "./api";
import {
  compareRevisions,
  createScenarioGraph,
  type EntityChange,
  type RevisionDiff,
} from "./revisionDiff";
import { revisionMessages } from "./revisionMessages";
import { useEffect, useMemo, useState } from "react";

function display(value: unknown) {
  if (value === undefined) return "∅";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

function details(changes: EntityChange[], more: (count: number) => string) {
  return changes.map(({ id, fields }) => {
    const shown = fields.slice(0, 8);
    const properties = shown
      .map(
        ({ field, before, after }) =>
          `${field} ${display(before)} → ${display(after)}`,
      )
      .join(", ");
    const omitted = fields.length - shown.length;
    return [id, properties, omitted ? more(omitted) : ""]
      .filter(Boolean)
      .join(" · ");
  });
}

function DiffList({
  title,
  items,
  count,
}: {
  title: string;
  items: string[];
  count: number;
}) {
  const { t } = useMessages(revisionMessages);
  if (!count) return null;
  return (
    <section>
      <h5>
        {title} ({count})
      </h5>
      {items.length ? (
        <ul>
          {items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>{t("Details omitted")}</p>
      )}
    </section>
  );
}

function EntityList({
  title,
  changes,
  count,
}: {
  title: string;
  changes: EntityChange[];
  count: number;
}) {
  const { t } = useMessages(revisionMessages);
  return (
    <DiffList
      title={title}
      items={details(changes, (count) =>
        t("{count} more properties", { count }),
      )}
      count={count}
    />
  );
}

function renderDiff(diff: RevisionDiff) {
  return [
    diff.nodes.added.length +
      diff.nodes.removed.length +
      diff.nodes.changed.length,
    diff.edges.added.length +
      diff.edges.removed.length +
      diff.edges.changed.length,
    diff.weights.length,
    diff.settings.length,
    diff.positions.length,
    diff.metadata.length,
  ].reduce((sum, value) => sum + value, 0);
}

export default function RevisionHistory(props: {
  projectId: string;
  revision: number;
  onBranch: (graph: Graph) => void;
}) {
  const [opened, setOpened] = useState(false);
  const { t } = useMessages(revisionMessages);
  return (
    <details
      className="run-details"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>{t("Compare revisions")}</summary>
      {opened && <Comparison {...props} />}
    </details>
  );
}

function Comparison({
  projectId,
  revision,
  onBranch,
}: {
  projectId: string;
  revision: number;
  onBranch: (graph: Graph) => void;
}) {
  const { t } = useMessages(revisionMessages);
  const [from, setFrom] = useState(Math.max(1, revision - 1));
  const [to, setTo] = useState(revision);
  const [branchRevision, setBranchRevision] = useState(revision);
  const [graphs, setGraphs] = useState(new Map<number, Graph>());
  const [issue, setIssue] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rationale, setRationale] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const requested = new Set([from, to, branchRevision]);
    const missing = [...requested].filter((id) => !graphs.has(id));
    if (!missing.length) return;
    void Promise.all(
      missing.map((id) => getGraphRevision(projectId, id, controller.signal)),
    )
      .then((revisions) => {
        if (controller.signal.aborted) return;
        const next = new Map([...graphs].filter(([id]) => requested.has(id)));
        for (const row of revisions) next.set(row.revision, row.graph);
        setGraphs(next);
        setIssue(null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setIssue(error instanceof Error ? error.message : String(error));
      });
    return () => controller.abort();
  }, [projectId, from, to, branchRevision, graphs, retry]);
  const branchBase = graphs.get(branchRevision);
  const before = graphs.get(from),
    after = graphs.get(to);
  const loading = !before || !after;
  function createBranch(event: React.FormEvent) {
    event.preventDefault();
    if (!branchBase) return;
    const scenario = createScenarioGraph(
      branchBase,
      name,
      rationale,
      projectId,
      branchRevision,
    );
    if (!scenario) {
      setIssue(
        t(
          "This graph has no room for scenario provenance attributes. Remove graph-level attributes and try again.",
        ),
      );
      return;
    }
    onBranch(scenario);
    setIssue(null);
    setName("");
  }

  const numeric = (value: string, fallback: number) => {
    const parsed = Number(value);
    return Number.isInteger(parsed)
      ? Math.min(revision, Math.max(1, parsed))
      : fallback;
  };
  return (
    <section
      className="revision-history"
      aria-labelledby="revision-history-title"
    >
      <h4 id="revision-history-title">{t("Saved revision comparison")}</h4>
      <div className="project-actions">
        <label className="edit-field">
          {t("Earlier revision")}{" "}
          <input
            aria-label={t("Earlier revision")}
            type="number"
            min={1}
            max={revision}
            value={from}
            onChange={(event) =>
              setFrom(numeric(event.currentTarget.value, from))
            }
          />
        </label>
        <label className="edit-field">
          {t("Later revision")}{" "}
          <input
            aria-label={t("Later revision")}
            type="number"
            min={1}
            max={revision}
            value={to}
            onChange={(event) => setTo(numeric(event.currentTarget.value, to))}
          />
        </label>
      </div>
      {loading && !issue && (
        <p aria-live="polite">{t("Loading revision comparison…")}</p>
      )}
      {issue && (
        <p className="graph-issue" role="alert">
          {issue}
          {(loading || !branchBase) && (
            <button
              type="button"
              onClick={() => {
                setIssue(null);
                setRetry(retry + 1);
              }}
            >
              {t("Retry")}
            </button>
          )}
        </p>
      )}
      {before && after && <RevisionComparison before={before} after={after} />}
      <form className="revision-branch" onSubmit={createBranch}>
        <h5>{t("Create named scenario")}</h5>
        <label className="edit-field">
          {t("Branch from revision")}{" "}
          <input
            aria-label={t("Branch from revision")}
            type="number"
            min={1}
            max={revision}
            value={branchRevision}
            onChange={(event) =>
              setBranchRevision(
                numeric(event.currentTarget.value, branchRevision),
              )
            }
          />
        </label>
        <label className="edit-field">
          {t("Scenario name")}{" "}
          <input
            maxLength={120}
            required
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <label className="edit-field">
          {t("Rationale")}{" "}
          <textarea
            maxLength={4000}
            rows={2}
            required
            value={rationale}
            onChange={(event) => setRationale(event.currentTarget.value)}
          />
        </label>
        <button
          type="submit"
          disabled={!branchBase || !name.trim() || !rationale.trim()}
        >
          {t("Create scenario draft")}
        </button>
      </form>
    </section>
  );
}

export function RevisionComparison({
  before,
  after,
}: {
  before: Graph;
  after: Graph;
}) {
  const { t } = useMessages(revisionMessages);
  const diff = useMemo(() => compareRevisions(before, after), [before, after]);
  const total = Object.values(diff.counts).reduce(
    (sum, count) => sum + count,
    0,
  );
  const shown = renderDiff(diff);
  return (
    <>
      <LinkedRevisions before={before} after={after} />
      <div className="revision-diff">
        <p>
          {t(
            "Network changes {edits} · Position changes {positions} · Metadata changes {metadata}",
            {
              edits: total - diff.counts.positions - diff.counts.metadata,
              positions: diff.counts.positions,
              metadata: diff.counts.metadata,
            },
          )}
        </p>
        {diff.truncated && (
          <p role="status">
            {t("Showing {shown} of {total} changes.", { shown, total })}
          </p>
        )}
        <DiffList
          title={t("Nodes added")}
          items={diff.nodes.added}
          count={diff.counts.nodesAdded}
        />
        <DiffList
          title={t("Nodes removed")}
          items={diff.nodes.removed}
          count={diff.counts.nodesRemoved}
        />
        <EntityList
          title={t("Node properties changed")}
          changes={diff.nodes.changed}
          count={diff.counts.nodesChanged}
        />
        <DiffList
          title={t("Edges added")}
          items={diff.edges.added}
          count={diff.counts.edgesAdded}
        />
        <DiffList
          title={t("Edges removed")}
          items={diff.edges.removed}
          count={diff.counts.edgesRemoved}
        />
        <EntityList
          title={t("Edge properties changed")}
          changes={diff.edges.changed}
          count={diff.counts.edgesChanged}
        />
        <EntityList
          title={t("Edge weights changed")}
          changes={diff.weights}
          count={diff.counts.weights}
        />
        <EntityList
          title={t("Graph settings")}
          changes={diff.settings.map((field) => ({
            id: "",
            fields: [field],
          }))}
          count={diff.counts.settings}
        />
        <EntityList
          title={t("Layout positions")}
          changes={diff.positions}
          count={diff.counts.positions}
        />
        <EntityList
          title={t("Graph metadata")}
          changes={diff.metadata.map((field) => ({
            id: "",
            fields: [field],
          }))}
          count={diff.counts.metadata}
        />
      </div>
    </>
  );
}
