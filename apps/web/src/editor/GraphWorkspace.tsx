import { preservePins, resolveBookmark } from "./bookmarks";
import type { MarkState } from "./BookmarkControls";
import GraphReadiness from "./GraphReadiness";
import ShareContents from "./ShareContents";
import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import CommandPalette, { type WorkbenchCommand } from "./CommandPalette";
import GraphAlgorithms from "./GraphAlgorithms";

import RecentWork from "./RecentWork";
import GraphCanvas, { type CameraPose } from "./GraphCanvas";
import GraphExplore, { type LayoutMethod } from "./GraphExplore";
import GraphFiles from "./GraphFiles";
import GraphGenerator from "./GraphGenerator";
import GraphInspector, { type EdgeDraft } from "./GraphInspector";
import {
  simulationAppearance,
  type SimulationReplay,
} from "./simulationReplay";

import GraphTables from "./GraphTables";

import WorkbenchHelp from "./WorkbenchHelp";
import { examples } from "./exampleGallery";
import { algorithmAppearance, type AlgorithmFrame } from "./algorithmReplay";
import { cancelLayout, projectBackupURL, requestLayout } from "./api";
import { communityColors } from "./communityColors";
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
import type { CanvasTheme } from "./useWorkbenchTheme";
import { workbenchText as text } from "./workbenchStrings";

type WorkspacePanel =
  | "generator"
  | "ml"
  | "biology"
  | "files"
  | "project"
  | "analytics"
  | "algorithms"
  | "simulation"
  | "experiments"
  | "structure"
  | "help";

const previewTitles = {
  files: "File preview",
  generator: "Generator preview",
  biology: "Biology preview",
  ml: "Graph ML preview",
};

const GraphStructure = lazy(() => import("./GraphStructure"));
const GraphAnalytics = lazy(() => import("./GraphAnalytics"));
const ProjectPanel = lazy(() => import("./ProjectPanel"));
const ConflictReview = lazy(() => import("./ConflictReview"));
const BiologyPanel = lazy(() => import("./BiologyPanel"));
const GraphSimulation = lazy(() => import("./GraphSimulation"));
const GraphLearning = lazy(() => import("./GraphLearning"));

