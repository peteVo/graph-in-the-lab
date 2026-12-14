import { useState, type KeyboardEvent } from "react";
import GraphCanvas from "./GraphCanvas";
import GraphInspector, { type EdgeDraft } from "./GraphInspector";
import GraphTables from "./GraphTables";
import { exampleGraph } from "./example";
import {
  addNode,
  blankGraph,
  changeSettings,
  edgeProblem,
  moveNode,
  nextNodePosition,
  removeSelection,
  type Edge,
  type Position,
  type Selection,
  type Settings,
} from "./graph";
import { useGraphWorkspace } from "./useGraphWorkspace";

export default function GraphWorkspace() {
  const workspace = useGraphWorkspace();
  const { graph, active, busy } = workspace;
  const [picked, setPicked] = useState<Selection>(null);
  const [connection, setConnection] = useState<EdgeDraft | null>(null);
  const [view, setView] = useState<"canvas" | "table">("canvas");
  const [fit, setFit] = useState(0);
  const selection =
    picked?.kind === "node" && graph.nodes.some(({ id }) => id === picked.id)
      ? picked
      : picked?.kind === "edge" &&
          graph.edges.some(({ id }) => id === picked.id)
        ? picked
        : null;
  const summaries = [...workspace.list].sort(
    (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const opening = busy === "opening";
  const example = !active && graph.attributes.example === "synthetic";
  const revision = active
    ? `Revision ${active.revision}`
    : example
      ? "Synthetic example"
      : "Unsaved graph";

  function resetView() {
    setPicked(null);
    setConnection(null);
    setView("canvas");
  }

  function createNode(position?: Position) {
    if (opening) return;
    if (graph.nodes.length >= 50_000) {
      workspace.setIssue(
        "This graph already has 50,000 nodes, the schema limit.",
      );
      return;
    }
    if (
      position &&
      (!Number.isFinite(position.x) || !Number.isFinite(position.y))
    )
      return;
    const id = crypto.randomUUID();
    workspace.apply(addNode(graph, id, position ?? nextNodePosition(graph)));
    setPicked({ kind: "node", id });
    setConnection(null);
    if (!position) setFit((value) => value + 1);
  }

  function connect(draft: EdgeDraft) {
    if (!draft.source || !draft.target || opening) return;
    const nodes = new Set(graph.nodes.map(({ id }) => id));
    if (!nodes.has(draft.source) || !nodes.has(draft.target)) {
      workspace.setIssue("Select two nodes that are still in this graph.");
      return;
    }
    if (graph.edges.length >= 200_000) {
      workspace.setIssue(
        "This graph already has 200,000 edges, the schema limit.",
      );
      return;
    }
    const edge: Edge = {
      id: crypto.randomUUID(),
      ...draft,
      weight: graph.settings.weighted ? 1 : null,
      attributes: {},
    };
    const edges = [...graph.edges, edge];
    const issue = edgeProblem(edges, graph.settings);
    if (issue) {
      workspace.setIssue(issue);
      setConnection(draft);
      return;
    }
    workspace.apply({ ...graph, edges });
    setConnection(null);
    setPicked({ kind: "edge", id: edge.id });
  }

  function select(selection: Selection) {
    if (opening) return;
    if (connection && selection?.kind === "node") {
      if (connection.source) connect({ ...connection, target: selection.id });
      else setConnection({ source: selection.id, target: "" });
      return;
    }
    if (!connection) setPicked(selection);
  }

  function remove() {
    if (!selection || opening) return;
    workspace.apply(removeSelection(graph, selection));
    setConnection(null);
    setPicked(null);
  }

  function applySettings(settings: Settings) {
    const issue = edgeProblem(graph.edges, settings);
    if (issue) {
      workspace.setIssue(issue);
      return;
    }
    workspace.apply(changeSettings(graph, settings));
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && connection) {
      setConnection(null);
      return;
    }
    if ((!event.metaKey && !event.ctrlKey) || event.altKey || opening) return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select, [contenteditable]")
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "z" || key === "y") {
      event.preventDefault();
      workspace.travel(key === "y" || event.shiftKey ? "redo" : "undo");
    }
  }

  function startBlank() {
    if (workspace.start(blankGraph())) resetView();
  }

  function startExample() {
    if (workspace.start(exampleGraph())) resetView();
  }

  return (
    <main
      className="workbench"
      aria-label="Graph workbench"
      onKeyDown={onKeyDown}
    >
      <a className="skip-link" href="#graph-tools">
        Skip to graph controls
      </a>
      <aside className="graph-library" aria-labelledby="graph-library-title">
        <div className="library-heading">
          <h2 id="graph-library-title">Graphs</h2>
          <button
            type="button"
            className="primary"
            onClick={startBlank}
            disabled={Boolean(busy)}
          >
            New graph
          </button>
        </div>
        <nav aria-label="Saved graphs">
          {workspace.initializing ? (
            <p className="library-hint">Loading saved graphs…</p>
          ) : summaries.length ? (
            <ul className="graph-list">
              {summaries.map((summary) => (
                <li key={summary.id}>
                  <button
                    type="button"
                    aria-current={
                      active?.id === summary.id ? "page" : undefined
                    }
                    className="library-graph"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void workspace
                        .open(summary.id)
                        .then((opened) => opened && resetView())
                    }
                  >
                    <span>{summary.name}</span>
                    <small>Rev {summary.revision}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="library-hint">Saved graphs appear here.</p>
          )}
        </nav>
        <div className="library-example">
          <h3>Example</h3>
          <button
            type="button"
            className="library-graph"
            onClick={startExample}
            disabled={Boolean(busy)}
          >
            Two communities
          </button>
        </div>
      </aside>

      <section className="graph-workarea" aria-labelledby="graph-title">
        <div className="workarea-header">
          <div className="document-title">
            <h2 id="graph-title">{graph.name}</h2>
            <p aria-live="polite">
              {busy === "opening" ? "Opening graph…" : revision}
              {workspace.dirty && " · Unsaved edits"}
            </p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => void workspace.save()}
            disabled={
              workspace.initializing ||
              Boolean(busy) ||
              Boolean(active && !workspace.dirty)
            }
          >
            {busy === "saving" ? "Saving…" : "Save graph"}
          </button>
        </div>

        <div className="view-toolbar" id="graph-tools" tabIndex={-1}>
          <div className="view-options" role="group" aria-label="Graph view">
            <button
              type="button"
              aria-pressed={view === "canvas"}
              onClick={() => setView("canvas")}
            >
              Canvas
            </button>
            <button
              type="button"
              aria-pressed={view === "table"}
              onClick={() => setView("table")}
            >
              Data table
            </button>
          </div>
          <div className="edit-tools" role="group" aria-label="Graph editing">
            <button
              type="button"
              onClick={() => createNode()}
              disabled={opening}
            >
              Add node
            </button>
            <button
              type="button"
              aria-pressed={Boolean(connection)}
              disabled={opening || !graph.nodes.length}
              onClick={() =>
                setConnection(
                  connection
                    ? null
                    : {
                        source: selection?.kind === "node" ? selection.id : "",
                        target: "",
                      },
                )
              }
            >
              Connect
            </button>
            <button
              type="button"
              onClick={() => workspace.travel("undo")}
              disabled={opening || !workspace.canUndo}
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => workspace.travel("redo")}
              disabled={opening || !workspace.canRedo}
            >
              Redo
            </button>
          </div>
        </div>

        {workspace.issue && (
          <p className="graph-issue" role="alert">
            {workspace.issue}
          </p>
        )}
        {connection && (
          <p className="connect-guidance">
            {connection.source
              ? "Select the second node or use the Inspector."
              : "Select the first node or use the Inspector."}
          </p>
        )}

        <div className="graph-view">
          <div
            className="canvas-view"
            data-hidden={view !== "canvas"}
            inert={view !== "canvas"}
          >
            <GraphCanvas
              graph={graph}
              connecting={Boolean(connection)}
              disabled={opening}
              fitToken={`${workspace.view}:${fit}`}
              selection={selection}
              onSelect={select}
              onCreate={createNode}
              onMove={(id, position) => {
                if (
                  Number.isFinite(position.x) &&
                  Number.isFinite(position.y)
                ) {
                  workspace.apply(moveNode(graph, id, position));
                  setPicked({ kind: "node", id });
                }
              }}
              onRemove={remove}
              onShowTable={() => setView("table")}
            />
          </div>
          {view === "table" && (
            <GraphTables
              graph={graph}
              selection={selection}
              onSelect={select}
            />
          )}
        </div>

        <footer className="graph-status">
          <span>
            {graph.nodes.length} {graph.nodes.length === 1 ? "node" : "nodes"}
          </span>
          <span>
            {graph.edges.length} {graph.edges.length === 1 ? "edge" : "edges"}
          </span>
          <span>{graph.settings.directed ? "Directed" : "Undirected"}</span>
          <span>{graph.settings.weighted ? "Weighted" : "Unweighted"}</span>
        </footer>
      </section>

      <GraphInspector
        graph={graph}
        selection={selection}
        connection={connection}
        disabled={opening}
        onGraphChange={workspace.apply}
        onSettingsChange={applySettings}
        onConnectionChange={setConnection}
        onConnect={() => connection && connect(connection)}
        onCancelConnect={() => setConnection(null)}
        onRemove={remove}
      />
    </main>
  );
}
