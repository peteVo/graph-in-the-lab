import type {
  Analytics,
  DegreeBin,
  NodeMetrics,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { computeGraphAnalytics, download } from "./api";
import type { Graph } from "./graph";

const PAGE = 20;
const columns = [
  ["degree", "Degree"],
  ["in_degree", "In-degree"],
  ["out_degree", "Out-degree"],
  ["clustering", "Clustering"],
  ["triangles", "Triangles"],
  ["degree_centrality", "Degree centrality"],
  ["closeness", "Closeness"],
  ["betweenness", "Betweenness"],
  ["eigenvector", "Eigenvector"],
  ["pagerank", "PageRank"],
] as const;
type Metric = (typeof columns)[number][0];
type PathMode = Analytics["path_mode"];

const numberFormat = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 6,
});

function value(number: number | null) {
  return number === null ? "Unavailable" : numberFormat.format(number);
}

function Paging({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (total <= PAGE) return null;
  return (
    <div className="table-pages">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </button>
      <span aria-live="polite">
        {page * PAGE + 1}–{Math.min((page + 1) * PAGE, total)} of {total}
      </span>
      <button
        type="button"
        disabled={(page + 1) * PAGE >= total}
        onClick={() => onPage(page + 1)}
      >
        Next
      </button>
    </div>
  );
}

function DegreePlot({ analytics }: { analytics: Analytics }) {
  const [series, setSeries] =
    useState<keyof Analytics["degree_distribution"]>("total");
  const [page, setPage] = useState(0);
  const bins: DegreeBin[] = analytics.degree_distribution[series] ?? [];
  const maximum = Math.max(1, ...bins.map(({ nodes }) => nodes));
  return (
    <section className="table-section" aria-labelledby="degree-plot-title">
      <h3 id="degree-plot-title">Degree distribution</h3>
      {analytics.directed && (
        <label className="edit-field">
          <span>Degree direction</span>
          <select
            value={series}
            onChange={(event) => {
              setSeries(event.currentTarget.value as typeof series);
              setPage(0);
            }}
          >
            <option value="total">Total</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
          </select>
        </label>
      )}
      {bins.length ? (
        <>
          <div className="degree-axes" aria-hidden="true">
            <span>Degree</span>
            <span>Nodes</span>
          </div>
          <ol className="degree-bars" aria-label="Node counts by degree">
            {bins
              .slice(page * PAGE, (page + 1) * PAGE)
              .map(({ degree, nodes }) => (
                <li
                  key={degree}
                  aria-label={`Degree ${degree}, ${nodes} nodes`}
                >
                  <span>{degree}</span>
                  <span className="degree-track" aria-hidden="true">
                    <span style={{ width: `${(100 * nodes) / maximum}%` }} />
                  </span>
                  <strong>{nodes}</strong>
                </li>
              ))}
          </ol>
          <Paging page={page} total={bins.length} onPage={setPage} />
        </>
      ) : (
        <p>The graph has no nodes.</p>
      )}
    </section>
  );
}

function byMetric(a: NodeMetrics, b: NodeMetrics, metric: Metric) {
  const left = a[metric];
  const right = b[metric];
  if (left === right) return a.id.localeCompare(b.id);
  if (left === null) return 1;
  if (right === null) return -1;
  return right - left;
}

function NodeTable({ analytics }: { analytics: Analytics }) {
  const [sort, setSort] = useState<Metric | "id">("id");
  const [page, setPage] = useState(0);
  const metrics = [...analytics.nodes].sort((a, b) =>
    sort === "id" ? a.id.localeCompare(b.id) : byMetric(a, b, sort),
  );
  const available = columns.filter(
    ([key]) =>
      analytics.directed || (key !== "in_degree" && key !== "out_degree"),
  );
  return (
    <section className="table-section" aria-labelledby="node-metrics-title">
      <h3 id="node-metrics-title">Node metrics</h3>
      {metrics.length ? (
        <>
          <label className="edit-field">
            <span>Sort by</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.currentTarget.value as Metric | "id");
                setPage(0);
              }}
            >
              <option value="id">Node ID</option>
              {available.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="table-scroll"
            role="region"
            aria-label="Scrollable node metrics"
            tabIndex={0}
          >
            <table aria-label="Node metrics">
              <thead>
                <tr>
                  <th scope="col">Node</th>
                  <th scope="col">Component</th>
                  {analytics.directed && <th scope="col">Strong component</th>}
                  {available.map(([key, label]) => (
                    <th key={key} scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.slice(page * PAGE, (page + 1) * PAGE).map((metric) => (
                  <tr key={metric.id}>
                    <th scope="row">
                      {metric.label ?? metric.id}
                      {metric.label && <small>{metric.id}</small>}
                    </th>
                    <td>{metric.component}</td>
                    {analytics.directed && <td>{metric.strong_component}</td>}
                    {available.map(([key]) => (
                      <td key={key}>{value(metric[key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paging page={page} total={metrics.length} onPage={setPage} />
        </>
      ) : (
        <p>No node metrics.</p>
      )}
    </section>
  );
}

function Results({ analytics }: { analytics: Analytics }) {
  const distanceUnit = analytics.distance_unit;
  const data = [
    ["Density", value(analytics.density)],
    ["Mean clustering", value(analytics.average_clustering)],
    ["Assortativity", value(analytics.assortativity)],
    ["Triangles", value(analytics.triangles)],
    [
      "Reachable pairs",
      `${value(analytics.paths.reachable_pairs)} of ${value(analytics.paths.possible_pairs)}`,
    ],
    ["Mean reachable distance", value(analytics.paths.mean)],
    ["Longest finite distance", value(analytics.paths.longest_finite)],
    ["Diameter", value(analytics.paths.diameter)],
  ];
  return (
    <>
      <div className="analytics-overview">
        <section
          className="table-section"
          aria-labelledby="network-summary-title"
        >
          <h3 id="network-summary-title">Network summary</h3>
          <dl className="analytics-summary">
            {data.map(([label, measured]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{measured}</dd>
              </div>
            ))}
          </dl>
          <p>
            {analytics.nodes.length}{" "}
            {analytics.nodes.length === 1 ? "node" : "nodes"},{" "}
            {analytics.projected_edges} distinct{" "}
            {analytics.projected_edges === 1 ? "edge" : "edges"}
          </p>
          {(analytics.ignored_loops > 0 || analytics.collapsed_edges > 0) && (
            <p>
              Analysis removed {analytics.ignored_loops} loops and collapsed{" "}
              {analytics.collapsed_edges} parallel edges.
            </p>
          )}
          <p>
            {distanceUnit
              ? `Distance unit is ${distanceUnit}.`
              : "Distances use the input weights."}
          </p>
        </section>
        <DegreePlot analytics={analytics} />
      </div>
      <section
        className="table-section"
        aria-labelledby="component-summary-title"
      >
        <h3 id="component-summary-title">Components</h3>
        <p>
          {analytics.components.length}{" "}
          {analytics.directed ? "weakly connected" : "connected"}{" "}
          {analytics.components.length === 1 ? "component" : "components"}
          {analytics.strong_components &&
            ` · ${analytics.strong_components.length} strongly connected`}
        </p>
        <p>Component numbers group the member nodes in the table.</p>
      </section>
      <NodeTable analytics={analytics} />
      {analytics.notices.map((notice) => (
        <p className="analytics-notice" key={notice}>
          {notice}
        </p>
      ))}
    </>
  );
}

export default function GraphAnalytics({
  graph,
  visible,
  onClose,
}: {
  graph: Graph;
  visible: Graph;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<PathMode>("hops");
  const [scope, setScope] = useState("full");
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [result, setResult] = useState<{
    graph: Graph;
    data: Analytics;
    run: number;
  }>();
  const request = useRef<AbortController>(null);
  const input = scope === "visible" ? visible : graph;
  const pathMode = input.settings.weighted ? mode : "hops";

  useEffect(() => () => request.current?.abort(), []);

  async function run() {
    setPending(true);
    setIssue(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const data = await computeGraphAnalytics(
        { graph: input, path_mode: pathMode },
        AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
      );
      setResult((previous) => ({
        graph: input,
        data,
        run: (previous?.run ?? 0) + 1,
      }));
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error
            ? error.message
            : "Could not analyze the graph.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section
      id="graph-analytics"
      className="analytics-panel"
      aria-labelledby="graph-analytics-title"
    >
      <div className="project-header">
        <h3 id="graph-analytics-title">Graph analytics</h3>
        <button type="button" onClick={onClose}>
          Close analytics
        </button>
      </div>
      <form
        className="analytics-controls"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <label className="edit-field">
          <span>Graph scope</span>
          <select
            value={scope}
            disabled={pending}
            onChange={(event) => setScope(event.currentTarget.value)}
          >
            <option value="full">Full graph</option>
            <option value="visible">Visible nodes and edges</option>
          </select>
        </label>
        <label className="edit-field">
          <span>Path lengths</span>
          <select
            value={pathMode}
            disabled={pending || !input.settings.weighted}
            onChange={(event) => setMode(event.currentTarget.value as PathMode)}
          >
            <option value="hops">Unweighted hops</option>
            <option value="distance">Edge weights as distances</option>
          </select>
        </label>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? "Analyzing…" : "Analyze graph"}
        </button>
      </form>
      {issue && (
        <p className="graph-issue" role="alert">
          {issue}
        </p>
      )}
      {result &&
        (result.graph !== input || result.data.path_mode !== pathMode) && (
          <p className="analytics-notice" aria-live="polite">
            Run the analysis again to update these results.
          </p>
        )}
      {result &&
        result.graph === input &&
        result.data.path_mode === pathMode && (
          <button
            type="button"
            onClick={() =>
              download(
                "analytics.json",
                "application/json",
                JSON.stringify(
                  {
                    graph: result.graph,
                    analytics: result.data,
                  },
                  null,
                  2,
                ),
              )
            }
          >
            Download analysis JSON
          </button>
        )}
      {result && <Results key={result.run} analytics={result.data} />}
    </section>
  );
}
