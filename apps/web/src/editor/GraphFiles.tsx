import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import type {
  CsvColumnMapping,
  Diagnostic,
  ExportGraphFileResponse,
  GraphFile,
  ImportPreview,
  ImportRequest,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { download, prepareGraphExport, previewGraphFile } from "./api";
import type { Graph } from "./graph";

type Format = ImportRequest["format"];
type Mode = "import" | "export";

const formats: Record<Format, string> = {
  json: "Graph JSON",
  csv: "CSV nodes and edges",
  graphml: "GraphML",
  gexf: "GEXF",
  edge_list: "Plain edge list",
  adjacency_list: "Plain adjacency list",
};

const encodings = {
  "utf-8-sig": "UTF-8 with optional BOM",
  "utf-8": "UTF-8",
  "utf-16": "UTF-16 with BOM",
  "utf-16-le": "UTF-16 little-endian",
  "utf-16-be": "UTF-16 big-endian",
  "latin-1": "ISO-8859-1",
  cp1252: "Windows-1252",
  ascii: "ASCII",
} as const;

const edgeMapping = [
  { key: "source", label: "Source column", initial: "source", required: true },
  { key: "target", label: "Target column", initial: "target", required: true },
  { key: "weight", label: "Edge weight column", initial: "weight" },
  { key: "edge_id", label: "Edge ID column", initial: "edge_id" },
  {
    key: "edge_attributes_json",
    label: "Edge JSON attributes column",
    initial: "attributes",
  },
];

const nodeMapping = [
  { key: "node_id", label: "Node ID column", initial: "id", required: true },
  { key: "node_label", label: "Node label column", initial: "label" },
  { key: "node_position_x", label: "Node X column", initial: "x" },
  { key: "node_position_y", label: "Node Y column", initial: "y" },
  {
    key: "node_attributes_json",
    label: "Node JSON attributes column",
    initial: "attributes",
  },
];

const maxFileSize = 16 * 1024 * 1024;
const maxUploadSize = 20 * 1024 * 1024;

function formText(fields: FormData, name: string) {
  return String(fields.get(name) ?? "");
}

function column(fields: FormData, key: string) {
  return formText(fields, key).trim() || null;
}

function exactHeader(fields: FormData, key: string) {
  const text = formText(fields, key);
  return text.trim() ? text : null;
}

function optionalColumn(fields: FormData, key: string, initial: string) {
  const mapped = exactHeader(fields, key);
  return !fields.has(key) || mapped === initial ? undefined : mapped;
}

function selectedFile(fields: FormData, key: string): File | null {
  const file = fields.get(key);
  return file instanceof File && file.name ? file : null;
}

async function fileContent(
  file: File,
  signal: AbortSignal,
): Promise<GraphFile> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const cancel = () => reader.abort();
    signal.addEventListener("abort", cancel, { once: true });
    reader.onloadend = () => {
      signal.removeEventListener("abort", cancel);
      if (signal.aborted) {
        reject(signal.reason);
      } else if (reader.error || typeof reader.result !== "string") {
        reject(new Error("The selected file could not be read."));
      } else {
        resolve({
          content: reader.result.slice(reader.result.indexOf(",") + 1),
          base64: true,
        });
      }
    };
    reader.readAsDataURL(file);
  });
}

function attributeColumns(text: string): Record<string, string> {
  const mappings = text.split(/\r?\n/).filter((line) => line.trim());
  const attributes = new Set<string>();
  return Object.fromEntries(
    mappings.map((line) => {
      const separator = line.indexOf("=");
      const attribute = line.slice(0, separator).trim();
      const header = line.slice(separator + 1);
      if (separator <= 0 || !attribute || !header.trim()) {
        throw new Error(
          "Write additional attributes as attribute=column, one per line.",
        );
      }
      if (attributes.has(attribute)) {
        throw new Error(
          `The attribute “${attribute}” is mapped more than once.`,
        );
      }
      attributes.add(attribute);
      return [attribute, header];
    }),
  );
}

function csvColumns(fields: FormData): CsvColumnMapping {
  return {
    source: exactHeader(fields, "source") ?? "source",
    target: exactHeader(fields, "target") ?? "target",
    edge_id: optionalColumn(fields, "edge_id", "edge_id"),
    weight: optionalColumn(fields, "weight", "weight"),
    edge_attributes_json: optionalColumn(
      fields,
      "edge_attributes_json",
      "attributes",
    ),
    edge_attributes: attributeColumns(formText(fields, "edge_attributes")),
    node_id: exactHeader(fields, "node_id") ?? "id",
    node_label: optionalColumn(fields, "node_label", "label"),
    node_position_x: optionalColumn(fields, "node_position_x", "x"),
    node_position_y: optionalColumn(fields, "node_position_y", "y"),
    node_attributes_json: optionalColumn(
      fields,
      "node_attributes_json",
      "attributes",
    ),
    node_attributes: attributeColumns(formText(fields, "node_attributes")),
  };
}

