import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import type { PreviewLayoutData } from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import type { Exploration } from "./exploration";
import type { Graph, Selection } from "./graph";

export type LayoutMethod = PreviewLayoutData["body"]["method"];

const layouts: Record<LayoutMethod, string> = {
  circular: "Circular",
  grid: "Grid",
  force_directed: "Force-directed",
  hierarchical: "Hierarchical",
  community: "Community",
};

type Props = {
  graph: Graph;
  selection: Selection;
  settings: Exploration;
  busy: boolean;
  onChange: (settings: Exploration) => void;
  onCancel: (() => void) | undefined;
  onLayout: (method: LayoutMethod, seed: number) => void;
};

export default function GraphExplore({
  graph,
  selection,
  settings,
  busy,
  onChange,
  onLayout,
  onCancel,
}: Props) {
  const { t } = useMessages(graphMessages);
  const [method, setMethod] = useState<LayoutMethod>("circular");
  const [seed, setSeed] = useState("42");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const fields = new Set<string>();
  const numeric = new Set<string>();
  for (const node of graph.nodes) {
    for (const [field, value] of Object.entries(node.attributes)) {
      fields.add(field);
      if (typeof value === "number") numeric.add(field);
    }
  }
  const anchor = selection?.kind === "node" ? selection.id : null;
  const scopeNode = graph.nodes.find(({ id }) => id === settings.scope?.anchor);

  return (
    <aside
      className="inspector"
      id="graph-exploration"
      aria-labelledby="graph-exploration-title"
    >
      <h2 id="graph-exploration-title" ref={heading} tabIndex={-1}>
        {t("Explore graph")}
      </h2>
      <details className="graph-settings" open>
        <summary>{t("Layout")}</summary>
        <form
          className="inspector-section"
          onSubmit={(event) => {
            event.preventDefault();
            onLayout(method, method === "force_directed" ? Number(seed) : 0);
          }}
        >
          <label className="edit-field">
            <span>{t("Layout method")}</span>
            <select
              disabled={busy}
              value={method}
              onChange={(event) =>
                setMethod(event.currentTarget.value as LayoutMethod)
              }
            >
              {Object.entries(layouts).map(([id, label]) => (
                <option value={id} key={id}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          {method === "force_directed" && (
            <label className="edit-field">
              <span>{t("Layout seed")}</span>
              <input
                type="number"
                min={0}
                max={4294967295}
                required
                disabled={busy}
                value={seed}
                onChange={(event) => setSeed(event.currentTarget.value)}
              />
            </label>
          )}
          <button
            type="submit"
            className="primary"
            disabled={busy || !graph.nodes.length}
          >
            {t(busy ? "Applying…" : "Apply layout")}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              {t("Cancel layout")}
            </button>
          )}
        </form>
      </details>

      <details className="graph-settings" open>
        <summary>{t("Filters")}</summary>
        <div className="inspector-section">
          <label className="edit-field">
            <span>{t("Search nodes")}</span>
            <input
              type="search"
              maxLength={256}
              value={settings.query}
              onChange={(event) =>
                onChange({ ...settings, query: event.currentTarget.value })
              }
            />
            <small>{t("Search IDs, labels and attribute values.")}</small>
          </label>
          {graph.settings.weighted && (
            <label className="edit-field">
              <span>{t("Minimum edge weight")}</span>
              <input
                type="number"
                step="any"
                value={settings.minimumWeight ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  onChange({
                    ...settings,
                    minimumWeight: Number.isFinite(value) ? value : null,
                  });
                }}
              />
            </label>
          )}
          <div className="button-pair">
            <button
              type="button"
              disabled={!anchor}
              onClick={() =>
                anchor &&
                onChange({ ...settings, scope: { kind: "component", anchor } })
              }
            >
              {t("Show component")}
            </button>
            <button
              type="button"
              disabled={!anchor}
              onClick={() =>
                anchor &&
                onChange({ ...settings, scope: { kind: "ego", anchor } })
              }
            >
              {t("Show ego network")}
            </button>
          </div>
          {scopeNode ? (
            <p className="inspector-hint">
              {settings.scope?.kind === "ego"
                ? t("Ego network of")
                : graph.settings.directed
                  ? t("Weak component of")
                  : t("Component of")}{" "}
              {scopeNode.label || scopeNode.id}
            </p>
          ) : (
            <p className="inspector-hint">
              {t("Select a node on the canvas or table to set the scope.")}
            </p>
          )}
          {scopeNode && settings.scope?.kind === "ego" && (
            <div className="field-pair">
              <label className="edit-field">
                <span>{t("Radius")}</span>
                <select
                  value={settings.radius}
                  onChange={(event) =>
                    onChange({
                      ...settings,
                      radius: Number(event.currentTarget.value),
                    })
                  }
                >
                  {[0, 1, 2, 3, 4, 5].map((radius) => (
                    <option key={radius}>{radius}</option>
                  ))}
                </select>
              </label>
              {graph.settings.directed && (
                <label className="edit-field">
                  <span>{t("Direction")}</span>
                  <select
                    value={settings.direction}
                    onChange={(event) =>
                      onChange({
                        ...settings,
                        direction: event.currentTarget
                          .value as Exploration["direction"],
                      })
                    }
                  >
                    <option value="both">{t("Both")}</option>
                    <option value="outgoing">{t("Outgoing")}</option>
                    <option value="incoming">{t("Incoming")}</option>
                  </select>
                </label>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={
              !settings.scope &&
              !settings.query &&
              settings.minimumWeight === null
            }
            onClick={() =>
              onChange({
                ...settings,
                scope: null,
                query: "",
                minimumWeight: null,
              })
            }
          >
            {t("Clear filters")}
          </button>
        </div>
      </details>

      <details className="graph-settings" open>
        <summary>{t("Appearance")}</summary>
        <div className="inspector-section">
          <label className="edit-field">
            <span>{t("Node color")}</span>
            <select
              value={settings.color}
              onChange={(event) =>
                onChange({ ...settings, color: event.currentTarget.value })
              }
            >
              <option value="">{t("Default")}</option>
              {[...fields].sort().map((field) => (
                <option key={field}>{field}</option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            <span>{t("Node size")}</span>
            <select
              value={settings.size}
              onChange={(event) =>
                onChange({ ...settings, size: event.currentTarget.value })
              }
            >
              <option value="">{t("Fixed size")}</option>
              <option value="degree">{t("Total degree")}</option>
              {[...numeric].sort().map((field) => (
                <option key={field} value={`attribute:${field}`}>
                  {field}
                </option>
              ))}
            </select>
          </label>
          <label className="check-field">
            <input
              type="checkbox"
              checked={settings.labels}
              onChange={(event) =>
                onChange({ ...settings, labels: event.currentTarget.checked })
              }
            />
            {t("Show node labels")}
          </label>
          {graph.settings.weighted && (
            <label className="check-field">
              <input
                type="checkbox"
                checked={settings.weights}
                onChange={(event) =>
                  onChange({
                    ...settings,
                    weights: event.currentTarget.checked,
                  })
                }
              />
              {t("Show edge weights")}
            </label>
          )}
        </div>
      </details>
    </aside>
  );
}
