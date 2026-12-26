import { MultiGraph } from "graphology";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  type Ref,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type Sigma from "sigma";
import {
  nodePosition,
  type Graph,
  type Position,
  type Selection,
} from "./graph";

import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import type { Appearance } from "./exploration";
import { graphPalette, type GraphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

type VisualNode = Position & { label: string; color: string; size: number };
type VisualEdge = {
  label: string;
  head: "arrow" | "none";
  color: string;
  size: number;
};
type Renderer = Sigma<VisualNode, VisualEdge>;

export type CameraPose = { x: number; y: number; ratio: number; angle: number };
type Props = {
  camera?: Ref<() => CameraPose | undefined>;
  pendingCamera?: { current: CameraPose | undefined };
  theme: CanvasTheme;
  appearance?: Appearance;
  emptyMessage?: string;
  graph: Graph;
  connecting: boolean;
  disabled: boolean;
  fitToken: string;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onCreate: (position: Position) => void;
  onMove: (node: string, position: Position) => void;
  onRemove: () => void;
  onShowTable: () => void;
};

const overviewWidth = 144;
const overviewHeight = 91;
const overviewMargin = 10;
function sampleGroup(group: unknown): keyof GraphPalette["sample"] {
  if (group === "east" || group === "west") return group;
  return "unassigned";
}

// Sigma observes Graphology's x/y update and already has the new coordinates.
// Flush that pending render without clearing and reindexing all unchanged edges.
function redraw(renderer: Renderer, movedOnly: boolean) {
  if (movedOnly) renderer.refresh({ partialGraph: {} });
  else renderer.refresh();
}

function fitGraph(renderer: Renderer, movedOnly = false) {
  const graph = renderer.getGraph();
  renderer.setCustomBBox(null);
  if (graph.order <= 1) {
    const node = graph.nodes()[0];
    const { x, y } = node ? graph.getNodeAttributes(node) : { x: 0, y: 0 };
    renderer.setCustomBBox({ x: [x - 3, x + 3], y: [y - 3, y + 3] });
  }
  renderer.getCamera().setState({ x: 0.5, y: 0.5, ratio: 1, angle: 0 });
  // Compute the fitted extent once. Lock that same box for subsequent edits
  // without synchronously indexing and rendering the entire graph twice.
  redraw(renderer, movedOnly);
  if (graph.order > 1) renderer.setCustomBBox(renderer.getBBox());
}

function drawOverview(
  renderer: Renderer,
  canvas: HTMLCanvasElement,
  palette: GraphPalette,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { x, y } = renderer.getCustomBBox() ?? renderer.getBBox();
  const width = Math.max(x[1] - x[0], 1);
  const height = Math.max(y[1] - y[0], 1);
  const scale = Math.min(
    (overviewWidth - overviewMargin * 2) / width,
    (overviewHeight - overviewMargin * 2) / height,
  );
  const centerX = x[0] + (x[1] - x[0]) / 2;
  const centerY = y[0] + (y[1] - y[0]) / 2;
  const map = (position: Position) => ({
    x: overviewWidth / 2 + (position.x - centerX) * scale,
    y: overviewHeight / 2 - (position.y - centerY) * scale,
  });
  const graph = renderer.getGraph();
  ctx.clearRect(0, 0, overviewWidth, overviewHeight);
  ctx.strokeStyle = palette.overviewEdge;
  ctx.beginPath();
  if (graph.size <= 4000)
    graph.forEachEdge((_id, _attributes, _source, _target, source, target) => {
      const a = map(source);
      const b = map(target);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    });
  ctx.stroke();
  const stride = Math.ceil(graph.order / 2000);
  let index = 0;
  graph.forEachNode((_id, node) => {
    if (index++ % stride) return;
    const point = map(node);
    ctx.fillStyle = node.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, graph.order > 200 ? 1 : 3, 0, 2 * Math.PI);
    ctx.fill();
  });

  const stage = renderer.getDimensions();
  const topLeft = map(renderer.viewportToGraph({ x: 0, y: 0 }));
  const bottomRight = map(
    renderer.viewportToGraph({ x: stage.width, y: stage.height }),
  );
  ctx.strokeStyle = palette.overviewFrame;
  ctx.setLineDash([3, 2]);
  const left = Math.max(2, topLeft.x);
  const top = Math.max(2, topLeft.y);
  const right = Math.min(overviewWidth - 2, bottomRight.x);
  const bottom = Math.min(overviewHeight - 2, bottomRight.y);
  if (right > left && bottom > top) {
    ctx.strokeRect(left, top, right - left, bottom - top);
  }
  ctx.setLineDash([]);
}