export default function GraphWorkspace({ theme }: { theme: CanvasTheme }) {
  const display = useMessages(shellMessages);
  const { t } = display;
  function formatIssue(issue: string) {
    const end = issue.indexOf(". ");
    return end < 0 || t(issue) !== issue
      ? t(issue)
      : t(issue.slice(0, end + 1)) + " " + t(issue.slice(end + 2));
  }
  const workspace = useGraphWorkspace();
  const { graph, active, busy } = workspace;
  const [marks, setMarks] = useState<MarkState>({ bookmark: null, pins: [] });
  const [picked, setPicked] = useState<Selection>(null);
  const [connection, setConnection] = useState<EdgeDraft | null>(null);
  const [view, setView] = useState<"canvas" | "table">("canvas");
  const [fit, setFit] = useState(0);
  const [panel, setPanel] = useState<WorkspacePanel | null>(null);
  const [preview, setPreview] = useState<Graph | null>(null);
  const [previewGroups, setPreviewGroups] = useState<string[][] | null>(null);
  const previewAppearance = useMemo(() => {
    if (preview && panel === "ml")
      return appearance(
        preview,
        {
          ...initialExploration,
          color:
            preview.attributes.model === "navigation-1" ||
            preview.attributes.model === "linear-scm-1"
              ? "role"
              : preview.attributes.embedding
                ? "cluster"
                : preview.attributes.classifier
                  ? "prediction"
                  : "split",
        },
        theme,
      );
    if (!preview || panel !== "biology") return undefined;
    if (previewGroups)
      return {
        ...appearance(preview, initialExploration, theme),
        ...communityColors(previewGroups, theme),
      };
    if (preview.attributes.model === "food-web-1") {
      return appearance(
        preview,
        { ...initialExploration, color: "outcome" },
        theme,
      );
    }
    if (preview.attributes.model === "token-balance-1") {
      return appearance(
        preview,
        { ...initialExploration, color: "kind" },
        theme,
      );
    }
    return undefined;
  }, [panel, preview, previewGroups, theme]);
  const [explore, setExplore] = useState(false);
  const [filter, setFilter] = useState<Exploration>(initialExploration);
  const camera = useRef<() => CameraPose | undefined>(null);
  const pendingCamera = useRef<CameraPose | undefined>(undefined);
  const [resumeId, setResumeId] = useState<string>();
  const [prior, setPrior] = useState<{
    graph: Graph;
    selection: Selection;
    view: typeof view;
    filter: Exploration;
    marks: MarkState;
    explore: boolean;
    camera?: CameraPose;
  }>();
  const [layoutJob, setLayoutJob] = useState<string | null>(null);
  const layoutBusy = layoutJob !== null;
  const activeLayout = useRef<string | null>(null);
  useEffect(
    () => () => {
      const job = activeLayout.current;
      if (job) {
        activeLayout.current = null;
        void cancelLayout(job).catch(() => undefined);
      }
    },
    [],
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const libraryToggle = useRef<HTMLButtonElement>(null);
  const [replay, setReplay] = useState<SimulationReplay | null>(null);
  const [animation, setAnimation] = useState<AlgorithmFrame | null>(null);
  const [groups, setGroups] = useState<string[][] | null>(null);
  const [playbackDetails, setPlaybackDetails] = useState<HTMLElement | null>(
    null,
  );
  const mlButton = useRef<HTMLButtonElement>(null);
  const biologyButton = useRef<HTMLButtonElement>(null);
  const generatorButton = useRef<HTMLButtonElement>(null);
  const filesButton = useRef<HTMLButtonElement>(null);
  const projectButton = useRef<HTMLButtonElement>(null);
  const analyticsButton = useRef<HTMLButtonElement>(null);
  const algorithmsButton = useRef<HTMLButtonElement>(null);
  const experimentsButton = useRef<HTMLButtonElement>(null);
  const simulationButton = useRef<HTMLButtonElement>(null);
  const structureButton = useRef<HTMLButtonElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const toolButtons = {
    files: filesButton,
    generator: generatorButton,
    biology: biologyButton,
    ml: mlButton,
  };
  const tool =
    panel === "files" ||
    panel === "generator" ||
    panel === "biology" ||
    panel === "ml"
      ? panel
      : null;
  const animationOpen = panel === "algorithms";
  const experiments = panel === "experiments";
  const simulationOpen = panel === "simulation" || experiments;
  const playbackOpen = animationOpen || simulationOpen;
  const snapshot = simulationOpen ? replay : null;
  const selection =
    picked?.kind === "node" && graph.nodes.some(({ id }) => id === picked.id)
      ? picked
      : picked?.kind === "edge" &&
          graph.edges.some(({ id }) => id === picked.id)
        ? picked
        : null;
  const project = workspace.list.find(({ id }) => id === active?.id);
  const opening = busy === "opening";
  const editingUnavailable =
    Boolean(busy) ||
    workspace.initializing ||
    tool !== null ||
    layoutBusy ||
    playbackOpen;
  const switchingUnavailable =
    Boolean(busy) || workspace.initializing || layoutBusy;
  const resolved = useMemo(
    () => resolveBookmark(graph, marks.bookmark, marks.pins),
    [graph, marks],
  );
  const filtered = useMemo(
    () => exploreGraph(resolved.graph, filter),
    [resolved.graph, filter],
  );
  const displayedAppearance = useMemo(() => {
    const base = appearance(
      { nodes: graph.nodes, edges: graph.edges },
      filter,
      theme,
    );
    return panel === "structure" && groups
      ? { ...base, ...communityColors(groups, theme) }
      : base;
  }, [graph.nodes, graph.edges, filter, theme, panel, groups]);
  const animatedAppearance = useMemo(
    () => algorithmAppearance(animation, theme),
    [animation, theme],
  );
  const simulationStyle = useMemo(
    () => simulationAppearance(snapshot?.frame, theme, display),
    [snapshot, theme, display],
  );
  const visibleGraph = playbackOpen
    ? (snapshot?.graph ?? graph)
    : tool
      ? (preview ?? graph)
      : filtered;
  const visibleSelection =
    !tool &&
    !playbackOpen &&
    (selection?.kind === "node"
      ? visibleGraph.nodes.some(({ id }) => id === selection.id)
      : selection?.kind === "edge" &&
        visibleGraph.edges.some(({ id }) => id === selection.id))
      ? selection
      : null;
  const exampleType = graph.attributes.example;
  const example =
    !active &&
    (exampleType === "synthetic" ||
      exampleType === "pathways" ||
      exampleType === "routes");
  const guideStep = active
    ? workspace.dirty
      ? 3
      : 4
    : example
      ? 0
      : graph.nodes.length < 2
        ? 1
        : graph.edges.length
          ? 3
          : 2;
  const revision = active
    ? `${t("Revision")} ${active.revision}`
    : example
      ? t("Synthetic example")
      : t("Draft");

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (!event.repeat) setPaletteOpen((previous) => !previous);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  function showPreview(
    graph: Graph | null,
    partition: string[][] | null = null,
  ) {
    setPreviewGroups(partition);
    setPreview(graph);
    setFit((value) => value + 1);
  }

  function closeTool(restoreFocus = false) {
    if (restoreFocus && tool) toolButtons[tool].current?.focus();
    setPanel(null);
    if (preview) showPreview(null);
  }

  function returnToGraph() {
    if (!prior || prior.graph !== graph) return;
    closeTool();
    setPicked(prior.selection);
    setFilter(prior.filter);
    setExplore(prior.explore);
    setMarks(prior.marks);
    setView(prior.view);
    pendingCamera.current = prior.camera;
    setFit((value) => value + 1);
    setPrior(undefined);
    document.getElementById("graph-tools")?.focus();
  }

  function togglePanel(next: WorkspacePanel, recordId?: string) {
    setResumeId(recordId);
    if (panel === next && !recordId) {
      closeTool();
    } else {
      if (
        [
          "analytics",
          "structure",
          "algorithms",
          "simulation",
          "experiments",
        ].includes(next) &&
        !playbackOpen &&
        panel !== "structure" &&
        panel !== "analytics"
      ) {
        setPrior({
          graph,
          selection,
          view,
          filter,
          marks,
          explore,
          camera: camera.current?.(),
        });
      }
      setPanel(next);
      if (
        next === "algorithms" ||
        next === "simulation" ||
        next === "experiments"
      )
        setView("canvas");
      if (preview) showPreview(null);
      setConnection(null);
      workspace.setIssue(null);
    }
  }

  function usePreview() {
    if (preview && workspace.start(preview, true)) {
      if (tool) toolButtons[tool].current?.focus();
      resetView();
    }
  }

  function resetView() {
    setPrior(undefined);
    pendingCamera.current = undefined;
    setPicked(null);
    setConnection(null);
    setView("canvas");
    setFilter(initialExploration);
    setMarks({ bookmark: null, pins: [] });
    closeTool();
  }

  async function applyLayout(method: LayoutMethod, seed: number) {
    if (editingUnavailable || busy) return;
    const job = crypto.randomUUID();
    activeLayout.current = job;
    setLayoutJob(job);
    workspace.setIssue(null);
    try {
      const { positions } = await requestLayout({ graph, method, seed }, job);
      if (activeLayout.current !== job) return;
      workspace.apply({
        ...graph,
        positions: preservePins(graph, marks.pins, positions),
      });
      setFit((value) => value + 1);
    } catch (error) {
      if (activeLayout.current !== job) return;
      workspace.setIssue(
        error instanceof Error
          ? error.message
          : "The layout could not be calculated.",
      );
    } finally {
      activeLayout.current = null;
      setLayoutJob(null);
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
    if (!workspace.start(blankGraph())) return false;
    resetView();
    return true;
  }

  function startExample(graph: Graph) {
    if (workspace.start(graph)) resetView();
  }

  function toggleConnect() {
    setConnection(
      connection
        ? null
        : {
            source: selection?.kind === "node" ? selection.id : "",
            target: "",
          },
    );
  }

  function runGuideStep() {
    if (guideStep === 4) {
      togglePanel("experiments");
      experimentsButton.current?.focus();
    } else if (guideStep === 0) {
      if (startBlank()) setPanel("help");
    } else if (guideStep === 1) {
      createNode();
    } else if (guideStep === 2) {
      // The guide asks for two explicit choices, even after adding a node.
      setPicked(null);
      setView("table");
      setConnection({ source: "", target: "" });
    } else {
      void workspace.save();
    }
  }

  const commands: WorkbenchCommand[] = [
    {
      id: "blank",
      label: t(text.newGraph),
      run: startBlank,
      disabled: switchingUnavailable,
    },
    {
      id: "node",
      label: t(text.addNode),
      run: () => createNode(),
      disabled: editingUnavailable,
    },
    {
      id: "connect",
      label: t(text.connect),
      run: toggleConnect,
      disabled: editingUnavailable || !graph.nodes.length,
    },
    {
      id: "save",
      label: t(text.saveGraph),
      run: () => void workspace.save(),
      disabled: editingUnavailable || Boolean(active && !workspace.dirty),
    },
    {
      id: "table",
      disabled: opening,
      label: t(text.editTable),
      run: () => setView("table"),
    },
    {
      id: "canvas",
      disabled: opening,
      label: t(text.showCanvas),
      run: () => setView("canvas"),
    },
    {
      id: "ml",
      label: t(text.ml),
      run: () => togglePanel("ml"),
      disabled: switchingUnavailable,
    },
    {
      id: "biology",
      label: t(text.biology),
      run: () => togglePanel("biology"),
      disabled: switchingUnavailable,
    },
    {
      id: "generate",
      label: t(text.generate),
      run: () => togglePanel("generator"),
      disabled: switchingUnavailable,
    },
    {
      id: "files",
      label: t(text.files),
      run: () => togglePanel("files"),
      disabled: switchingUnavailable,
    },
    {
      id: "explore",
      label: t(text.explore),
      run: () => {
        closeTool();
        setExplore(true);
      },
      disabled: switchingUnavailable,
    },
    {
      id: "analytics",
      label: t(text.analytics),
      run: () => togglePanel("analytics"),
      disabled: switchingUnavailable,
    },
    {
      id: "algorithms",
      label: t(text.algorithms),
      run: () => togglePanel("algorithms"),
      disabled: switchingUnavailable,
    },
    {
      id: "simulation",
      label: t(text.simulation),
      run: () => togglePanel("simulation"),
      disabled: switchingUnavailable,
    },
    {
      id: "experiments",
      label: t(text.experiments),
      run: () => togglePanel("experiments"),
      disabled: switchingUnavailable,
    },
    {
      id: "structure",
      label: t(text.structure),
      run: () => togglePanel("structure"),
      disabled: switchingUnavailable,
    },
    {
      id: "project",
      label: t(text.project),
      run: () => togglePanel("project"),
      disabled: !project || switchingUnavailable,
    },
    { id: "help", label: t(text.helpTitle), run: () => togglePanel("help") },
    ...examples.map((entry, index) => ({
      id: `example-${index}`,
      label: t(entry.title),
      run: () => startExample(entry.graph()),
      disabled: switchingUnavailable,
    })),
  ];

  return (
    <main
      className="workbench"
      aria-label={t("Graph workbench")}
      onKeyDown={onKeyDown}
    >
      <a className="skip-link" href="#graph-tools">
        {t("Skip to graph controls")}
      </a>
      {paletteOpen && (
        <CommandPalette
          commands={commands}
          onClose={() => setPaletteOpen(false)}
        />
      )}
      <aside className="graph-library" aria-labelledby="graph-library-title">
        <div className="library-heading">
          <h2 id="graph-library-title">{t("Projects")}</h2>
          <button
            type="button"
            className="primary"
            onClick={startBlank}
            disabled={switchingUnavailable}
          >
            {t(text.newGraph)}
          </button>
        </div>
        <nav aria-label={t("Saved graphs")}>
          {workspace.initializing ? (
            <p className="library-hint">{t("Loading saved graphs…")}</p>
          ) : workspace.list.length ? (
            <>
              <button
                type="button"
                className="library-toggle"
                ref={libraryToggle}
                aria-controls="saved-graph-list"
                aria-expanded={libraryOpen}
                onClick={() => setLibraryOpen(!libraryOpen)}
              >
                {t("Saved graphs")} ({workspace.list.length})
              </button>
              <ul className="graph-list" id="saved-graph-list">
                {workspace.list.map((summary) => (
                  <li key={summary.id}>
                    <button
                      type="button"
                      aria-current={
                        active?.id === summary.id ? "page" : undefined
                      }
                      className="library-graph"
                      disabled={switchingUnavailable}
                      onClick={() =>
                        void workspace.open(summary.id).then((opened) => {
                          if (!opened) return;
                          resetView();
                          setLibraryOpen(false);
                          if (libraryToggle.current?.offsetWidth)
                            libraryToggle.current.focus();
                        })
                      }
                    >
                      <span>{summary.name}</span>
                      <small>
                        {t("Rev")} {summary.revision}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <button
              type="button"
              className="library-guide"
              aria-expanded={panel === "help"}
              aria-controls={panel === "help" ? "workbench-help" : undefined}
              onClick={() => togglePanel("help")}
            >
              {t(text.firstGraph)}
            </button>
          )}
        </nav>
        <RecentWork
          projects={workspace.list}
          active={active}
          dirty={workspace.dirty}
          graphName={graph.name}
          disabled={switchingUnavailable}
          onOpen={(id) =>
            void workspace.open(id).then((opened) => opened && resetView())
          }
          onExperiment={(id) => togglePanel("experiments", id)}
          onSimulation={(id) => togglePanel("simulation", id)}
        />
        <details className="project-transfer">
          <summary>{t("Import and backup")}</summary>
          <label className="edit-field">
            <span>{t("Import project bundle")}</span>
            <input
              type="file"
              accept=".json,application/json"
              disabled={switchingUnavailable}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file)
                  void workspace
                    .importBundle(file)
                    .then((opened) => opened && resetView());
              }}
            />
          </label>
          <p>
            {t(
              "Backups include drafts, hidden projects, and saved results. Keep the file private.",
            )}
          </p>
          <ShareContents kind="backup" />
          <a href={projectBackupURL} download>
            {t("Download library backup")}
          </a>
        </details>
        <details className="library-example">
          <summary>{t(text.examples)}</summary>
          <ul className="example-list">
            {examples.map((entry) => (
              <li key={entry.title}>
                <button
                  type="button"
                  className="library-graph"
                  onClick={() => startExample(entry.graph())}
                  disabled={switchingUnavailable}
                >
                  {t(entry.title)}
                </button>
                <p>{t(entry.description)}</p>
              </li>
            ))}
          </ul>
        </details>
      </aside>

      <section
        className="graph-workarea"
        aria-labelledby={experiments && !snapshot ? undefined : "graph-title"}
      >
        <div className="workarea-header">
          <div className="document-title">
            <h2 id="graph-title">{visibleGraph.name}</h2>
            <p aria-live="polite">
              {snapshot
                ? t("Simulation snapshot · Read only")
                : preview
                  ? tool
                    ? t(previewTitles[tool])
                    : t("Preview")
                  : opening
                    ? t("Opening graph…")
                    : revision}
              {!snapshot &&
                !preview &&
                workspace.dirty &&
                t(" · Unsaved edits")}
              {!snapshot &&
                !preview &&
                workspace.dirty &&
                workspace.autosave.stored &&
                t(" · Draft autosaved")}
              {!snapshot &&
                !preview &&
                workspace.recovered &&
                t(" · Recovered draft")}
            </p>
            {!snapshot && !preview && (
              <div className="button-pair">
                <ShareContents kind="revision" />
                <GraphReadiness graph={graph} />
              </div>
            )}
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => void workspace.save()}
            disabled={
              simulationOpen ||
              tool !== null ||
              layoutBusy ||
              workspace.initializing ||
              Boolean(busy) ||
              Boolean(active && !workspace.dirty)
            }
          >
            {busy === "saving" ? t("Saving…") : t("Save graph")}
          </button>
        </div>

        <div className="view-toolbar" id="graph-tools" tabIndex={-1}>
          <div className="view-tools">
            <div
              className="view-options"
              role="group"
              aria-label={t("Graph view")}
            >
              <button
                type="button"
                disabled={opening}
                aria-pressed={view === "canvas"}
                onClick={() => setView("canvas")}
              >
                {t("Canvas")}
              </button>
              <button
                type="button"
                disabled={opening}
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
              >
                {t("Data table")}
              </button>
            </div>
            <div
              className="view-options"
              role="group"
              aria-label={t("Graph tools")}
            >
              <button
                type="button"
                ref={generatorButton}
                aria-expanded={tool === "generator"}
                aria-controls={
                  tool === "generator" ? "generator-panel" : undefined
                }
                onClick={() => togglePanel("generator")}
                disabled={Boolean(busy) || layoutBusy}
              >
                {t("Generate")}
              </button>
              <button
                type="button"
                ref={filesButton}
                aria-expanded={tool === "files"}
                aria-controls={tool === "files" ? "graph-files" : undefined}
                onClick={() => togglePanel("files")}
                disabled={Boolean(busy) || layoutBusy}
              >
                {t("Graph files")}
              </button>
              <button
                type="button"
                aria-expanded={explore && !tool && !playbackOpen}
                aria-controls={
                  explore && !tool && !playbackOpen
                    ? "graph-exploration"
                    : undefined
                }
                disabled={
                  Boolean(busy) || layoutBusy || tool !== null || playbackOpen
                }
                onClick={() => setExplore(!explore)}
              >
                {t("Explore")}
              </button>
              <button
                type="button"
                ref={analyticsButton}
                aria-expanded={panel === "analytics"}
                aria-controls={
                  panel === "analytics" ? "graph-analytics" : undefined
                }
                disabled={switchingUnavailable}
                onClick={() => togglePanel("analytics")}
              >
                {t("Analytics")}
              </button>
              <button
                type="button"
                ref={algorithmsButton}
                aria-expanded={animationOpen}
                aria-controls={animationOpen ? "graph-algorithms" : undefined}
                disabled={switchingUnavailable}
                onClick={() => togglePanel("algorithms")}
              >
                {t("Algorithms")}
              </button>
              <button
                type="button"
                ref={structureButton}
                aria-expanded={panel === "structure"}
                aria-controls={
                  panel === "structure" ? "graph-structure" : undefined
                }
                disabled={switchingUnavailable}
                onClick={() => togglePanel("structure")}
              >
                {t("Structure")}
              </button>
              <button
                type="button"
                ref={simulationButton}
                aria-expanded={panel === "simulation"}
                aria-controls={
                  panel === "simulation" ? "graph-simulation" : undefined
                }
                disabled={switchingUnavailable}
                onClick={() => togglePanel("simulation")}
              >
                {t("Simulate")}
              </button>
              <button
                type="button"
                ref={experimentsButton}
                aria-expanded={experiments}
                aria-controls={experiments ? "graph-simulation" : undefined}
                disabled={switchingUnavailable}
                onClick={() => togglePanel("experiments")}
              >
                {t("Experiments")}
              </button>
              <button
                type="button"
                ref={biologyButton}
                aria-expanded={tool === "biology"}
                aria-controls={
                  tool === "biology" ? "biology-sources" : undefined
                }
                disabled={switchingUnavailable}
                onClick={() => togglePanel("biology")}
              >
                {t("Biology")}
              </button>
              <button
                type="button"
                ref={mlButton}
                aria-expanded={tool === "ml"}
                aria-controls={tool === "ml" ? "graph-learning" : undefined}
                disabled={switchingUnavailable}
                onClick={() => togglePanel("ml")}
              >
                {t("Graph ML")}
              </button>
              <button
                type="button"
                ref={projectButton}
                aria-expanded={panel === "project"}
                aria-controls={
                  panel === "project" ? "project-panel" : undefined
                }
                disabled={!project || switchingUnavailable}
                onClick={() => togglePanel("project")}
              >
                {t("Project")}
              </button>
              <button
                type="button"
                ref={helpButton}
                aria-expanded={panel === "help"}
                aria-controls={panel === "help" ? "workbench-help" : undefined}
                onClick={() => togglePanel("help")}
              >
                {t(text.help)}
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-keyshortcuts="Control+K Meta+K"
                onClick={() => setPaletteOpen(true)}
              >
                {t(text.commands)}
              </button>
            </div>
          </div>
          <div
            className="edit-tools"
            role="group"
            aria-label={t("Graph editing")}
          >
            <button
              type="button"
              onClick={() => createNode()}
              disabled={editingUnavailable}
            >
              {t(text.addNode)}
            </button>
            <button
              type="button"
              aria-pressed={Boolean(connection)}
              disabled={editingUnavailable || !graph.nodes.length}
              onClick={toggleConnect}
            >
              {t(text.connect)}
            </button>
            <button
              type="button"
              onClick={() => workspace.travel("undo")}
              disabled={editingUnavailable || !workspace.canUndo}
            >
              {t("Undo")}
            </button>
            <button
              type="button"
              onClick={() => workspace.travel("redo")}
              disabled={editingUnavailable || !workspace.canRedo}
            >
              {t("Redo")}
            </button>
          </div>
        </div>

        {prior?.graph === graph && !tool && (
          <div className="bookmark-status">
            <button
              type="button"
              disabled={switchingUnavailable}
              onClick={returnToGraph}
            >
              {t("Return to previous graph view")}
            </button>
            <span>
              {graph.name} ·{" "}
              {t(prior.view === "table" ? "Data table" : "Canvas")}{" "}
              {prior.selection?.id}
            </span>
          </div>
        )}
        {tool === "ml" && (
          <Suspense
            fallback={<p role="status">{t("Loading graph learning…")}</p>}
          >
            <GraphLearning
              theme={theme}
              onPreview={showPreview}
              onUse={usePreview}
              onClose={() => closeTool(true)}
            />
          </Suspense>
        )}
        {tool === "biology" && (
          <Suspense
            fallback={<p role="status">{t("Loading biology tools…")}</p>}
          >
            <BiologyPanel
              graph={graph}
              onPreview={showPreview}
              onUse={usePreview}
              onClose={() => closeTool(true)}
            />
          </Suspense>
        )}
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
        {panel === "analytics" && (
          <Suspense fallback={<p role="status">{t("Analytics")}…</p>}>
            <GraphAnalytics
              revision={workspace.dirty ? undefined : active?.revision}
              graph={graph}
              visible={filtered}
              onClose={() => {
                setPanel(null);
                analyticsButton.current?.focus();
              }}
            />
          </Suspense>
        )}
        {animationOpen && (
          <GraphAlgorithms
            revision={workspace.dirty ? undefined : active?.revision}
            graph={graph}
            onFrame={setAnimation}
            details={playbackDetails}
            close={() => {
              setPanel(null);
              algorithmsButton.current?.focus();
            }}
          />
        )}
        {simulationOpen && (
          <Suspense
            fallback={
              <p role="status">{t("Loading simulations and experiments…")}</p>
            }
          >
            <GraphSimulation
              key={panel + ":" + (resumeId ?? "")}
              initialId={resumeId}
              experiments={experiments}
              onBranch={(branch) => {
                if (workspace.start(branch, true)) resetView();
              }}
              projects={workspace.list}
              theme={theme}
              graph={graph}
              project={workspace.dirty ? null : active}
              details={playbackDetails}
              onReplay={setReplay}
              close={() => {
                setPanel(null);
                (experiments
                  ? experimentsButton
                  : simulationButton
                ).current?.focus();
              }}
            />
          </Suspense>
        )}
        {panel === "structure" && (
          <Suspense fallback={<p role="status">{t("Structure")}…</p>}>
            <GraphStructure
              revision={workspace.dirty ? undefined : active?.revision}
              graph={graph}
              visible={filtered}
              onGroups={setGroups}
              onClose={() => {
                setPanel(null);
                structureButton.current?.focus();
              }}
            />
          </Suspense>
        )}
        {panel === "help" && (
          <WorkbenchHelp
            step={guideStep}
            disabled={switchingUnavailable}
            doStep={runGuideStep}
            close={() => {
              setPanel(null);
              helpButton.current?.focus();
            }}
          />
        )}
        {panel === "project" && project && active && (
          <Suspense fallback={<p role="status">{t("Project")}…</p>}>
            <ProjectPanel
              graph={graph}
              visible={filtered}
              apply={workspace.apply}
              projects={workspace.list}
              key={project.id + ":" + active.revision}
              revision={active.revision}
              onBranch={(branch) => {
                if (workspace.start(branch, true)) resetView();
              }}
              project={project}
              selection={visibleSelection}
              onMarks={(next) => {
                if (next.bookmark && !marks.bookmark)
                  setFilter({
                    ...filter,
                    query: "",
                    minimumWeight: null,
                    scope: null,
                  });
                setMarks(next);
              }}
              state={{
                ...marks,
                query: filter.query,
                minimum_weight: filter.minimumWeight,
                scope: filter.scope,
                radius: filter.radius,
                direction: filter.direction,
                labels: filter.labels,
                weights: filter.weights,
                color: filter.color,
                size: filter.size,
                display: view,
              }}
              dirty={workspace.dirty}
              disabled={switchingUnavailable}
              onProject={workspace.updateProject}
              onView={({
                minimum_weight,
                display,
                bookmark,
                pins,
                ...settings
              }) => {
                setMarks({ bookmark, pins });
                setPicked(null);
                setFilter({ ...settings, minimumWeight: minimum_weight });
                setView(display);
                setExplore(true);
                setPanel(null);
                projectButton.current?.focus();
              }}
              onHide={() =>
                void workspace.hideProject().then((hidden) => {
                  if (hidden) {
                    setPanel(null);
                    resetView();
                  }
                })
              }
              onSaveCopy={() => void workspace.save(true)}
              onClose={() => {
                setPanel(null);
                projectButton.current?.focus();
              }}
            />
          </Suspense>
        )}
        {workspace.conflict && active && !tool && !playbackOpen && (
          <Suspense fallback={null}>
            <ConflictReview
              latest={workspace.conflict}
              draft={graph}
              base={active.revision}
              disabled={switchingUnavailable}
              keepBoth={() => void workspace.save(true)}
              open={() =>
                void workspace
                  .open(active.id)
                  .then((opened) => opened && resetView())
              }
            />
          </Suspense>
        )}
        {workspace.issue && (
          <p className="graph-issue" role="alert">
            {formatIssue(workspace.issue)}
          </p>
        )}
        {workspace.recoveryIssue && (
          <p className="graph-issue" role="alert">
            {formatIssue(workspace.recoveryIssue)}
          </p>
        )}
        {workspace.autosave.issue && (
          <div className="graph-issue" role="alert">
            {t("Draft autosave failed.")} {t(workspace.autosave.issue)}{" "}
            <button type="button" onClick={workspace.autosave.retry}>
              {t("Retry autosave")}
            </button>
          </div>
        )}
        {!tool &&
          !playbackOpen &&
          (marks.bookmark || marks.pins.length > 0) && (
            <div className="bookmark-status">
              {marks.bookmark && (
                <>
                  <strong>
                    {t("Bookmark from revision {n}", {
                      n: marks.bookmark.revision,
                    })}
                  </strong>
                  {marks.bookmark.note && <span>{marks.bookmark.note}</span>}
                  <button
                    type="button"
                    onClick={() => setMarks({ ...marks, bookmark: null })}
                  >
                    {t("Clear bookmark")}
                  </button>
                </>
              )}
              {marks.pins.length > 0 && (
                <span>
                  {t("Pinned nodes {ids}", { ids: marks.pins.join(", ") })}
                </span>
              )}
              {(resolved.missing.length > 0 ||
                resolved.missingPins.length > 0) && (
                <strong role="status">
                  {t("Missing IDs {ids}", {
                    ids: [
                      ...new Set([
                        ...resolved.missing,
                        ...resolved.missingPins,
                      ]),
                    ].join(", "),
                  })}
                </strong>
              )}
            </div>
          )}
        {connection && (
          <p className="connect-guidance">
            {connection.source
              ? t("Select the second node or use the Inspector.")
              : t("Select the first node or use the Inspector.")}
          </p>
        )}

        {(!experiments || snapshot) && (
          <>
            <div className="graph-view">
              <div
                className="canvas-view"
                data-hidden={view !== "canvas"}
                inert={view !== "canvas"}
              >
                <GraphCanvas
                  camera={camera}
                  pendingCamera={pendingCamera}
                  key={theme}
                  theme={theme}
                  graph={visibleGraph}
                  appearance={
                    animationOpen
                      ? animatedAppearance
                      : simulationOpen
                        ? simulationStyle
                        : tool
                          ? previewAppearance
                          : displayedAppearance
                  }
                  emptyMessage={
                    !tool &&
                    !playbackOpen &&
                    graph.nodes.length > 0 &&
                    !visibleGraph.nodes.length
                      ? t("No nodes match these filters")
                      : undefined
                  }
                  connecting={Boolean(connection)}
                  disabled={editingUnavailable}
                  fitToken={`${workspace.view}:${fit}:${snapshot?.id ?? ""}`}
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
                  readOnly={tool !== null || playbackOpen}
                />
              )}
            </div>

            <footer className="graph-status">
              <span>
                {visibleGraph.nodes.length}{" "}
                {visibleGraph.nodes.length === 1 ? t("node") : t("nodes")}
              </span>
              <span>
                {visibleGraph.edges.length}{" "}
                {visibleGraph.edges.length === 1 ? t("edge") : t("edges")}
              </span>
              <span>
                {visibleGraph.settings.directed
                  ? t("Directed")
                  : t("Undirected")}
              </span>
              <span>
                {visibleGraph.settings.weighted
                  ? t("Weighted")
                  : t("Unweighted")}
              </span>
              {!tool &&
                !playbackOpen &&
                (filtered.nodes.length !== graph.nodes.length ||
                  filtered.edges.length !== graph.edges.length) && (
                  <span>
                    {t("Filtered from {nodes} nodes and {edges} edges", {
                      nodes: graph.nodes.length,
                      edges: graph.edges.length,
                    })}
                  </span>
                )}
            </footer>
          </>
        )}
      </section>

      {playbackOpen ? (
        <aside className="inspector" aria-labelledby="playback-details-title">
          <h2 id="playback-details-title">
            {animationOpen
              ? t("Trace details")
              : snapshot
                ? t("Frame details")
                : experiments
                  ? t("Saved experiments")
                  : t("Simulation library")}
          </h2>
          <div ref={setPlaybackDetails} />
        </aside>
      ) : explore && !tool ? (
        <GraphExplore
          graph={graph}
          selection={visibleSelection}
          settings={filter}
          busy={layoutBusy || Boolean(busy)}
          onChange={setFilter}
          onLayout={(method, seed) => void applyLayout(method, seed)}
          onCancel={
            layoutJob
              ? () => {
                  activeLayout.current = null;
                  void cancelLayout(layoutJob).catch(() =>
                    workspace.setIssue(
                      "Could not reach the worker. The result will be discarded.",
                    ),
                  );
                }
              : undefined
          }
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
