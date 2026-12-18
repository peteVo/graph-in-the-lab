import { useState } from "react";
import type { Embedding, EmbeddingReport } from "@graph-in-the-lab/contracts";
import { download } from "./api";
import { graphPalette } from "./graphPalette";
import type { ModelPanelProps } from "./useModelPreview";
import type { CanvasTheme } from "./useWorkbenchTheme";

const methods = { spectral: "Spectral", walk: "Walk contexts" };
type Method = keyof typeof methods;

export function EmbeddingFields() {
  return (
    <>
      <label className="edit-field">
        Dimensions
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
        Clusters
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
        Return p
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
        Explore q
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
          ? "Flat projection"
          : (100 * result.retained).toFixed(1) + "% of variance shown"}
      </figcaption>
      <svg
        viewBox="0 0 360 184"
        role="img"
        aria-label={title + " by cluster on principal components 1 and 2"}
      >
        <path d="M25 10 V161 H342" stroke="var(--control-line)" fill="none" />
        <text x="1" y="12">
          PC2
        </text>
        <text x="322" y="178">
          PC1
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
                {node.id} · Cluster {group}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="cluster-key">
        {result.groups.map((group, i) => (
          <span key={i}>
            <i style={{ backgroundColor: palette[i] }} />
            Group {i + 1} ({group.length})
          </span>
        ))}
      </div>
      <p>Inertia {result.inertia.toPrecision(4)}</p>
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
  const [method, setMethod] = useState<Method>("spectral");
  const { graph } = report[method];
  return (
    <>
      <p role="status">
        {graph.nodes.length} nodes · {graph.edges.length} edges ·{" "}
        {report.isolates} isolated · Adjusted Rand{" "}
        {report.adjusted_rand.toFixed(3)} · Normalized mutual information{" "}
        {report.normalized_mutual_information.toFixed(3)}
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
        K-means uses all {report.request.dimensions} dimensions. Each plot has
        its own axes and group numbers. Both scores measure agreement between
        partitions. A score of 1 means perfect agreement. Inertia depends on
        scale and cannot rank these methods.
      </p>
      <div className="button-pair" role="group" aria-label="Preview and export">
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
        <summary>Inspect {methods[method].toLowerCase()} coordinates</summary>
        <div className="structure-scroll">
          <table aria-label="Projected coordinates">
            <thead>
              <tr>
                <th>ID</th>
                <th>Group</th>
                <th>PC1</th>
                <th>PC2</th>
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
        {graph.attributes.credit} · {graph.attributes.license}. The CSV contains
        the selected vectors. JSON includes both graphs with source labels,
        settings and hashes.
      </p>
      <div className="button-pair">
        <button type="button" onClick={() => exportVectors(report, method)}>
          Download vectors CSV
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
          Download comparison JSON
        </button>
        <button type="button" onClick={onUse}>
          Use {methods[method].toLowerCase()} graph
        </button>
      </div>
    </>
  );
}
