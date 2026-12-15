import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import GraphCanvas from "./GraphCanvas";
import GraphExplore, { type LayoutMethod } from "./GraphExplore";
import GraphFiles from "./GraphFiles";
import GraphGenerator from "./GraphGenerator";
import GraphInspector, { type EdgeDraft } from "./GraphInspector";
import GraphTables from "./GraphTables";
import { exampleGraph } from "./example";
import { requestLayout } from "./api";
import {
  appearance,
  exploreGraph,
  initialExploration,
  type Exploration,
} from "./exploration";
import {
  addNode,
  blankGraph,
  changeSettings,
  edgeProblem,
  moveNode,
  nextNodePosition,
  removeSelection,
  type Edge,
  type Graph,
  type Position,
  type Selection,
  type Settings,
} from "./graph";
import { useGraphWorkspace } from "./useGraphWorkspace";

type WorkspaceTool = "generator" | "files";

export default function GraphWorkspace() {
  const workspace = useGraphWorkspace();
  const { graph, active, busy } = workspace;
  const [picked, setPicked] = useState<Selection>(null);
  const [connection, setConnection] = useState<EdgeDraft | null>(null);
  const [view, setView] = useState<"canvas" | "table">("canvas");
  const [fit, setFit] = useState(0);
  const [tool, setTool] = useState<WorkspaceTool | null>(null);
  const [preview, setPreview] = useState<Graph | null>(null);
  const [explore, setExplore] = useState(false);
  const [filter, setFilter] = useState<Exploration>(initialExploration);
  const [layoutBusy, setLayoutBusy] = useState(false);
  const generatorButton = useRef<HTMLButtonElement>(null);
  const filesButton = useRef<HTMLButtonElement>(null);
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
  const editingUnavailable = opening || tool !== null || layoutBusy;
  const filtered = useMemo(() => exploreGraph(graph, filter), [graph, filter]);
  const displayedAppearance = useMemo(
    () => appearance(graph, filter),
    [graph, filter],
  );
  const visibleGraph = tool ? (preview ?? graph) : filtered;
  const visibleSelection =
    !tool &&
    (selection?.kind === "node"
      ? visibleGraph.nodes.some(({ id }) => id === selection.id)
      : selection?.kind === "edge" &&
        visibleGraph.edges.some(({ id }) => id === selection.id))
      ? selection
      : null;
  const example = !active && graph.attributes.example === "synthetic";
  const revision = active
    ? `Revision ${active.revision}`
    : example
      ? "Synthetic example"
      : "Draft";

  function showPreview(graph: Graph | null) {
    setPreview(graph);
    setFit((value) => value + 1);
  }

  function closeTool(restoreFocus = false) {
    if (restoreFocus)
      (tool === "files" ? filesButton : generatorButton).current?.focus();
    setTool(null);
    if (preview) showPreview(null);
  }

  function toggleTool(next: WorkspaceTool) {
    if (tool === next) {
      closeTool();
    } else {
      setTool(next);
      if (preview) showPreview(null);
      setConnection(null);
      workspace.setIssue(null);
    }
  }

  function usePreview() {
    if (preview && workspace.start(preview, true)) {
      (tool === "files" ? filesButton : generatorButton).current?.focus();
      resetView();
    }
  }

  function resetView() {
    setPicked(null);
    setConnection(null);
    setView("canvas");
    setFilter(initialExploration);
    closeTool();
  }

  async function applyLayout(method: LayoutMethod, seed: number) {
    if (editingUnavailable || busy) return;
    setLayoutBusy(true);
    workspace.setIssue(null);
    try {
      const { positions } = await requestLayout({ graph, method, seed });
      workspace.apply({ ...graph, positions });
      setFit((value) => value + 1);
    } catch (error) {
      workspace.setIssue(
        error instanceof Error
          ? error.message
          : "The layout could not be calculated.",
      );
    } finally {
      setLayoutBusy(false);
    }
  }

  function createNode(position?: Position) {
    if (editingUnavailable) return;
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
    if (!draft.source || !draft.target || editingUnavailable) return;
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
    if (editingUnavailable) return;
    if (connection && selection?.kind === "node") {
      if (connection.source) connect({ ...connection, target: selection.id });
      else setConnection({ source: selection.id, target: "" });
      return;
    }
    if (!connection) setPicked(selection);
  }

  function remove() {
    if (!visibleSelection || editingUnavailable) return;
    workspace.apply(removeSelection(graph, visibleSelection));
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
    if (
      (!event.metaKey && !event.ctrlKey) ||
      event.altKey ||
      editingUnavailable
    )
      return;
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
            disabled={Boolean(busy) || layoutBusy}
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
                    disabled={Boolean(busy) || layoutBusy}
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
            disabled={Boolean(busy) || layoutBusy}
          >
            Two communities
          </button>
        </div>
      </aside>

      <section className="graph-workarea" aria-labelledby="graph-title">
        <div className="workarea-header">
          <div className="document-title">
            <h2 id="graph-title">{visibleGraph.name}</h2>
            <p aria-live="polite">
              {preview
                ? tool === "files"
                  ? "File preview"
                  : "Generator preview"
                : opening
                  ? "Opening graph…"
                  : revision}
              {!preview && workspace.dirty && " · Unsaved edits"}
            </p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => void workspace.save()}
            disabled={
              tool !== null ||
              layoutBusy ||
              workspace.initializing ||
              Boolean(busy) ||
              Boolean(active && !workspace.dirty)
            }
          >
            {busy === "saving" ? "Saving…" : "Save graph"}
          </button>
        </div>

        <div className="view-toolbar" id="graph-tools" tabIndex={-1}>
          <div className="view-tools">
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
            <div className="view-options" role="group" aria-label="Graph tools">
              <button
                type="button"
                ref={generatorButton}
                aria-expanded={tool === "generator"}
                aria-controls={
                  tool === "generator" ? "generator-panel" : undefined
                }
                onClick={() => toggleTool("generator")}
                disabled={Boolean(busy) || layoutBusy}
              >
                Generate
              </button>
              <button
                type="button"
                ref={filesButton}
                aria-expanded={tool === "files"}
                aria-controls={tool === "files" ? "graph-files" : undefined}
                onClick={() => toggleTool("files")}
                disabled={Boolean(busy) || layoutBusy}
              >
                Graph files
              </button>
              <button
                type="button"
                aria-expanded={explore && !tool}
                aria-controls={
                  explore && !tool ? "graph-exploration" : undefined
                }
                disabled={Boolean(busy) || layoutBusy || tool !== null}
                onClick={() => setExplore(!explore)}
              >
                Explore
              </button>
            </div>
          </div>
          <div className="edit-tools" role="group" aria-label="Graph editing">
            <button
              type="button"
              onClick={() => createNode()}
              disabled={editingUnavailable}
            >
              Add node
            </button>
            <button
              type="button"
              aria-pressed={Boolean(connection)}
              disabled={editingUnavailable || !graph.nodes.length}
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
              disabled={editingUnavailable || !workspace.canUndo}
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => workspace.travel("redo")}
              disabled={editingUnavailable || !workspace.canRedo}
            >
              Redo
            </button>
          </div>
        </div>

        {tool === "generator" && (
          <GraphGenerator
            preview={preview}
            onPreview={showPreview}
            onUse={usePreview}
            onClose={() => closeTool(true)}
          />
        )}
        {tool === "files" && (
          <GraphFiles
            graph={graph}
            preview={preview}
            onPreview={showPreview}
            onUse={usePreview}
            onClose={() => closeTool(true)}
          />
        )}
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
              graph={visibleGraph}
              appearance={tool ? undefined : displayedAppearance}
              emptyMessage={
                !tool && graph.nodes.length > 0 && !visibleGraph.nodes.length
                  ? "No nodes match these filters"
                  : undefined
              }
              connecting={Boolean(connection)}
              disabled={editingUnavailable}
              fitToken={`${workspace.view}:${fit}`}
              selection={visibleSelection}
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
              graph={visibleGraph}
              selection={visibleSelection}
              onSelect={select}
              readOnly={tool !== null}
            />
          )}
        </div>

        <footer className="graph-status">
          <span>
            {visibleGraph.nodes.length}{" "}
            {visibleGraph.nodes.length === 1 ? "node" : "nodes"}
          </span>
          <span>
            {visibleGraph.edges.length}{" "}
            {visibleGraph.edges.length === 1 ? "edge" : "edges"}
          </span>
          <span>
            {visibleGraph.settings.directed ? "Directed" : "Undirected"}
          </span>
          <span>
            {visibleGraph.settings.weighted ? "Weighted" : "Unweighted"}
          </span>
          {!tool &&
            (filtered.nodes.length !== graph.nodes.length ||
              filtered.edges.length !== graph.edges.length) && (
              <span>
                Filtered from {graph.nodes.length} nodes and{" "}
                {graph.edges.length} edges
              </span>
            )}
        </footer>
      </section>

      {explore && !tool ? (
        <GraphExplore
          graph={graph}
          selection={visibleSelection}
          settings={filter}
          busy={layoutBusy || Boolean(busy)}
          onChange={setFilter}
          onLayout={(method, seed) => void applyLayout(method, seed)}
        />
      ) : (
        <GraphInspector
          graph={preview ?? graph}
          selection={visibleSelection}
          connection={connection}
          disabled={editingUnavailable}
          onGraphChange={workspace.apply}
          onSettingsChange={applySettings}
          onConnectionChange={setConnection}
          onConnect={() => connection && connect(connection)}
          onCancelConnect={() => setConnection(null)}
          onRemove={remove}
        />
      )}
    </main>
  );
}
