import { useMemo, useState, type KeyboardEvent } from "react";
import { useMessages } from "../locale";
import type { Graph } from "./graph";
import { compareRevisions } from "./revisionDiff";
import { linkedLayout } from "./linkedLayout";
import { linkedMessages } from "./linkedMessages";

type Selection = { kind: "node" | "edge"; id: string } | null;
type Props = { before: Graph; after: Graph };
type Status = "added" | "removed" | "changed" | null;

function activate(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

function LinkedGraph({
  graph,
  positions,
  side,
  zoom,
  pan,
  selection,
  nodeStatus,
  edgeStatus,
  onSelect,
}: {
  graph: Graph;
  positions: Map<string, { x: number; y: number }>;
  side: "before" | "after";
  zoom: number;
  pan: { x: number; y: number };
  selection: Selection;
  nodeStatus: (id: string) => Status;
  edgeStatus: (id: string) => Status;
  onSelect: (selection: Selection) => void;
}) {
  const { t } = useMessages(linkedMessages);
  const nodeNames = new Map(
    graph.nodes.map((node) => [node.id, node.label || node.id]),
  );
  const labels = graph.nodes.length <= 36;
  const transform = `translate(${pan.x} ${pan.y}) translate(240 150) scale(${zoom}) translate(-240 -150)`;
  const graphName =
    side === "before" ? "Before snapshot graph" : "After snapshot graph";
  function title(status: Status, kind: "node" | "edge", id: string) {
    return status
      ? t(
          `${status === "added" ? "Added" : status === "removed" ? "Removed" : "Changed"} ${kind} {id}`,
          { id },
        )
      : t(`${kind === "node" ? "Node" : "Edge"} {id}`, { id });
  }
  return (
    <svg
      role="group"
      aria-label={`${t(graphName)} · ${graph.name}`}
      viewBox="0 0 480 300"
      className="linked-graph"
      data-side={side}
      data-zoom={zoom}
      data-pan-x={pan.x}
      data-pan-y={pan.y}
      style={{ width: "100%", maxWidth: 480, display: "block" }}
    >
      <style>{`.linked-graph [role="button"]:focus-visible { outline: none; stroke: var(--danger); stroke-width: 4; }`}</style>
      <g transform={transform}>
        {graph.edges.map((edge) => {
          const from = positions.get(edge.source);
          const to = positions.get(edge.target);
          if (!from || !to) return null;
          const status = edgeStatus(edge.id);
          const id = { kind: "edge" as const, id: edge.id };
          const selected =
            selection?.kind === "edge" && selection.id === edge.id;
          const stroke = selected
            ? "var(--danger)"
            : status === "added"
              ? "var(--accent)"
              : status === "removed"
                ? "var(--danger)"
                : status === "changed"
                  ? "var(--ink)"
                  : "var(--control-line)";
          return (
            <line
              key={edge.id}
              x1={from.x}
              x2={to.x}
              y1={from.y}
              y2={to.y}
              role="button"
              tabIndex={0}
              aria-label={title(status, "edge", edge.id)}
              aria-pressed={selected}
              onClick={() => onSelect(id)}
              onKeyDown={(event) => activate(event, () => onSelect(id))}
              stroke={stroke}
              strokeWidth={selected ? 4 : status ? 3 : 1.5}
              strokeDasharray={
                status === "added"
                  ? "6 3"
                  : status === "removed"
                    ? "3 4"
                    : undefined
              }
              style={{ cursor: "pointer" }}
            >
              <title>
                {edge.id} · {nodeNames.get(edge.source)} –{" "}
                {nodeNames.get(edge.target)}
              </title>
            </line>
          );
        })}
        {graph.nodes.map((node) => {
          const point = positions.get(node.id);
          if (!point) return null;
          const status = nodeStatus(node.id);
          const selected =
            selection?.kind === "node" && selection.id === node.id;
          const radius = graph.nodes.length > 80 ? 4 : 7;
          const fill =
            status === "removed"
              ? "var(--danger)"
              : status
                ? "var(--accent)"
                : "var(--paper)";
          const marker =
            status === "added"
              ? "+"
              : status === "removed"
                ? "−"
                : status === "changed"
                  ? "~"
                  : "";
          const id = { kind: "node" as const, id: node.id };
          const nodeTitle = `${node.label || node.id} (${node.id})`;
          return (
            <g
              key={node.id}
              role="button"
              tabIndex={0}
              aria-label={title(status, "node", node.id)}
              aria-pressed={selected}
              onClick={() => onSelect(id)}
              onKeyDown={(event) => activate(event, () => onSelect(id))}
              transform={`translate(${point.x} ${point.y})`}
              style={{ cursor: "pointer" }}
            >
              <title>{nodeTitle}</title>
              <circle
                r={radius}
                fill={fill}
                stroke={selected ? "var(--danger)" : "var(--ink)"}
                strokeWidth={selected ? 3 : status ? 2 : 1}
              />
              {marker && (
                <text
                  y={-radius - 2}
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize="12"
                  fontWeight="700"
                >
                  {marker}
                </text>
              )}
              {labels &&
                (selected ||
                  !graph.nodes.some((other) => {
                    if (other.id === node.id) return false;
                    const nearby = positions.get(other.id);
                    return (
                      nearby &&
                      Math.abs(nearby.x - point.x) < 76 &&
                      Math.abs(nearby.y - point.y) < 14
                    );
                  })) && (
                  <text
                    y={radius + 13}
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="10"
                  >
                    {(node.label || node.id).slice(0, 14)}
                  </text>
                )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function LinkedView({ before, after }: Props) {
  const { t, number } = useMessages(linkedMessages);
  const [selection, setSelection] = useState<Selection>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const layout = useMemo(() => linkedLayout(before, after), [before, after]);
  const diff = useMemo(
    () => compareRevisions(before, after, 2000),
    [before, after],
  );
  const addedNodes = new Set(diff.nodes.added);
  const removedNodes = new Set(diff.nodes.removed);
  const changedNodes = new Set(diff.nodes.changed.map(({ id }) => id));
  const addedEdges = new Set(diff.edges.added);
  const removedEdges = new Set(diff.edges.removed);
  const changedEdges = new Set([
    ...diff.edges.changed.map(({ id }) => id),
    ...diff.weights.map(({ id }) => id),
  ]);
  function status(
    id: string,
    side: "before" | "after",
    sets: { added: Set<string>; removed: Set<string>; changed: Set<string> },
  ): Status {
    if (sets.added.has(id)) return side === "after" ? "added" : null;
    if (sets.removed.has(id)) return side === "before" ? "removed" : null;
    return sets.changed.has(id) ? "changed" : null;
  }
  const nodeSets = {
    added: addedNodes,
    removed: removedNodes,
    changed: changedNodes,
  };
  const edgeSets = {
    added: addedEdges,
    removed: removedEdges,
    changed: changedEdges,
  };
  const panBy = (x: number, y: number) =>
    setPan((current) => ({
      x: Math.max(-100, Math.min(100, current.x + x)),
      y: Math.max(-80, Math.min(80, current.y + y)),
    }));
  const selectedLabel = selection
    ? t("Selection {kind} {id}", { kind: selection.kind, id: selection.id })
    : t(
        "Select shared nodes or edges in either snapshot to highlight them in both views.",
      );
  return (
    <div className="linked-snapshots">
      <p>
        {t(
          "Select shared nodes or edges in either snapshot to highlight them in both views.",
        )}
      </p>
      <div
        className="project-actions linked-controls"
        aria-label={t("Linked snapshots")}
      >
        <button
          type="button"
          aria-label={t("Zoom out")}
          onClick={() =>
            setZoom((value) => Math.max(0.6, Number((value / 1.2).toFixed(2))))
          }
        >
          −
        </button>
        <button
          type="button"
          aria-label={t("Zoom in")}
          onClick={() =>
            setZoom((value) => Math.min(2.4, Number((value * 1.2).toFixed(2))))
          }
        >
          +
        </button>
        <button
          type="button"
          aria-label={t("Pan left")}
          onClick={() => panBy(-16, 0)}
        >
          ←
        </button>
        <button
          type="button"
          aria-label={t("Pan right")}
          onClick={() => panBy(16, 0)}
        >
          →
        </button>
        <button
          type="button"
          aria-label={t("Pan up")}
          onClick={() => panBy(0, -16)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={t("Pan down")}
          onClick={() => panBy(0, 16)}
        >
          ↓
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        >
          {t("Reset linked view")}
        </button>
        <output aria-live="polite">
          {t("Zoom level {percent} percent", {
            percent: number(Math.round(zoom * 100)),
          })}
        </output>
      </div>
      {selection && <p role="status">{selectedLabel}</p>}
      <div
        className="linked-view-grid"
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
          gap: "1rem",
        }}
      >
        <figure style={{ margin: 0, minWidth: 0 }}>
          <figcaption>
            {t("Earlier snapshot {name}", { name: before.name })}
          </figcaption>
          <LinkedGraph
            graph={before}
            positions={layout.before}
            side="before"
            zoom={zoom}
            pan={pan}
            selection={selection}
            nodeStatus={(id) => status(id, "before", nodeSets)}
            edgeStatus={(id) => status(id, "before", edgeSets)}
            onSelect={setSelection}
          />
        </figure>
        <figure style={{ margin: 0, minWidth: 0 }}>
          <figcaption>
            {t("Later snapshot {name}", { name: after.name })}
          </figcaption>
          <LinkedGraph
            graph={after}
            positions={layout.after}
            side="after"
            zoom={zoom}
            pan={pan}
            selection={selection}
            nodeStatus={(id) => status(id, "after", nodeSets)}
            edgeStatus={(id) => status(id, "after", edgeSets)}
            onSelect={setSelection}
          />
        </figure>
      </div>
      <details className="run-details">
        <summary>{t("Inspect additions and removals")}</summary>
        {diff.nodes.added.length +
        diff.nodes.removed.length +
        diff.edges.added.length +
        diff.edges.removed.length +
        changedNodes.size +
        changedEdges.size ? (
          <div className="linked-status-grid">
            {(
              [
                ["Added nodes", diff.nodes.added],
                ["Removed nodes", diff.nodes.removed],
                ["Changed nodes", [...changedNodes]],
                ["Added edges", diff.edges.added],
                ["Removed edges", diff.edges.removed],
                ["Changed edges", [...changedEdges]],
              ] as const
            ).map(([label, ids]) =>
              ids.length ? (
                <section key={label}>
                  <h5>{t(label)}</h5>
                  <ul>
                    {ids.map((id) => (
                      <li key={id}>{id}</li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )}
          </div>
        ) : (
          <p>{t("No missing or added graph elements")}</p>
        )}
      </details>
    </div>
  );
}

export default function LinkedRevisions({ before, after }: Props) {
  const { t } = useMessages(linkedMessages);
  const [open, setOpen] = useState(false);
  const bounded =
    before.nodes.length <= 150 &&
    before.edges.length <= 500 &&
    after.nodes.length <= 150 &&
    after.edges.length <= 500;
  return (
    <details
      className="run-details linked-revisions"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("Linked snapshots")}</summary>
      {open &&
        (bounded ? (
          <LinkedView before={before} after={after} />
        ) : (
          <p>
            {t(
              "Linked views support snapshots up to 150 nodes and 500 edges. Use the comparison tables below for larger snapshots.",
            )}
          </p>
        ))}
    </details>
  );
}
