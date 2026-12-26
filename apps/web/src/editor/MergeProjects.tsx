import type { ProjectDetails } from "@graph-in-the-lab/contracts";
import { useEffect, useMemo, useState } from "react";
import { useMessages } from "../locale";
import { download, getGraphRevision } from "./api";
import type { Graph } from "./graph";
import {
  mergeGraphs,
  type MergeAction,
  type MergeOptions,
  type MergePreview,
} from "./mergeGraphs";
import { mergeMessages } from "./mergeMessages";

type Props = {
  graph: Graph;
  project: { id: string; revision: number };
  projects: ProjectDetails[];
  onBranch: (graph: Graph) => void;
  disabled: boolean;
  dirty: boolean;
};

type Loaded = { key: string; graph: Graph };
type Preview = {
  baseGraph: Graph;
  baseProjectKey: string;
  sourceKey: string;
  renameIncomingCollisions: boolean;
  skipParallelEdges: boolean;
  incoming: Graph;
  incomingProject: ProjectDetails;
  incomingRevision: number;
  result: MergePreview;
};

function initialProjectId(
  current: { id: string; revision: number },
  projects: ProjectDetails[],
) {
  return (
    projects.find((item) => item.id !== current.id)?.id ??
    projects.find((item) => item.id === current.id)?.id ??
    ""
  );
}

function initialRevision(
  current: { id: string; revision: number },
  selected: ProjectDetails | undefined,
) {
  if (!selected) return 1;
  return selected.id === current.id && selected.revision === current.revision
    ? Math.max(1, selected.revision - 1)
    : selected.revision;
}

function count(actions: MergeAction[], status: MergeAction["action"]) {
  return actions.filter((item) => item.action === status).length;
}

