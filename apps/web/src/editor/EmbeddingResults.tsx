import { useState } from "react";
import type { Embedding, EmbeddingReport } from "@graph-in-the-lab/contracts";
import { download } from "./api";
import { graphPalette } from "./graphPalette";
import type { ModelPanelProps } from "./useModelPreview";
import type { CanvasTheme } from "./useWorkbenchTheme";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

const methods = { spectral: "Spectral", walk: "Walk contexts" };
type Method = keyof typeof methods;

export function EmbeddingFields() {
  const { t } = useMessages(scienceMessages);
  return (
    <>
      <label className="edit-field">
        {t("Dimensions")}
        <input
          required
          type="number"
          name="dimensions"
          min={2}
          max={8}
          defaultValue={4}
        />
      </label>
      <label className="edit-field">
        {t("Clusters")}
        <input
          required
          type="number"
          name="clusters"
          min={2}
          max={8}
          defaultValue={3}
        />
      </label>
      <label className="edit-field">
        {t("Return p")}
        <input
          required
          type="number"
          name="p"
          min={0.25}
          max={4}
          step="any"
          defaultValue={1}
        />
      </label>
      <label className="edit-field">
        {t("Explore q")}
        <input
          required
          type="number"
          name="q"
          min={0.25}
          max={4}
          step="any"
          defaultValue={1}
        />
      </label>
    </>
  );
}

function Projection({
  result,
  title,
  theme,
}: {
  result: Embedding;
  title: string;
  theme: CanvasTheme;
}) {
  const { t, number } = useMessages(scienceMessages);
  const { positions, nodes } = result.graph;
  const points = Object.values(positions);
  const x = points.map((point) => point.x);
  const y = points.map((point) => point.y);
  const maxX = Math.max(...x),
    minX = Math.min(...x),
    maxY = Math.max(...y),
    minY = Math.min(...y);
  const scale =
    1 / Math.max((maxX - minX) / 304, (maxY - minY) / 148, Number.EPSILON);
  const cx = (maxX + minX) / 2,
    cy = (maxY + minY) / 2;
  const palette = graphPalette[theme].category;
  return (
    <figure>
      <figcaption>
        <strong>{title}</strong> ·{" "}
        {result.retained === null
          ? t("Flat projection")
          : number(100 * result.retained, 1) + t("% of variance shown")}
      </figcaption>
      <svg
        viewBox="0 0 360 184"
        role="img"
        aria-label={t("{title} by cluster on principal components 1 and 2", {
          title,
        })}
      >
        <path d="M25 10 V161 H342" stroke="var(--control-line)" fill="none" />
        <text x="1" y="12">
          {t("PC2")}
        </text>
        <text x="322" y="178">
          {t("PC1")}
        </text>
        {nodes.map((node) => {
          const point = positions[node.id];
          const group = Number(node.attributes.cluster);
          return (
            <circle
              key={node.id}
              cx={184 + (point.x - cx) * scale}
              cy={85 - (point.y - cy) * scale}
              r="3.1"
              fill={palette[group - 1]}
              stroke="var(--paper)"
              strokeWidth="0.6"
            >
              <title>
                {node.id} · {t("Cluster")} {group}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="cluster-key">
        {result.groups.map((group, i) => (
          <span key={i}>
            <i style={{ backgroundColor: palette[i] }} />
            {t("Group")} {i + 1} ({group.length})
          </span>
        ))}
      </div>
      <p>
        {t("Inertia")} {number(result.inertia, 4, "significant")}
      </p>
    </figure>
  );
}

function exportVectors(report: EmbeddingReport, method: Method) {
  const { graph } = report[method];
  const features = Array.from(
    { length: report.request.dimensions },
    (_, i) => "component_" + (i + 1),
  );
  const rows = graph.nodes.map(({ id, attributes }) => [
    id,
    attributes.cluster,
    graph.positions[id].x,
    graph.positions[id].y,
    ...features.map((key) => attributes[key]),
  ]);
  download(
    method + "-vectors.csv",
    "text/csv",
    [["record_id", "cluster", "pc1", "pc2", ...features], ...rows]
      .map((row) => row.join(","))
      .join("\r\n") + "\r\n",
  );
}

export default function EmbeddingResults({
  report,
  onUse,
  onPreview,
  theme,
}: ModelPanelProps & { report: EmbeddingReport; theme: CanvasTheme }) {
  const { t, number } = useMessages(scienceMessages);
  const [method, setMethod] = useState<Method>("spectral");
  const { graph } = report[method];
  return (
    <>
      <p role="status">
        {number(graph.nodes.length)} {t("Nodes").toLowerCase()} ·{" "}
        {number(graph.edges.length)} {t("Edges").toLowerCase()} ·{" "}
        {number(report.isolates)} {t("isolated")} · {t("Adjusted Rand")}{" "}
        {number(report.adjusted_rand, 3)} · {t("Normalized mutual information")}{" "}
        {number(report.normalized_mutual_information, 3)}
      </p>
      <div className="embedding-plots">
        <Projection
          title={methods.spectral}
          result={report.spectral}
          theme={theme}
        />
        <Projection title={methods.walk} result={report.walk} theme={theme} />
      </div>
      <p>
        {t(
          "K-means uses all {count} dimensions. Each plot has its own axes and group numbers. Both scores measure agreement between partitions. A score of 1 means perfect agreement. Inertia depends on scale and cannot rank these methods.",
          { count: report.request.dimensions },
        )}
        {/* K-means uses all {report.request.dimensions} dimensions. Each plot has
        its own axes and group numbers. Both scores measure agreement between
        partitions. A score of 1 means perfect agreement. Inertia depends on
          scale and cannot rank these methods. */}
      </p>
      <div
        className="button-pair"
        role="group"
        aria-label={t("Preview and export")}
      >
        {(["spectral", "walk"] as const).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={key === method}
            onClick={() => {
              setMethod(key);
              onPreview(report[key].graph);
            }}
          >
            {methods[key]}
          </button>
        ))}
      </div>
      <details className="run-details">
        <summary>
          {t("Inspect {method} coordinates", {
            method: t(methods[method]).toLowerCase(),
          })}
        </summary>
        <div className="structure-scroll">
          <table aria-label={t("Projected coordinates")}>
            <thead>
              <tr>
                <th>{t("ID")}</th>
                <th>{t("Group")}</th>
                <th>{t("PC1")}</th>
                <th>{t("PC2")}</th>
              </tr>
            </thead>
            <tbody>
              {graph.nodes.map(({ id, attributes }) => (
                <tr key={id}>
                  <th scope="row">{id}</th>
                  <td>{attributes.cluster}</td>
                  <td>{graph.positions[id].x.toPrecision(5)}</td>
                  <td>{graph.positions[id].y.toPrecision(5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="inspector-hint">
        {graph.attributes.credit} · {graph.attributes.license}.{" "}
        {t(
          "The CSV contains the selected vectors. JSON includes both graphs with source labels, settings and hashes.",
        )}
      </p>
      <div className="button-pair">
        <button type="button" onClick={() => exportVectors(report, method)}>
          {t("Download vectors CSV")}
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              "embeddings.json",
              "application/json",
              JSON.stringify(report, null, 2),
            )
          }
        >
          {t("Download comparison JSON")}
        </button>
        <button type="button" onClick={onUse}>
          {t("Use {method} graph", {
            method: t(methods[method]).toLowerCase(),
          })}
        </button>
      </div>
    </>
  );
}
