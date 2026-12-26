import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
import type {
  DraftDataOutput,
  GraphRevision,
  ProjectDetails,
} from "@graph-in-the-lab/contracts";
import { useEffect, useMemo, useState } from "react";
import {
  ApiFailure,
  getGraph,
  getGraphRevision,
  hideGraph,
  importProjectBundle,
  listProjects,
  readWorkspaceDraft,
  saveGraph,
} from "./api";
import { exampleGraph } from "./example";
import { commit, newHistory, redo, undo, type Graph } from "./graph";
import {
  useWorkspaceAutosave,
  workspaceDraftId,
  type DraftSession,
} from "./useWorkspaceAutosave";

type ActiveGraph = Omit<GraphRevision, "graph">;

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The graph request failed.";
}

export function useGraphWorkspace() {
  const { t } = useMessages(shellMessages);
  const [history, setHistory] = useState(() => newHistory(exampleGraph()));
  const [saved, setSaved] = useState<Graph | null>(history.present);
  const [active, setActive] = useState<ActiveGraph | null>(null);
  const [conflict, setConflict] = useState<GraphRevision | null>(null);
  const [list, setList] = useState<ProjectDetails[]>([]);
  const [busy, setBusy] = useState<"opening" | "saving" | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [issue, setIssue] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const [session, setSession] = useState<DraftSession | null>(null);
  const [recovered, setRecovered] = useState(false);
  const [recoveryIssue, setRecoveryIssue] = useState<string | null>(null);
  const dirty = saved !== history.present;
  const draft = useMemo<DraftDataOutput | null>(
    () =>
      dirty
        ? {
            graph: history.present,
            project_id: active?.id ?? null,
            base_revision: active?.revision ?? null,
          }
        : null,
    [dirty, history.present, active],
  );
  const autosave = useWorkspaceAutosave(session, draft);

  useEffect(() => {
    const request = new AbortController();
    async function recover() {
      const id = workspaceDraftId();
      const record = await readWorkspaceDraft(id, request.signal);
      return { id, record };
    }
    void Promise.allSettled([listProjects(request.signal), recover()]).then(
      ([projects, recovery]) => {
        if (request.signal.aborted) return;
        if (projects.status === "fulfilled") setList(projects.value);
        else setIssue(`Could not list projects. ${message(projects.reason)}`);
        if (recovery.status === "fulfilled") {
          setSession(recovery.value);
          const draft = recovery.value.record.data;
          if (draft) {
            setHistory(newHistory(draft.graph));
            setSaved(null);
            if (draft.project_id && draft.base_revision) {
              setActive({
                id: draft.project_id,
                revision: draft.base_revision,
              });
            }
            setRecovered(true);
            setView((key) => key + 1);
          }
        } else {
          setRecoveryIssue(
            `Draft recovery is unavailable. ${message(recovery.reason)}`,
          );
        }
        setInitializing(false);
      },
    );
    return () => request.abort();
  }, []);

  const latest = list.find((entry) => entry.id === active?.id)?.revision;
  useEffect(() => {
    if (!active || !latest || latest <= active.revision || !dirty) return;
    const controller = new AbortController();
    void getGraphRevision(active.id, latest, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setConflict(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setIssue(message(error));
      });
    return () => controller.abort();
  }, [active, latest, dirty]);

  function reset(
    graph: Graph,
    revision: ActiveGraph | null = null,
    changed = false,
  ) {
    setHistory(newHistory(graph));
    setSaved(changed ? null : graph);
    setConflict(null);
    setActive(revision);
    setRecovered(false);
    setIssue(null);
    setView((key) => key + 1);
  }

  function canSwitch() {
    return (
      !busy &&
      !initializing &&
      (!dirty || window.confirm(t("Discard the unsaved graph edits?")))
    );
  }

  function start(graph: Graph, changed = false) {
    if (!canSwitch()) return false;
    reset(graph, null, changed);
    return true;
  }

  async function open(id: string) {
    if (!canSwitch()) return false;
    setIssue(null);
    setBusy("opening");
    try {
      const { graph, ...revision } = await getGraph(id);
      reset(graph, revision);
      await refreshProjects();
      return true;
    } catch (error) {
      setIssue(`Could not open graph. ${message(error)}`);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function refreshProjects() {
    try {
      setList(await listProjects());
    } catch (error) {
      setIssue(`Could not refresh projects. ${message(error)}`);
    }
  }

  async function hideProject() {
    if (!active || busy || dirty) return false;
    if (
      !window.confirm(
        t(
          "Hide “{name}” from Projects? It cannot be reopened here. Revisions and simulation records remain in the local database and backups.",
          { name: history.present.name },
        ),
      )
    )
      return false;
    setBusy("opening");
    try {
      await hideGraph(active.id, active.revision);
      reset(exampleGraph());
      await refreshProjects();
      return true;
    } catch (error) {
      setIssue(`Could not hide this project. ${message(error)}`);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function importBundle(file: File) {
    if (file.size > 32 * 1024 * 1024) {
      setIssue("Choose a JSON project bundle up to 32 MiB.");
      return false;
    }
    if (!canSwitch()) return false;
    setBusy("opening");
    setIssue(null);
    try {
      const { graph, ...revision } = await importProjectBundle(
        await file.text(),
      );
      reset(graph, revision);
      await refreshProjects();
      return true;
    } catch (error) {
      setIssue(`Could not import the project bundle. ${message(error)}`);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save(asCopy = false) {
    if (busy || initializing) return;
    setIssue(null);
    setBusy("saving");
    const original = history.present;
    const draft =
      asCopy && conflict
        ? {
            ...original,
            name: t("Copy of {name}", {
              name: Array.from(original.name).slice(0, 100).join(""),
            }),
          }
        : original;
    try {
      const { id, revision } = await saveGraph(draft, asCopy ? null : active);
      setConflict(null);
      if (draft !== original) setHistory((previous) => commit(previous, draft));
      setActive({ id, revision });
      setSaved(draft);
      setRecovered(false);
      await refreshProjects();
    } catch (error) {
      if (
        active &&
        !asCopy &&
        error instanceof ApiFailure &&
        error.status === 409
      ) {
        await refreshProjects();
      }
      setIssue(`Could not save graph. ${message(error)}`);
    } finally {
      setBusy(null);
    }
  }

  function apply(graph: Graph) {
    if (busy || initializing) return;
    setIssue(null);
    setHistory((previous) => commit(previous, graph));
  }

  function travel(direction: "undo" | "redo") {
    if (busy || initializing) return;
    setIssue(null);
    const target =
      direction === "undo" ? history.past.at(-1) : history.future[0];
    // Refit bulk position changes while preserving pan and zoom for a drag.
    if (target && target.positions !== history.present.positions) {
      let changed = 0;
      for (const { id } of target.nodes) {
        if (
          target.positions[id] !== history.present.positions[id] &&
          ++changed > 1
        ) {
          setView((key) => key + 1);
          break;
        }
      }
    }
    setHistory(direction === "undo" ? undo : redo);
  }

  return {
    graph: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    active,
    busy,
    initializing,
    dirty,
    recovered,
    autosave,
    recoveryIssue,
    conflict: dirty && conflict?.id === active?.id ? conflict : null,
    issue,
    list,
    view,
    apply,
    travel,
    setIssue,
    start,
    open,
    save,
    importBundle,
    hideProject,
    updateProject: (project: ProjectDetails) =>
      setList((projects) =>
        projects.map((entry) => (entry.id === project.id ? project : entry)),
      ),
  };
}
