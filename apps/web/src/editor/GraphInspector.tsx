import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import { useState } from "react";
import {
  nodePosition,
  type Edge,
  type Graph,
  type Node,
  type Selection,
  type Settings,
} from "./graph";

export type EdgeDraft = { source: string; target: string };

type Props = {
  graph: Graph;
  selection: Selection;
  connection: EdgeDraft | null;
  disabled: boolean;
  onGraphChange: (graph: Graph) => void;
  onSettingsChange: (settings: Settings) => void;
  onConnectionChange: (draft: EdgeDraft) => void;
  onConnect: () => void;
  onCancelConnect: () => void;
  onRemove: () => void;
};

type FieldProps = {
  label: string;
  value: string;
  type?: "number" | "text";
  maxLength?: number;
  onCommit: (value: string) => boolean;
};

function EditField({
  label,
  value,
  type = "text",
  maxLength,
  onCommit,
}: FieldProps) {
  const { t } = useMessages(graphMessages);
  return (
    <label className="edit-field">
      <span>{t(label)}</span>
      <input
        key={value}
        type={type}
        step={type === "number" ? "any" : undefined}
        maxLength={maxLength}
        defaultValue={value}
        onBlur={(event) => {
          const field = event.currentTarget;
          if (field.value !== value && !onCommit(field.value))
            field.value = value;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.currentTarget.value = value;
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function NumericField(props: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
}) {
  return (
    <EditField
      label={props.label}
      value={String(props.value)}
      type="number"
      onCommit={(value) => {
        const next = Number(value);
        if (!value.trim() || !Number.isFinite(next)) return false;
        props.onCommit(next);
        return true;
      }}
    />
  );
}

function NodeSelect(props: {
  label: string;
  value: string;
  nodes: Node[];
  onChange: (id: string) => void;
}) {
  const { t } = useMessages(graphMessages);
  return (
    <label className="edit-field">
      <span>{t(props.label)}</span>
      <select
        value={props.value}
        onChange={(event) => props.onChange(event.currentTarget.value)}
      >
        <option value="">{t("Select a node")}</option>
        {props.nodes.map((node) => (
          <option value={node.id} key={node.id}>
            {node.label && node.label !== node.id
              ? `${node.label} (${node.id})`
              : node.id}
          </option>
        ))}
      </select>
    </label>
  );
}

function NodeFields({
  node,
  graph,
  onChange,
}: {
  node: Node;
  graph: Graph;
  onChange: Props["onGraphChange"];
}) {
  const position = nodePosition(graph, node, graph.nodes.indexOf(node));
  function setPosition(axis: "x" | "y", value: number) {
    onChange({
      ...graph,
      positions: {
        ...graph.positions,
        [node.id]: { ...position, [axis]: value },
      },
    });
  }
  return (
    <>
      <p className="entity-id detail-id">{node.id}</p>
      <EditField
        label="Label"
        value={node.label ?? ""}
        maxLength={8192}
        onCommit={(value) => {
          onChange({
            ...graph,
            nodes: graph.nodes.map((entry) =>
              entry.id === node.id ? { ...entry, label: value || null } : entry,
            ),
          });
          return true;
        }}
      />
      <div className="field-pair">
        <NumericField
          label="X"
          value={position.x}
          onCommit={(value) => setPosition("x", value)}
        />
        <NumericField
          label="Y"
          value={position.y}
          onCommit={(value) => setPosition("y", value)}
        />
      </div>
    </>
  );
}

function EdgeFields({
  edge,
  graph,
  onChange,
}: {
  edge: Edge;
  graph: Graph;
  onChange: Props["onGraphChange"];
}) {
  const { t } = useMessages(graphMessages);
  const { directed, weighted, weight_unit: unit } = graph.settings;
  const labels = new Map(
    graph.nodes.map((node) => [node.id, node.label || node.id]),
  );
  return (
    <>
      <p className="entity-id detail-id">{edge.id}</p>
      <dl className="edge-endpoints">
        <dt>{t(directed ? "Source" : "Endpoint A")}</dt>
        <dd>{labels.get(edge.source)}</dd>
        <dt>{t(directed ? "Target" : "Endpoint B")}</dt>
        <dd>{labels.get(edge.target)}</dd>
      </dl>
      {weighted && (
        <NumericField
          label={unit ? t("Weight ({unit})", { unit }) : t("Weight")}
          value={edge.weight ?? 1}
          onCommit={(weight) =>
            onChange({
              ...graph,
              edges: graph.edges.map((entry) =>
                entry.id === edge.id ? { ...entry, weight } : entry,
              ),
            })
          }
        />
      )}
    </>
  );
}

const settingLabels = {
  directed: "Directed edges",
  weighted: "Edge weights",
  multigraph: "Parallel edges",
  allow_self_loops: "Self-loops",
} as const;

export default function GraphInspector(props: Props) {
  const { t } = useMessages(graphMessages);
  const { graph, selection, connection } = props;
  const [settingsOpen, setSettingsOpen] = useState(true);
  const node =
    selection?.kind === "node"
      ? graph.nodes.find(({ id }) => id === selection.id)
      : null;
  const edge =
    selection?.kind === "edge"
      ? graph.edges.find(({ id }) => id === selection.id)
      : null;

  return (
    <aside className="inspector" aria-labelledby="inspector-title">
      <h2 id="inspector-title">{t("Inspector")}</h2>
      <fieldset disabled={props.disabled} className="inspector-fields">
        {connection ? (
          <section
            aria-labelledby="connection-form-title"
            className="inspector-section"
          >
            <h3 id="connection-form-title">{t("Connect nodes")}</h3>
            <NodeSelect
              label={t(graph.settings.directed ? "Source" : "Endpoint A")}
              value={connection.source}
              nodes={graph.nodes}
              onChange={(source) =>
                props.onConnectionChange({ ...connection, source })
              }
            />
            <NodeSelect
              label={t(graph.settings.directed ? "Target" : "Endpoint B")}
              value={connection.target}
              nodes={graph.nodes}
              onChange={(target) =>
                props.onConnectionChange({ ...connection, target })
              }
            />
            <div className="button-pair">
              <button
                type="button"
                className="primary"
                disabled={!connection.source || !connection.target}
                onClick={props.onConnect}
              >
                {t("Add edge")}
              </button>
              <button type="button" onClick={props.onCancelConnect}>
                {t("Cancel")}
              </button>
            </div>
          </section>
        ) : node || edge ? (
          <section
            aria-label={t(node ? "Node properties" : "Edge properties")}
            className="inspector-section"
          >
            <h3>{t(node ? "Node properties" : "Edge properties")}</h3>
            {node && (
              <NodeFields
                key={node.id}
                node={node}
                graph={graph}
                onChange={props.onGraphChange}
              />
            )}
            {edge && (
              <EdgeFields
                key={edge.id}
                edge={edge}
                graph={graph}
                onChange={props.onGraphChange}
              />
            )}
            <button type="button" className="danger" onClick={props.onRemove}>
              {t(node ? "Delete node" : "Delete edge")}
            </button>
          </section>
        ) : (
          <p className="inspector-hint">
            {props.disabled
              ? t("Editing is paused while this view is open.")
              : t("Select a node or edge to edit its properties.")}
          </p>
        )}
        <details
          className="graph-settings"
          open={settingsOpen}
          onToggle={(event) => setSettingsOpen(event.currentTarget.open)}
        >
          <summary>{t("Graph settings")}</summary>
          <div className="inspector-section">
            <EditField
              label="Graph name"
              maxLength={120}
              value={graph.name}
              onCommit={(value) => {
                if (!value.trim()) return false;
                props.onGraphChange({ ...graph, name: value.trim() });
                return true;
              }}
            />
            {Object.entries(settingLabels).map(([field, label]) => {
              const key = field as keyof typeof settingLabels;
              return (
                <label key={field} className="check-field">
                  <input
                    type="checkbox"
                    checked={graph.settings[key]}
                    onChange={(event) =>
                      props.onSettingsChange({
                        ...graph.settings,
                        [key]: event.currentTarget.checked,
                      })
                    }
                  />
                  {t(label)}
                </label>
              );
            })}
            {graph.settings.weighted && (
              <EditField
                label="Weight unit"
                maxLength={128}
                value={graph.settings.weight_unit ?? ""}
                onCommit={(value) => {
                  props.onSettingsChange({
                    ...graph.settings,
                    weight_unit: value.trim() || null,
                  });
                  return true;
                }}
              />
            )}
          </div>
        </details>
      </fieldset>
    </aside>
  );
}