function ActionList({
  title,
  actions,
}: {
  title: string;
  actions: MergeAction[];
}) {
  const { t } = useMessages(mergeMessages);
  if (!actions.length) return null;
  const shown = actions.slice(0, 30);
  return (
    <details className="run-details">
      <summary>
        {title} · {actions.length}
      </summary>
      {actions.length > shown.length && (
        <p>
          {t(
            "Showing {shown} of {total} items. Download the log for the full list.",
            {
              shown: shown.length,
              total: actions.length,
            },
          )}
        </p>
      )}
      <ul>
        {shown.map((item, index) => (
          <li key={`${item.incomingId}-${index}`}>
            {item.incomingId}
            {item.resultId && item.resultId !== item.incomingId
              ? ` → ${item.resultId}`
              : ""}
            {" · "}
            {t(item.action[0].toUpperCase() + item.action.slice(1))}
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function MergeProjects({
  graph,
  project,
  projects,
  onBranch,
  disabled,
  dirty,
}: Props) {
  const { t, number } = useMessages(mergeMessages);
  const firstProjectId = initialProjectId(project, projects);
  const [projectId, setProjectId] = useState(firstProjectId);
  const selectedProject = projects.find((item) => item.id === projectId);
  const [revision, setRevision] = useState(() =>
    initialRevision(
      project,
      projects.find((item) => item.id === firstProjectId),
    ),
  );
  const [renameIncomingCollisions, setRenameIncomingCollisions] =
    useState(false);
  const [skipParallelEdges, setSkipParallelEdges] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [open, setOpen] = useState(false);
  const [issue, setIssue] = useState<{ key: string; message: string } | null>(
    null,
  );
  const [preview, setPreview] = useState<Preview | null>(null);
  const sourceKey = `${projectId}/${revision}`;
  const baseProjectKey = `${project.id}/${project.revision}`;
  const options: MergeOptions = { renameIncomingCollisions, skipParallelEdges };
  const visible =
    preview?.baseGraph === graph &&
    preview.baseProjectKey === baseProjectKey &&
    preview.sourceKey === sourceKey &&
    preview.renameIncomingCollisions === renameIncomingCollisions &&
    preview.skipParallelEdges === skipParallelEdges
      ? preview
      : null;
  const sameRevision =
    projectId === project.id && revision === project.revision;
  const canLoad = Boolean(
    open &&
    selectedProject &&
    Number.isInteger(revision) &&
    revision >= 1 &&
    revision <= selectedProject.revision &&
    !sameRevision,
  );
  const loading = Boolean(
    canLoad && loaded?.key !== sourceKey && issue?.key !== sourceKey,
  );
  const choices = useMemo(
    () =>
      projects.filter((item) => item.id !== project.id || item.revision > 1),
    [projects, project.id],
  );

  useEffect(() => {
    if (!canLoad) return;
    const request = new AbortController();
    void getGraphRevision(projectId, revision, request.signal)
      .then(({ graph: incoming }) => {
        if (!request.signal.aborted)
          setLoaded({ key: sourceKey, graph: incoming });
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted)
          setIssue({
            key: sourceKey,
            message: error instanceof Error ? error.message : String(error),
          });
      });
    return () => request.abort();
  }, [canLoad, projectId, revision, sourceKey]);

  const incoming = loaded?.key === sourceKey ? loaded.graph : null;
  const validSource = Boolean(incoming && selectedProject && !sameRevision);

  function runPreview(event: React.FormEvent) {
    event.preventDefault();
    if (!incoming || !selectedProject || sameRevision) return;
    const result = mergeGraphs(graph, incoming, options);
    setIssue(null);
    setPreview({
      baseGraph: graph,
      baseProjectKey,
      sourceKey,
      renameIncomingCollisions,
      skipParallelEdges,
      incoming,
      incomingProject: selectedProject,
      incomingRevision: revision,
      result,
    });
  }

  function createDraft() {
    if (!visible?.result.mergedGraph) return;
    onBranch(visible.result.mergedGraph);
  }

  function saveLog() {
    if (!visible) return;
    const { result, incoming, incomingProject, incomingRevision } = visible;
    const log = {
      format: "graph-merge-log-1",
      base: {
        project_id: project.id,
        revision: project.revision,
        graph_name: graph.name,
        dirty,
      },
      incoming: {
        project_id: incomingProject.id,
        revision: incomingRevision,
        graph_name: incoming.name,
      },
      options,
      result: result.mergedGraph,
      node_actions: result.nodeActions,
      edge_actions: result.edgeActions,
      graph_attribute_renames: result.graphAttributeRenames,
      filled_positions: result.filledPositions,
      conflicts: result.conflicts,
    };
    download(
      "graph-merge-log.json",
      "application/json",
      JSON.stringify(log, null, 2),
    );
  }

  return (
    <details
      className="run-details merge-projects"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("Merge projects")}</summary>
      <p>
        {t(
          "Merge a saved graph revision into a separate draft. The current canvas is the base graph.",
        )}
      </p>
      {dirty && (
        <p>
          {t(
            "The current graph has unsaved edits. They will be used as the base for this separate draft.",
          )}
        </p>
      )}
      {!choices.length ? (
        <p>{t("No other saved revisions are available.")}</p>
      ) : (
        <form onSubmit={runPreview}>
          <label className="edit-field">
            {t("Saved project")}
            <select
              value={projectId}
              disabled={disabled || loading}
              onChange={(event) => {
                const next = projects.find(
                  (item) => item.id === event.currentTarget.value,
                );
                setProjectId(event.currentTarget.value);
                setRevision(initialRevision(project, next));
              }}
            >
              {choices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            {t("Saved revision")}
            <input
              type="number"
              min={1}
              max={selectedProject?.revision ?? 1}
              step={1}
              value={revision}
              disabled={disabled || loading || !selectedProject}
              onChange={(event) =>
                setRevision(Number(event.currentTarget.value))
              }
            />
          </label>
          <p>{t("Choose another project or revision.")}</p>
          {sameRevision && (
            <p role="alert">{t("Choose another project or revision.")}</p>
          )}
          <label>
            <input
              type="checkbox"
              checked={renameIncomingCollisions}
              disabled={disabled || loading}
              onChange={(event) =>
                setRenameIncomingCollisions(event.currentTarget.checked)
              }
            />{" "}
            {t("Rename colliding incoming IDs and metadata keys to keep both.")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={skipParallelEdges}
              disabled={disabled || loading}
              onChange={(event) =>
                setSkipParallelEdges(event.currentTarget.checked)
              }
            />{" "}
            {t("Skip conflicting parallel edges when the graph is simple.")}
          </label>
          {loading && <p role="status">{t("Loading saved revision…")}</p>}
          <button type="submit" disabled={disabled || loading || !validSource}>
            {t("Preview merge")}
          </button>
        </form>
      )}
      {issue?.key === sourceKey && <p role="alert">{issue.message}</p>}
      {visible && (
        <section className="merge-preview" aria-label={t("Merge preview")}>
          <h4>{t("Merge preview")}</h4>
          <p>
            {t(
              "Exact matches are kept once. Renames and deliberate skips are listed in the preview and downloaded log.",
            )}
          </p>
          {visible.result.conflicts.length > 0 && (
            <div role="alert">
              <h5>{t("Merge conflicts")}</h5>
              <ul>
                {visible.result.conflicts.slice(0, 100).map((item, index) => (
                  <li key={`${item.message}-${item.id ?? index}`}>
                    {t(item.message)}
                    {item.id ? ` · ${item.id}` : ""}
                  </li>
                ))}
              </ul>
              <p>
                {t(
                  "The preview has unresolved conflicts. Choose a safe option or resolve them before merging.",
                )}
              </p>
            </div>
          )}
          <dl>
            <div>
              <dt>{t("Incoming nodes added")}</dt>
              <dd>{number(count(visible.result.nodeActions, "added"))}</dd>
            </div>
            <div>
              <dt>{t("Exact nodes kept once")}</dt>
              <dd>{number(count(visible.result.nodeActions, "matched"))}</dd>
            </div>
            <div>
              <dt>{t("Renamed incoming nodes")}</dt>
              <dd>{number(count(visible.result.nodeActions, "renamed"))}</dd>
            </div>
            <div>
              <dt>{t("Incoming edges added")}</dt>
              <dd>{number(count(visible.result.edgeActions, "added"))}</dd>
            </div>
            <div>
              <dt>{t("Exact edges kept once")}</dt>
              <dd>{number(count(visible.result.edgeActions, "matched"))}</dd>
            </div>
            <div>
              <dt>{t("Renamed incoming edges")}</dt>
              <dd>{number(count(visible.result.edgeActions, "renamed"))}</dd>
            </div>
            <div>
              <dt>{t("Incoming edges skipped")}</dt>
              <dd>{number(count(visible.result.edgeActions, "skipped"))}</dd>
            </div>
            <div>
              <dt>{t("Changed graph attributes renamed")}</dt>
              <dd>{number(visible.result.graphAttributeRenames.length)}</dd>
            </div>
            <div>
              <dt>{t("Positions filled from incoming graph")}</dt>
              <dd>{number(visible.result.filledPositions.length)}</dd>
            </div>
          </dl>
          <ActionList
            title={t("Incoming node actions")}
            actions={visible.result.nodeActions}
          />
          <ActionList
            title={t("Incoming edge actions")}
            actions={visible.result.edgeActions}
          />
          {visible.result.graphAttributeRenames.length > 0 && (
            <details className="run-details">
              <summary>
                {t("Changed graph attributes renamed")} ·{" "}
                {number(visible.result.graphAttributeRenames.length)}
              </summary>
              <ul>
                {visible.result.graphAttributeRenames
                  .slice(0, 30)
                  .map((item) => (
                    <li key={item.from}>
                      {item.from} → {item.to}
                    </li>
                  ))}
              </ul>
            </details>
          )}
          <div className="button-pair">
            <button type="button" onClick={saveLog}>
              {t("Download transformation log")}
            </button>
            <button
              type="button"
              className="primary"
              disabled={disabled || !visible.result.mergedGraph}
              onClick={createDraft}
            >
              {t("Create separate draft")}
            </button>
          </div>
        </section>
      )}
    </details>
  );
}
