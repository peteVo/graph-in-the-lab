import type { GraphRevision, GraphSummary } from "@graph-in-the-lab/contracts";
import { useEffect, useState } from "react";
import { getGraph, listGraphs, saveGraph } from "./api";
import { exampleGraph } from "./example";
import { commit, newHistory, redo, undo, type Graph } from "./graph";

type ActiveGraph = Omit<GraphRevision, "graph">;

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The graph request failed.";
}

export function useGraphWorkspace() {
  const [history, setHistory] = useState(() => newHistory(exampleGraph()));
  const [saved, setSaved] = useState<Graph | null>(history.present);
  const [active, setActive] = useState<ActiveGraph | null>(null);
  const [list, setList] = useState<GraphSummary[]>([]);
  const [busy, setBusy] = useState<"opening" | "saving" | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [issue, setIssue] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const dirty = saved !== history.present;

  useEffect(() => {
    const request = new AbortController();
    void listGraphs(request.signal)
      .then(setList)
      .catch((error: unknown) => {
        if (!request.signal.aborted)
          setIssue(`Could not list saved graphs. ${message(error)}`);
      })
      .finally(() => {
        if (!request.signal.aborted) setInitializing(false);
      });
    return () => request.abort();
  }, []);

  function reset(
    graph: Graph,
    revision: ActiveGraph | null = null,
    changed = false,
  ) {
    setHistory(newHistory(graph));
    setSaved(changed ? null : graph);
    setActive(revision);
    setIssue(null);
    setView((key) => key + 1);
  }

  function canSwitch() {
    return (
      !busy && (!dirty || window.confirm("Discard the unsaved graph edits?"))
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
      return true;
    } catch (error) {
      setIssue(`Could not open graph. ${message(error)}`);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (busy) return;
    setIssue(null);
    setBusy("saving");
    const draft = history.present;
    try {
      const { graph, ...revision } = await saveGraph(draft, active);
      setActive(revision);
      setSaved(draft);
      setList((summaries) => [
        ...summaries.filter((summary) => summary.id !== revision.id),
        { ...revision, name: graph.name },
      ]);
    } catch (error) {
      setIssue(`Could not save graph. ${message(error)}`);
    } finally {
      setBusy(null);
    }
  }

  function apply(graph: Graph) {
    if (busy === "opening") return;
    setIssue(null);
    setHistory((previous) => commit(previous, graph));
  }

  function travel(direction: "undo" | "redo") {
    if (busy === "opening") return;
    setIssue(null);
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
    issue,
    list,
    view,
    apply,
    travel,
    setIssue,
    start,
    open,
    save,
  };
}