function importOptions(format: Format, fields: FormData): ImportRequest {
  const weighting = formText(fields, "weighted");
  const policy = column(
    fields,
    "duplicate_policy",
  ) as ImportRequest["duplicate_policy"];
  return {
    format,
    encoding: formText(fields, "encoding") as ImportRequest["encoding"],
    graph_name: column(fields, "graph_name") ?? "Imported graph",
    duplicate_policy: policy ?? "error",
    directed: fields.has("directed"),
    weighted: weighting ? weighting === "weighted" : null,
    weight_unit: column(fields, "weight_unit"),
    multigraph: policy === "allow_parallel",
    allow_self_loops: fields.has("allow_self_loops"),
    delimiter: (column(fields, "delimiter") ??
      ",") as ImportRequest["delimiter"],
    csv: format === "csv" ? csvColumns(fields) : undefined,
  };
}

function FormatField({
  format,
  onChange,
}: {
  format: Format;
  onChange: (format: Format) => void;
}) {
  const { t } = useMessages(graphMessages);
  return (
    <label className="edit-field">
      <span>{t("Format")}</span>
      <select
        value={format}
        onChange={(event) => onChange(event.currentTarget.value as Format)}
      >
        {Object.entries(formats).map(([id, label]) => (
          <option key={id} value={id}>
            {t(label)}
          </option>
        ))}
      </select>
    </label>
  );
}

function DelimiterField() {
  const { t } = useMessages(graphMessages);
  return (
    <label className="edit-field">
      <span>{t("Delimiter")}</span>
      <select name="delimiter" defaultValue=",">
        <option value=",">{t("Comma")}</option>
        <option value={"\t"}>{t("Tab")}</option>
        <option value=";">{t("Semicolon")}</option>
        <option value="|">{t("Pipe")}</option>
      </select>
    </label>
  );
}

function CsvFields({ hasNodes }: { hasNodes: boolean }) {
  const { t } = useMessages(graphMessages);
  const required = [
    ...edgeMapping.slice(0, 3),
    ...(hasNodes ? nodeMapping.slice(0, 2) : []),
  ];
  const optional = [
    ...edgeMapping.slice(3),
    ...(hasNodes ? nodeMapping.slice(2) : []),
  ];
  return (
    <details className="file-mapping" open>
      <summary>{t("CSV column mapping")}</summary>
      <p className="generator-description">
        {t(
          "Use the exact header names. Leave optional fields blank when absent.",
        )}
      </p>
      <div className="generator-parameters">
        <DelimiterField />
        {required.map((field) => (
          <label className="edit-field" key={field.key}>
            <span>{t(field.label)}</span>
            <input
              name={field.key}
              defaultValue={field.initial}
              required={
                field.required && (field.key === "node_id" || !hasNodes)
              }
            />
          </label>
        ))}
      </div>
      <details className="file-advanced">
        <summary>{t("Identifiers, positions and attributes")}</summary>
        <div className="generator-parameters">
          {optional.map((field) => (
            <label className="edit-field" key={field.key}>
              <span>{t(field.label)}</span>
              <input name={field.key} defaultValue={field.initial} />
            </label>
          ))}
          <label className="edit-field generator-wide">
            <span>{t("Additional edge attributes")}</span>
            <textarea
              name="edge_attributes"
              rows={2}
              placeholder={t("interaction=Type")}
            />
            <small>{t("Write one attribute=column mapping per line.")}</small>
          </label>
          {hasNodes && (
            <label className="edit-field generator-wide">
              <span>{t("Additional node attributes")}</span>
              <textarea
                name="node_attributes"
                rows={2}
                placeholder={t("group=Category")}
              />
              <small>{t("Write one attribute=column mapping per line.")}</small>
            </label>
          )}
        </div>
      </details>
    </details>
  );
}

