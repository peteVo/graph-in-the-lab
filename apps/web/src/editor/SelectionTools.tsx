import { useMemo, useState } from "react";
import { useMessages } from "../locale";
import type { Graph } from "./graph";
import { download } from "./api";
import { selectionMessages } from "./selectionMessages";
import {
  applyAttributeEdit,
  createSelectionExport,
  filterSelection,
  MAX_SELECTION_BATCH,
  previewAttributeEdit,
  type AttributeValue,
  type SearchMode,
  type SelectionKind,
  type SelectionSource,
} from "./selectionActions";

const MAX_VISIBLE_CHOICES = 100;

type Project = { id: string; revision: number };

function SelectionBody({
  graph,
  visible,
  project,
  dirty,
  apply,
  onBranch,
  disabled,
}: {
  graph: Graph;
  visible: Graph;
  project: Project;
  dirty: boolean;
  apply: (graph: Graph) => void;
  onBranch: (graph: Graph) => void;
  disabled: boolean;
}) {
  const { t } = useMessages(selectionMessages);
  const [kind, setKind] = useState<SelectionKind>("node");
  const [source, setSource] = useState<SelectionSource>("all");
  const [mode, setMode] = useState<SearchMode>("text");
  const [query, setQuery] = useState("");
  const [attributeKey, setAttributeKey] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [attributeName, setAttributeName] = useState("");
  const [valueType, setValueType] = useState("text");
  const [valueText, setValueText] = useState("true");
  const [overwrite, setOverwrite] = useState(false);
  const [notice, setNotice] = useState("");

  const entries = kind === "node" ? graph.nodes : graph.edges;
  const keys = useMemo(
    () =>
      [
        ...new Set(
          entries.flatMap(({ attributes }) => Object.keys(attributes)),
        ),
      ].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    [entries],
  );
  const matches = useMemo(
    () =>
      filterSelection(graph, visible, kind, source, mode, query, attributeKey),
    [graph, visible, kind, source, mode, query, attributeKey],
  );
  const shown = matches.slice(0, MAX_VISIBLE_CHOICES);
  const value: AttributeValue =
    valueType === "number"
      ? valueText.trim()
        ? Number(valueText)
        : Number.NaN
      : valueType === "boolean"
        ? valueText === "true"
        : valueType === "null"
          ? null
          : valueText;
  const preview = previewAttributeEdit(
    graph,
    kind,
    selected,
    attributeName,
    value,
    overwrite,
  );

  function chooseKind(next: SelectionKind) {
    setKind(next);
    setSelected([]);
    setAttributeKey("");
    setNotice("");
  }

  function selectMatches() {
    setSelected((previous) => {
      const merged = [
        ...new Set([...previous, ...matches.slice(0, MAX_SELECTION_BATCH)]),
      ];
      return merged.slice(0, MAX_SELECTION_BATCH);
    });
    setNotice("Selection updated.");
  }

  function updateOne(id: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked && next.size < MAX_SELECTION_BATCH) next.add(id);
      else if (!checked) next.delete(id);
      return [...next].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    });
  }

  function applyBatch() {
    if (disabled || !preview.applicableIds.length) return;
    apply(applyAttributeEdit(graph, kind, preview, attributeName, value));
    setNotice(t("Batch attribute update complete."));
  }

  function exportFailure(
    reason: "empty" | "too-many" | "missing" | "provenance",
  ) {
    const message = {
      empty: "No selection was chosen.",
      "too-many": "The selection is over 5000 items.",
      missing: "A selected item is missing.",
      provenance: "The source graph has no room for selection provenance.",
    } satisfies Record<typeof reason, string>;
    return t(message[reason]);
  }

  function forkSelection() {
    const result = createSelectionExport(graph, kind, selected, project, dirty);
    if (!result.ok) {
      setNotice(exportFailure(result.reason));
      return;
    }
    onBranch(result.output.graph);
    setNotice(t("Selection draft created."));
  }

  function exportSelection() {
    const result = createSelectionExport(graph, kind, selected, project, dirty);
    if (!result.ok) {
      setNotice(exportFailure(result.reason));
      return;
    }
    download(
      `selection-${project.id}.json`,
      "application/json",
      JSON.stringify(result.output, null, 2),
    );
    setNotice(t("Selection JSON exported with its mapping."));
  }

  const edgeLabel = (id: string) => {
    const edge = graph.edges.find((item) => item.id === id);
    return edge ? `${edge.source}–${edge.target} (${edge.id})` : id;
  };

  return (
    <div className="selection-tools-body">
      <p>
        {t("Source revision {revision}", { revision: project.revision })} ·{" "}
        {t(
          dirty
            ? "Current graph has unsaved edits."
            : "Current graph matches its saved revision.",
        )}
      </p>
      <div className="analytics-controls">
        <label className="edit-field">
          <span>{t("Select elements")}</span>
          <select
            value={kind}
            disabled={disabled}
            onChange={(event) =>
              chooseKind(event.currentTarget.value as SelectionKind)
            }
          >
            <option value="node">{t("Nodes")}</option>
            <option value="edge">{t("Edges")}</option>
          </select>
        </label>
        <label className="edit-field">
          <span>{t("Search scope")}</span>
          <select
            value={source}
            disabled={disabled}
            onChange={(event) =>
              setSource(event.currentTarget.value as SelectionSource)
            }
          >
            <option value="all">{t("Full graph")}</option>
            <option value="visible">{t("Current visible subset")}</option>
          </select>
        </label>
        <label className="edit-field">
          <span>{t("Find by")}</span>
          <select
            value={mode}
            disabled={disabled}
            onChange={(event) =>
              setMode(event.currentTarget.value as SearchMode)
            }
          >
            <option value="text">{t("Text")}</option>
            <option value="attributes">{t("Attributes")}</option>
          </select>
        </label>
        {mode === "attributes" && (
          <label className="edit-field">
            <span>{t("Attribute key")}</span>
            <select
              value={attributeKey}
              disabled={disabled || !keys.length}
              onChange={(event) => setAttributeKey(event.currentTarget.value)}
            >
              <option value="">{t("Any attribute")}</option>
              {keys.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="edit-field">
          <span>{t("Filter text")}</span>
          <input
            value={query}
            disabled={disabled}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </label>
      </div>
      <p aria-live="polite">
        {t("Matches {count} · selected {selected}", {
          count: matches.length,
          selected: selected.length,
        })}
      </p>
      {matches.length > shown.length && (
        <p>
          {t("Showing the first {count} matches.", { count: shown.length })}
        </p>
      )}
      {matches.length > MAX_SELECTION_BATCH && (
        <p>{t("Only the first 5000 matches can be selected at once.")}</p>
      )}
      <div className="project-actions">
        <button
          type="button"
          disabled={disabled || !shown.length}
          onClick={selectMatches}
        >
          {t("Select matching items")}
        </button>
        <button
          type="button"
          disabled={disabled || !selected.length}
          onClick={() => setSelected([])}
        >
          {t("Clear selection")}
        </button>
      </div>
      <ul className="selection-checklist">
        {shown.map((id) => {
          const entry = entries.find((item) => item.id === id);
          const label =
            kind === "node" && entry && "label" in entry
              ? entry.label || id
              : edgeLabel(id);
          return (
            <li key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(id)}
                  disabled={disabled}
                  aria-label={t("Select {id}", { id })}
                  onChange={(event) =>
                    updateOne(id, event.currentTarget.checked)
                  }
                />
                {label} <span>({id})</span>
              </label>
            </li>
          );
        })}
      </ul>

      <h4>{t("Batch attribute edit")}</h4>
      <div className="analytics-controls">
        <label className="edit-field">
          <span>{t("Attribute name")}</span>
          <input
            maxLength={128}
            value={attributeName}
            disabled={disabled}
            onChange={(event) => setAttributeName(event.currentTarget.value)}
          />
        </label>
        <label className="edit-field">
          <span>{t("Value type")}</span>
          <select
            value={valueType}
            disabled={disabled}
            onChange={(event) => setValueType(event.currentTarget.value)}
          >
            <option value="text">{t("Text")}</option>
            <option value="number">{t("Number")}</option>
            <option value="boolean">{t("Boolean")}</option>
            <option value="null">{t("Null")}</option>
          </select>
        </label>
        {valueType === "boolean" ? (
          <label className="edit-field">
            <span>{t("Value")}</span>
            <select
              value={valueText || "true"}
              disabled={disabled}
              onChange={(event) => setValueText(event.currentTarget.value)}
            >
              <option value="true">{t("True")}</option>
              <option value="false">{t("False")}</option>
            </select>
          </label>
        ) : valueType !== "null" ? (
          <label className="edit-field">
            <span>{t("Value")}</span>
            <input
              type={valueType === "number" ? "number" : "text"}
              step={valueType === "number" ? "any" : undefined}
              maxLength={valueType === "text" ? 8192 : undefined}
              value={valueText}
              disabled={disabled}
              onChange={(event) => setValueText(event.currentTarget.value)}
            />
          </label>
        ) : (
          <p>{t("The attribute value will be null.")}</p>
        )}
        <label>
          <input
            type="checkbox"
            checked={overwrite}
            disabled={disabled}
            onChange={(event) => setOverwrite(event.currentTarget.checked)}
          />
          {t("Overwrite existing values")}
        </label>
      </div>
      <p>
        {t("{count} items will change.", {
          count: preview.applicableIds.length,
        })}{" "}
        {t("{count} existing values collide.", {
          count: preview.collisionIds.length,
        })}{" "}
        {t("{count} items reached the attribute limit.", {
          count: preview.atLimitIds.length,
        })}
        {preview.missingIds.length > 0 && (
          <span>
            {" "}
            {t("{count} selected items are missing.", {
              count: preview.missingIds.length,
            })}
          </span>
        )}
      </p>
      {!preview.keyValid && attributeName.length > 0 && (
        <p role="alert">
          {t("Attribute names must contain 1 to 128 characters.")}
        </p>
      )}
      {!preview.valueValid && valueType === "text" && (
        <p role="alert">
          {t("Text values can contain up to 8192 characters.")}
        </p>
      )}
      {valueType === "number" && !preview.valueValid && (
        <p role="alert">{t("Enter a finite number.")}</p>
      )}
      <button
        type="button"
        disabled={disabled || preview.applicableIds.length === 0}
        onClick={applyBatch}
      >
        {t("Apply attribute")}
      </button>

      <h4>{t("Extract selection")}</h4>
      <p>
        {t(
          "Node selection keeps internal links and lists omitted boundary links.",
        )}
      </p>
      <p>{t("Edge selection keeps chosen links and their endpoint nodes.")}</p>
      <div className="project-actions">
        <button
          type="button"
          disabled={disabled || !selected.length}
          onClick={forkSelection}
        >
          {t("Create selection draft")}
        </button>
        <button
          type="button"
          disabled={disabled || !selected.length}
          onClick={exportSelection}
        >
          {t("Export selection JSON")}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

export default function SelectionTools({
  graph,
  visible,
  project,
  dirty,
  apply,
  onBranch,
  disabled,
}: {
  graph: Graph;
  visible: Graph;
  project: Project;
  dirty: boolean;
  apply: (graph: Graph) => void;
  onBranch: (graph: Graph) => void;
  disabled: boolean;
}) {
  const { t } = useMessages(selectionMessages);
  const [open, setOpen] = useState(false);
  return (
    <details
      className="selection-tools"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("Edit or extract a selection")}</summary>
      {open && (
        <SelectionBody
          graph={graph}
          visible={visible}
          project={project}
          dirty={dirty}
          apply={apply}
          onBranch={onBranch}
          disabled={disabled}
        />
      )}
    </details>
  );
}