function highlight(
  renderer: Renderer,
  selection: Selection,
  isHighlighted: boolean,
) {
  const visual = renderer.getGraph();
  if (selection?.kind === "node" && visual.hasNode(selection.id)) {
    renderer.setNodeState(selection.id, { isHighlighted });
  }
  if (selection?.kind === "edge" && visual.hasEdge(selection.id)) {
    renderer.setEdgeState(selection.id, { isHighlighted });
  }
}

function zoom(renderer: Renderer, direction: "in" | "out") {
  const camera = renderer.getCamera();
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : 160;
  if (direction === "in") void camera.zoomIn({ duration });
  else void camera.zoomOut({ duration });
}

export default function GraphCanvas(props: Props) {
  const { t, number } = useMessages(graphMessages);
  const { graph, selection, fitToken, appearance } = props;
  const palette = graphPalette[props.theme];
  const sampleColors = palette.sample;
  const groups =
    graph.attributes.example === "synthetic"
      ? new Set(graph.nodes.map((node) => sampleGroup(node.attributes.group)))
      : null;
  const host = useRef<HTMLDivElement>(null);
  const overview = useRef<HTMLCanvasElement>(null);
  const displayScale = useRef(1);
  const fitted = useRef<string | null>(null);
  const populated = useRef<{
    renderer: Renderer;
    number: typeof number;
    graph: Graph;
    appearance: Appearance | undefined;
  } | null>(null);
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  useImperativeHandle(
    props.camera,
    () => () => renderer?.getCamera().getState(),
    [renderer],
  );
  const restoreCamera = useEffectEvent((stage: Renderer) => {
    const pending = props.pendingCamera;
    if (pending?.current) {
      stage.getCamera().setState(pending.current);
      pending.current = undefined;
    }
  });
  const [unavailable, setUnavailable] = useState(false);

  const select = useEffectEvent((selection: Selection) => {
    if (!props.disabled) props.onSelect(selection);
  });
  const create = useEffectEvent((position: Position) => {
    if (!props.disabled && !props.connecting) props.onCreate(position);
  });
  const move = useEffectEvent((node: string, position: Position) => {
    if (!props.disabled && !props.connecting) props.onMove(node, position);
  });
  const canDrag = useEffectEvent(() => !props.disabled && !props.connecting);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    let instance: Renderer | undefined;
    void Promise.all([import("sigma"), import("sigma/rendering")])
      .then(
        ([
          { default: Sigma, DEFAULT_STYLES },
          { pathLine, pathCurved, pathLoop, extremityArrow },
        ]) => {
          if (!active) return;
          const visual = new MultiGraph<VisualNode, VisualEdge>();
          const stage = new Sigma(visual, container, {
            primitives: {
              edges: {
                paths: [pathLine(), pathCurved(), pathLoop()],
                extremities: [
                  extremityArrow({ lengthRatio: 7, widthRatio: 4 }),
                ],
              },
            },
            settings: {
              // fitGraph locks the box between fits. "once" would also
              // freeze the old extent across in-place coordinate updates.
              autoRescale: true,
              itemSizesReference: "screen",
              enableNodeDrag: true,
              enableEdgeEvents: true,
              enableCameraRotation: false,
              gestureTarget: "shared",
              stagePadding: 64,
              minCameraRatio: 0.08,
              maxCameraRatio: 12,
              renderEdgeLabels: true,
              edgeLabelAnchors: "allNodes",
              hideLabelsOnMove: true,
              labelRenderedSizeThreshold: 5,
            },
            styles: {
              nodes: [
                DEFAULT_STYLES.nodes,
                {
                  color: { attribute: "color" },
                  label: { attribute: "label" },
                  labelFont: "system-ui",
                  labelColor: palette.label,
                  labelSize: 13,
                  labelPosition: "below",
                  size: { attribute: "size" },
                },
                {
                  whenState: "isHighlighted",
                  then: {
                    depth: "topNodes",
                    backdropVisibility: "visible",
                    backdropArea: "node",
                    backdropPadding: 3,
                    backdropColor: palette.backdrop,
                    backdropBorderColor: palette.ring,
                    backdropBorderWidth: 2,
                    backdropShadowBlur: 0,
                  },
                },
              ],
              edges: [
                DEFAULT_STYLES.edges,
                {
                  color: { attribute: "color" },
                  size: { attribute: "size" },
                  head: { attribute: "head" },
                  label: { attribute: "label" },
                  labelFont: "system-ui",
                  labelColor: palette.edgeLabel,
                  labelBackgroundColor: palette.backdrop,
                  labelBackgroundPadding: 2,
                  selfLoopPath: "loop",
                  parallelPath: "curved",
                },
                {
                  whenState: "isHighlighted",
                  then: {
                    color: palette.highlightedEdge,
                    size: 4,
                    depth: "topEdges",
                  },
                },
              ],
            },
          });
          instance = stage;
          stage.on("clickNode", ({ node }) =>
            select({ kind: "node", id: node }),
          );
          stage.on("clickEdge", ({ edge }) =>
            select({ kind: "edge", id: edge }),
          );
          stage.on("clickStage", () => select(null));
          stage.on("doubleClickStage", ({ event, preventSigmaDefault }) => {
            preventSigmaDefault();
            const point = stage.viewportToGraph(event);
            const scale = displayScale.current;
            create({ x: point.x * scale, y: point.y * scale });
          });
          stage.on("nodeDragStart", ({ preventSigmaDefault }) => {
            if (!canDrag()) preventSigmaDefault();
          });
          stage.on("nodeDragEnd", ({ node }) => {
            const { x, y } = stage.getGraph().getNodeAttributes(node);
            const scale = displayScale.current;
            move(node, { x: x * scale, y: y * scale });
          });
          stage.on("afterRender", () => {
            if (overview.current)
              drawOverview(stage, overview.current, palette);
          });
          setRenderer(stage);
        },
      )
      .catch(() => {
        if (!active) return;
        instance?.kill();
        container.replaceChildren();
        setUnavailable(true);
      });
    return () => {
      active = false;
      instance?.kill();
    };
  }, [palette]);

  const highlightCurrent = useEffectEvent((stage: Renderer) =>
    highlight(stage, selection, true),
  );

  useEffect(() => {
    if (!renderer) return;
    const stage = renderer;
    const container = host.current;
    // Sigma's drag manager holds the graph passed to its constructor.
    const visual = stage.getGraph();
    const density =
      graph.nodes.length > 2000
        ? 0.18
        : graph.nodes.length > 200 || graph.edges.length > 2000
          ? 0.4
          : 1;
    const total = graph.nodes.length + graph.edges.length;
    const positions = graph.nodes.map((node, index) =>
      nodePosition(graph, node, index),
    );
    const max = positions.reduce(
      (acc, point) => Math.max(acc, Math.abs(point.x), Math.abs(point.y)),
      0,
    );
    const scale = max > 0 && (max > 10_000 || max < 0.01) ? max : 1;
    const fit = fitted.current !== fitToken || scale !== displayScale.current;
    let index = 0;
    let frame = 0;
    // The editor replaces immutable arrays on topology and attribute edits.
    // A completed layout can reuse every edge and change just the coordinates.
    const last = populated.current;
    populated.current = null;
    if (
      last?.renderer === stage &&
      last.number === number &&
      last.appearance === appearance &&
      last.graph.nodes === graph.nodes &&
      last.graph.edges === graph.edges &&
      last.graph.settings === graph.settings &&
      last.graph.attributes === graph.attributes &&
      graph.nodes.every(({ id }) => Object.hasOwn(graph.positions, id))
    ) {
      visual.updateEachNodeAttributes(
        (id, attributes) => {
          const { x, y } = graph.positions[id];
          return { ...attributes, x: x / scale, y: y / scale };
        },
        { attributes: ["x", "y"] },
      );
      finish(true);
      return;
    }
    visual.clear();
    function populate() {
      const end = Math.min(index + 3000, total);
      for (; index < end; index++) {
        if (index < graph.nodes.length) {
          const node = graph.nodes[index];
          const position = positions[index];
          const baseLabel = node.label || node.id;
          const mark = appearance?.colorLabels?.get(node.id);
          visual.addNode(node.id, {
            x: position.x / scale,
            y: position.y / scale,
            label:
              appearance?.labels === false
                ? ""
                : mark
                  ? `${baseLabel} · ${mark}`
                  : baseLabel,
            size: (appearance?.sizes.get(node.id) ?? 10) * density,
            color:
              appearance?.colors.get(node.id) ??
              (graph.attributes.example === "synthetic"
                ? sampleColors[sampleGroup(node.attributes.group)]
                : sampleColors.west),
          });
          continue;
        }
        const edge = graph.edges[index - graph.nodes.length];
        const data: VisualEdge = {
          label:
            appearance?.weights === false
              ? ""
              : edge.weight === null
                ? ""
                : number(edge.weight),
          head: graph.settings.directed ? "arrow" : "none",
          color: appearance?.edgeColors?.get(edge.id) ?? palette.edge,
          size: (appearance?.edgeSizes?.get(edge.id) ?? 2) * density,
        };
        if (graph.settings.directed)
          visual.addDirectedEdgeWithKey(
            edge.id,
            edge.source,
            edge.target,
            data,
          );
        else
          visual.addUndirectedEdgeWithKey(
            edge.id,
            edge.source,
            edge.target,
            data,
          );
      }
      if (index < total) {
        frame = requestAnimationFrame(populate);
        return;
      }
      finish(false);
    }
    function finish(movedOnly: boolean) {
      populated.current = { renderer: stage, graph, appearance, number };
      displayScale.current = scale;
      if (fit) {
        fitGraph(stage, movedOnly);
        fitted.current = fitToken;
      } else {
        redraw(stage, movedOnly);
      }
      restoreCamera(stage);
      highlightCurrent(stage);
      if (container) {
        container.inert = false;
        container.setAttribute("aria-busy", "false");
      }
    }
    if (total > 3000 && container) {
      container.inert = true;
      container.setAttribute("aria-busy", "true");
    }
    populate();
    return () => cancelAnimationFrame(frame);
  }, [
    renderer,
    graph,
    fitToken,
    appearance,
    sampleColors,
    palette.edge,
    number,
  ]);

  useEffect(() => {
    if (!renderer) return;
    highlight(renderer, selection, true);
    return () => highlight(renderer, selection, false);
  }, [renderer, selection]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !renderer) return;
    const camera = renderer.getCamera();
    const step = camera.ratio * 0.075;
    switch (event.key) {
      case "ArrowLeft":
        camera.setState({ x: camera.x - step });
        break;
      case "ArrowRight":
        camera.setState({ x: camera.x + step });
        break;
      case "ArrowUp":
        camera.setState({ y: camera.y + step });
        break;
      case "ArrowDown":
        camera.setState({ y: camera.y - step });
        break;
      case "+":
      case "=":
        zoom(renderer, "in");
        break;
      case "-":
        zoom(renderer, "out");
        break;
      case "0":
        fitGraph(renderer);
        break;
      case "Delete":
        if (!props.disabled && props.selection) props.onRemove();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className="graph-canvas">
      <div
        ref={host}
        className="sigma-stage"
        data-connecting={props.connecting}
        role="region"
        aria-label={t("Graph canvas")}
        aria-describedby="canvas-help"
        tabIndex={unavailable ? undefined : 0}
        onKeyDown={onKeyDown}
      />
      <p className="sr-only" id="canvas-help">
        {t(
          "Arrow keys pan the graph. Plus and minus zoom. Zero fits the graph. Use Data table to select and edit nodes and edges with the keyboard.",
        )}
      </p>
      {renderer && appearance?.legend && (
        <div
          className="canvas-legend"
          role="group"
          aria-label={t("Node color legend")}
        >
          <strong>
            {appearance.legend.attribute
              ? appearance.legend.title
              : t(appearance.legend.title)}
          </strong>
          {appearance.legend.entries.map(({ label, color, group }) => (
            <span className="legend-key" key={group ?? label}>
              <span
                className="legend-dot"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {group ? t(label, { index: group }) : t(label)}
            </span>
          ))}
        </div>
      )}
      {renderer && !appearance?.legend && groups && groups.size > 0 && (
        <div
          className="canvas-legend"
          role="group"
          aria-label={t("Sample node groups")}
        >
          <strong>{t("Sample groups")}</strong>
          {(["west", "east", "unassigned"] as const)
            .filter((group) => groups.has(group))
            .map((group) => (
              <span className="legend-key" key={group}>
                <span
                  className="legend-dot"
                  style={{ backgroundColor: sampleColors[group] }}
                  aria-hidden="true"
                />
                {t(group[0].toUpperCase() + group.slice(1))}
              </span>
            ))}
        </div>
      )}
      {unavailable && (
        <div className="canvas-notice">
          <strong>{t("WebGL is unavailable")}</strong>
          <p>{t("Open the data table to continue editing this graph.")}</p>
          <button type="button" onClick={props.onShowTable}>
            {t("Open data table")}
          </button>
        </div>
      )}
      {!unavailable && !props.graph.nodes.length && (
        <div className="canvas-notice" aria-hidden="true">
          <strong>
            {props.emptyMessage ??
              (props.disabled
                ? t("This graph has no nodes")
                : t("Start with a node"))}
          </strong>
          {!props.disabled && !props.emptyMessage && (
            <p>{t("Use Add node or double-click the canvas.")}</p>
          )}
        </div>
      )}
      <div
        className="canvas-controls"
        aria-label={t("Canvas view controls")}
        role="group"
      >
        <button
          type="button"
          disabled={!renderer}
          onClick={() => renderer && zoom(renderer, "out")}
        >
          {t("Zoom out")}
        </button>
        <button
          type="button"
          disabled={!renderer}
          onClick={() => renderer && zoom(renderer, "in")}
        >
          {t("Zoom in")}
        </button>
        <button
          type="button"
          disabled={!renderer}
          onClick={() => renderer && fitGraph(renderer)}
        >
          {t("Fit graph")}
        </button>
      </div>
      {renderer && (
        <figure className="canvas-overview">
          <figcaption>
            {graph.nodes.length > 2000
              ? t("Node sample")
              : graph.edges.length > 4000
                ? t("Nodes")
                : t("Overview")}
          </figcaption>
          <canvas
            ref={overview}
            width={overviewWidth}
            height={overviewHeight}
            aria-hidden="true"
          />
        </figure>
      )}
    </div>
  );
}