function ImportSettings() {
  const { t } = useMessages(graphMessages);
  return (
    <details className="file-mapping">
      <summary>{t("Graph interpretation")}</summary>
      <div className="generator-parameters">
        <label className="edit-field">
          <span>{t("Graph name")}</span>
          <input
            name="graph_name"
            maxLength={120}
            defaultValue="Imported graph"
          />
        </label>
        <label className="edit-field">
          <span>{t("Duplicate edges")}</span>
          <select name="duplicate_policy" defaultValue="error">
            <option value="error">{t("Report an error")}</option>
            <option value="skip">{t("Keep the first edge")}</option>
            <option value="allow_parallel">{t("Keep parallel edges")}</option>
          </select>
        </label>
        <label className="edit-field">
          <span>{t("Weights")}</span>
          <select name="weighted" defaultValue="">
            <option value="">{t("Detect from data")}</option>
            <option value="weighted">{t("Weighted")}</option>
            <option value="unweighted">{t("Unweighted")}</option>
          </select>
        </label>
        <label className="edit-field">
          <span>{t("Weight unit (optional)")}</span>
          <input name="weight_unit" maxLength={128} />
        </label>
        <label className="check-field">
          <input type="checkbox" name="directed" />
          {t("Directed edges")}
        </label>
        <label className="check-field">
          <input type="checkbox" name="allow_self_loops" />
          {t("Allow self-loops")}
        </label>
      </div>
    </details>
  );
}

