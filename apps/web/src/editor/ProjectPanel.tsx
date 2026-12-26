import BookmarkControls, { type MarkState } from "./BookmarkControls";
import type { Selection } from "./graph";
import SelectionTools from "./SelectionTools";
import MergeProjects from "./MergeProjects";
import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import RevisionHistory from "./RevisionHistory";
import ShareContents from "./ShareContents";
import type { Graph } from "./graph";
import type {
  ProjectDetails,
  SavedViewOutput,
  ViewStateOutput,
} from "@graph-in-the-lab/contracts";
import { useEffect, useState } from "react";
import {
  deleteProjectView,
  download,
  getProjectBundle,
  getProjectViews,
  saveProjectView,
  setProjectDescription,
} from "./api";

type Props = {
  graph: Graph;
  visible: Graph;
  projects: ProjectDetails[];
  apply: (graph: Graph) => void;
  project: ProjectDetails;
  selection: Selection;
  onMarks: (state: MarkState) => void;
  state: ViewStateOutput;
  dirty: boolean;
  disabled: boolean;
  onProject: (project: ProjectDetails) => void;
  onView: (view: ViewStateOutput) => void;
  onHide: () => void;
  onSaveCopy: () => void;
  onBranch: (graph: Graph) => void;
  revision: number;
  onClose: () => void;
};

export default function ProjectPanel({
  graph,
  visible,
  projects,
  apply,
  project,
  state,
  selection,
  onMarks,
  dirty,
  disabled,
  onProject,
  onView,
  onHide,
  onSaveCopy,
  onBranch,
  revision,
  onClose,
}: Props) {
  const { t } = useMessages(graphMessages);
  const [views, setViews] = useState<SavedViewOutput[] | null>(null);
  const [viewName, setViewName] = useState("");
  const [viewSelection, setViewSelection] = useState("");
  const [description, setDescription] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const selected = views?.find(({ name }) => name === viewSelection);
  const id = project.id;

  useEffect(() => {
    const request = new AbortController();
    void getProjectViews(id, request.signal)
      .then(setViews)
      .catch((error: unknown) => {
        if (!request.signal.aborted)
          setIssue(error instanceof Error ? error.message : String(error));
      });
    return () => request.abort();
  }, [id]);

  async function run(action: () => Promise<void>) {
    setWorking(true);
    setIssue(null);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      setIssue(
        error instanceof Error ? error.message : "The project request failed.",
      );
    } finally {
      setWorking(false);
    }
  }

  function storeView() {
    const name = viewName.trim();
    if (
      views?.some((entry) => entry.name === name) &&
      !window.confirm(t("Replace saved view “{name}”?", { name }))
    )
      return;
    void run(async () => {
      const view = await saveProjectView(id, { name, state });
      setViews((previous) =>
        [
          ...(previous ?? []).filter((entry) => entry.name !== view.name),
          view,
        ].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setViewSelection(view.name);
      setViewName("");
      setNotice("View saved.");
    });
  }

  return (
    <section
      className="project-panel"
      id="project-panel"
      aria-labelledby="project-panel-title"
    >
      <header className="project-header">
        <h3 id="project-panel-title">{t("Project settings")}</h3>
        <button type="button" onClick={onClose}>
          {t("Close project settings")}
        </button>
      </header>
      <div className="project-columns">
        <form
          className="project-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (description === null) return;
            void run(async () => {
              onProject(await setProjectDescription(id, description));
              setDescription(null);
              setNotice("Description saved.");
            });
          }}
        >
          <label className="edit-field">
            <span>{t("Project description")}</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={description ?? project.description}
              disabled={disabled || working}
              onChange={(event) => setDescription(event.currentTarget.value)}
            />
          </label>
          <div className="project-actions">
            <button
              type="submit"
              disabled={
                disabled ||
                working ||
                description === null ||
                description === project.description
              }
            >
              {t("Save description")}
            </button>
            <button
              type="button"
              disabled={disabled || working}
              onClick={() =>
                void run(async () => {
                  const bundle = await getProjectBundle(id);
                  download(
                    `project-${id}.graphproject.json`,
                    "application/json",
                    bundle,
                  );
                })
              }
            >
              {t("Export saved project")}
            </button>
            <button
              type="button"
              disabled={disabled || dirty || working}
              onClick={onHide}
            >
              {t("Hide project")}
            </button>
            {dirty && (
              <button
                type="button"
                disabled={disabled || working}
                onClick={onSaveCopy}
              >
                {t("Save as new graph")}
              </button>
            )}
          </div>
          <ShareContents kind="project" />
        </form>
        <form
          className="project-form"
          onSubmit={(event) => {
            event.preventDefault();
            storeView();
          }}
        >
          <label className="edit-field">
            <span>{t("Saved views")}</span>
            <select
              value={selected?.name ?? ""}
              onChange={(event) => setViewSelection(event.currentTarget.value)}
              disabled={disabled || !views?.length || working}
            >
              <option value="">
                {t(views?.length ? "Choose a view" : "No saved views")}
              </option>
              {views?.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <div className="project-actions">
            <button
              type="button"
              disabled={!selected || disabled || working}
              onClick={() => selected && onView(selected.state)}
            >
              {t("Apply view")}
            </button>
            <button
              type="button"
              disabled={!selected || disabled || working}
              onClick={() => {
                if (
                  !selected ||
                  !window.confirm(
                    t("Delete saved view “{name}”?", { name: selected.name }),
                  )
                )
                  return;
                void run(async () => {
                  await deleteProjectView(id, selected.name);
                  setViews(
                    (previous) =>
                      previous?.filter(({ name }) => name !== selected.name) ??
                      [],
                  );
                  setViewSelection("");
                  setNotice("View deleted.");
                });
              }}
            >
              {t("Delete view")}
            </button>
          </div>
          <BookmarkControls
            visible={visible}
            selection={selection}
            revision={revision}
            dirty={dirty}
            state={state}
            onChange={onMarks}
            disabled={disabled || working}
          />
          <label className="edit-field">
            <span>{t("View name")}</span>
            <input
              maxLength={80}
              required
              value={viewName}
              disabled={disabled || working}
              onChange={(event) => setViewName(event.currentTarget.value)}
            />
          </label>
          <div>
            <button
              type="submit"
              disabled={disabled || !views || working || !viewName.trim()}
            >
              {t("Save current view")}
            </button>
          </div>
        </form>
      </div>
      {issue && (
        <p className="graph-issue" role="alert">
          {t(issue)}
        </p>
      )}
      {notice && (
        <p className="project-notice" aria-live="polite">
          {t(notice)}
        </p>
      )}
      <RevisionHistory projectId={id} revision={revision} onBranch={onBranch} />
      <SelectionTools
        graph={graph}
        visible={visible}
        project={{ id, revision }}
        apply={apply}
        onBranch={onBranch}
        dirty={dirty}
        disabled={disabled || working}
      />
      <MergeProjects
        graph={graph}
        project={{ id, revision }}
        projects={projects}
        onBranch={onBranch}
        dirty={dirty}
        disabled={disabled || working}
      />
    </section>
  );
}