function Diagnostics({ items }: { items: Diagnostic[] | undefined }) {
  const { t, number } = useMessages(graphMessages);
  if (!items?.length) return null;
  return (
    <ul
      className="file-diagnostics"
      aria-label={t("File diagnostics")}
      aria-live="polite"
    >
      {items.map((item, index) => (
        <li key={`${item.code}-${index}`} data-severity={item.severity}>
          <strong>
            {item.severity === "error"
              ? t("Error")
              : item.severity === "warning"
                ? t("Warning")
                : t("Note")}
          </strong>
          {item.line
            ? ` ${t("on line {line}", { line: number(item.line) })}`
            : item.record
              ? ` ${t("in record {record}", { record: item.record })}`
              : ""}
          <span>{t(item.message)}</span>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  graph: Graph;
  preview: Graph | null;
  onPreview: (graph: Graph | null) => void;
  onUse: () => void;
  onClose: () => void;
};

export default function GraphFiles({
  graph,
  preview,
  onPreview,
  onUse,
  onClose,
}: Props) {
  const { t } = useMessages(graphMessages);
  const [mode, setMode] = useState<Mode>("import");
  const [format, setFormat] = useState<Format>("json");
  const [exportFormat, setExportFormat] = useState<Format>("json");
  const [report, setReport] = useState<ImportPreview | null>(null);
  const [outgoing, setOutgoing] = useState<ExportGraphFileResponse | null>(
    null,
  );
  const [hasPrimary, setHasPrimary] = useState(false);
  const [hasNodes, setHasNodes] = useState(false);
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const primaryFile = useRef<HTMLInputElement | null>(null);
  const companionFile = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  function invalidate() {
    request.current?.abort();
    setLoading(false);
    setIssue(null);
    setReport(null);
    setOutgoing(null);
    if (preview) onPreview(null);
  }

  function selectMode(next: Mode) {
    if (next === mode) return;
    invalidate();
    setHasPrimary(false);
    setHasNodes(false);
    setMode(next);
  }

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    invalidate();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        setIssue(
          error instanceof Error ? error.message : "The file request failed.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function importFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(async (signal) => {
      const file = selectedFile(fields, "data");
      const nodeFile = format === "csv" ? selectedFile(fields, "nodes") : null;
      const paste = formText(fields, "paste");
      if (file && paste.trim())
        throw new Error("Choose either a graph file or pasted graph data.");
      if (!file && !nodeFile && !paste.trim())
        throw new Error("Choose a file or paste graph data.");
      const primarySize = file?.size ?? new TextEncoder().encode(paste).length;
      const nodesSize = nodeFile?.size ?? 0;
      if (
        primarySize > maxFileSize ||
        nodesSize > maxFileSize ||
        primarySize + nodesSize > maxUploadSize
      ) {
        throw new Error(
          "Each file must be at most 16 MiB and the combined upload at most 20 MiB.",
        );
      }
      const options = importOptions(format, fields);
      const data = file ? await fileContent(file, signal) : { content: paste };
      const nodes = nodeFile ? await fileContent(nodeFile, signal) : undefined;
      const result = await previewGraphFile({ options, data, nodes }, signal);
      if (signal.aborted) return;
      setReport(result.preview);
      onPreview(result.graph);
    });
  }

  function exportFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const delimiter = (column(fields, "delimiter") ??
      ",") as ImportRequest["delimiter"];
    void run(async (signal) => {
      const result = await prepareGraphExport(
        { graph, format: exportFormat, options: { delimiter } },
        signal,
      );
      if (!signal.aborted) setOutgoing(result);
    });
  }

  return (
    <section
      className="generator-panel graph-files"
      id="graph-files"
      aria-labelledby="graph-files-title"
    >
      <div className="generator-header">
        <h3 id="graph-files-title">{t("Graph files")}</h3>
        <button type="button" onClick={onClose}>
          {t("Close files")}
        </button>
      </div>
      <div
        className="view-options file-options"
        role="group"
        aria-label={t("File operation")}
      >
        <button
          type="button"
          aria-pressed={mode === "import"}
          onClick={() => selectMode("import")}
        >
          {t("Import")}
        </button>
        <button
          type="button"
          aria-pressed={mode === "export"}
          onClick={() => selectMode("export")}
        >
          {t("Export")}
        </button>
      </div>
      {mode === "import" ? (
        <form
          className="generator-form"
          onChange={invalidate}
          onSubmit={importFile}
        >
          <div className="generator-parameters">
            <FormatField
              format={format}
              onChange={(value) => {
                setHasPrimary(false);
                setHasNodes(false);
                setFormat(value);
              }}
            />
            <label className="edit-field">
              <span>{t("File encoding")}</span>
              <select name="encoding" defaultValue="utf-8-sig">
                {Object.entries(encodings).map(([id, label]) => (
                  <option key={id} value={id}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="file-source-fields" key={format}>
            <div className="file-source">
              <label className="edit-field">
                <span>
                  {t(format === "csv" ? "Edge CSV file" : "Graph file")}
                </span>
                <input
                  type="file"
                  name="data"
                  ref={primaryFile}
                  onChange={(event) =>
                    setHasPrimary(Boolean(event.currentTarget.files?.length))
                  }
                />
              </label>
              {hasPrimary && (
                <button
                  type="button"
                  className="clear-file"
                  onClick={() => {
                    if (primaryFile.current) primaryFile.current.value = "";
                    setHasPrimary(false);
                    invalidate();
                  }}
                >
                  {t("Clear graph file")}
                </button>
              )}
            </div>
            {format === "csv" && (
              <div className="file-source">
                <label className="edit-field">
                  <span>{t("Node CSV file (optional)")}</span>
                  <input
                    type="file"
                    name="nodes"
                    ref={companionFile}
                    onChange={(event) =>
                      setHasNodes(Boolean(event.currentTarget.files?.length))
                    }
                  />
                </label>
                {hasNodes && (
                  <button
                    type="button"
                    className="clear-file"
                    onClick={() => {
                      if (companionFile.current)
                        companionFile.current.value = "";
                      setHasNodes(false);
                      invalidate();
                    }}
                  >
                    {t("Clear node file")}
                  </button>
                )}
              </div>
            )}
            <label className="edit-field generator-wide" hidden={hasPrimary}>
              <span>
                {t("Or paste")}{" "}
                {t(format === "csv" ? "the edge CSV" : "graph data")}
              </span>
              <textarea
                name="paste"
                rows={3}
                spellCheck={false}
                disabled={hasPrimary}
              />
            </label>
          </div>
          {format === "csv" && <CsvFields hasNodes={hasNodes} />}
          {(format === "csv" ||
            format === "edge_list" ||
            format === "adjacency_list") && <ImportSettings />}
          <Diagnostics items={report?.diagnostics} />
          <div className="button-pair">
            <button
              type="submit"
              className={preview ? undefined : "primary"}
              disabled={loading}
            >
              {t(loading ? "Reading…" : "Preview import")}
            </button>
            {preview && (
              <button type="button" className="primary" onClick={onUse}>
                {t("Use imported graph")}
              </button>
            )}
          </div>
        </form>
      ) : (
        <form
          className="generator-form"
          onChange={invalidate}
          onSubmit={exportFile}
        >
          <div className="generator-parameters">
            <FormatField format={exportFormat} onChange={setExportFormat} />
            {exportFormat === "csv" && <DelimiterField />}
          </div>
          <Diagnostics items={outgoing?.warnings} />
          <div className="button-pair">
            <button
              type="submit"
              className={outgoing ? undefined : "primary"}
              disabled={loading}
            >
              {t(loading ? "Preparing…" : "Prepare export")}
            </button>
            {outgoing && (
              <button
                type="button"
                className="primary"
                onClick={() =>
                  download(
                    outgoing.filename,
                    outgoing.media_type,
                    outgoing.text,
                  )
                }
              >
                {t("Download {filename}", { filename: outgoing.filename })}
              </button>
            )}
            {outgoing?.companion_filename &&
              outgoing.companion_media_type &&
              outgoing.companion_text !== null && (
                <button
                  type="button"
                  onClick={() =>
                    download(
                      outgoing.companion_filename!,
                      outgoing.companion_media_type!,
                      outgoing.companion_text ?? "",
                    )
                  }
                >
                  {t("Download {filename}", {
                    filename: outgoing.companion_filename,
                  })}
                </button>
              )}
          </div>
        </form>
      )}
      {issue && (
        <p className="graph-issue generator-error" role="alert">
          {t(issue)}
        </p>
      )}
    </section>
  );
}
