import ProjectionDetails from "./ProjectionDetails";
import { ActiveInput } from "./GraphReadiness";
import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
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

function value(
  value: number | null,
  format: (value: number) => string,
  unavailable: string,
) {
  return value === null ? unavailable : format(value);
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
  const { t, number } = useMessages(graphMessages);
  if (total <= PAGE) return null;
  return (
    <div className="table-pages">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        {t("Previous")}
      </button>
      <span aria-live="polite">
        {number(page * PAGE + 1)}–{number(Math.min((page + 1) * PAGE, total))}{" "}
        {t("of {total}", { total: number(total) })}
      </span>
      <button
        type="button"
        disabled={(page + 1) * PAGE >= total}
        onClick={() => onPage(page + 1)}
      >
        {t("Next")}
      </button>
    </div>
  );
}

function DegreePlot({ analytics }: { analytics: Analytics }) {
  const { t } = useMessages(graphMessages);
  const [series, setSeries] =
    useState<keyof Analytics["degree_distribution"]>("total");
  const [page, setPage] = useState(0);
  const bins: DegreeBin[] = analytics.degree_distribution[series] ?? [];
  const maximum = Math.max(1, ...bins.map(({ nodes }) => nodes));
  return (
    <section className="table-section" aria-labelledby="degree-plot-title">
      <h3 id="degree-plot-title">{t("Degree distribution")}</h3>
      {analytics.directed && (
        <label className="edit-field">
          <span>{t("Degree direction")}</span>
          <select
            value={series}
            onChange={(event) => {
              setSeries(event.currentTarget.value as typeof series);
              setPage(0);
            }}
          >
            <option value="total">{t("Total")}</option>
            <option value="incoming">{t("Incoming")}</option>
            <option value="outgoing">{t("Outgoing")}</option>
          </select>
        </label>
      )}
      {bins.length ? (
        <>
          <div className="degree-axes" aria-hidden="true">
            <span>{t("Degree")}</span>
            <span>{t("Nodes")}</span>
          </div>
          <ol className="degree-bars" aria-label={t("Node counts by degree")}>
            {bins
              .slice(page * PAGE, (page + 1) * PAGE)
              .map(({ degree, nodes }) => (
                <li
                  key={degree}
                  aria-label={t("Degree {degree}, {nodes} nodes", {
                    degree,
                    nodes,
                  })}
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
        <p>{t("The graph has no nodes.")}</p>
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
  const { t, locale } = useMessages(graphMessages);
  const metricFormat = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 6,
  });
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
      <h3 id="node-metrics-title">{t("Node metrics")}</h3>
      {metrics.length ? (
        <>
          <label className="edit-field">
            <span>{t("Sort by")}</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.currentTarget.value as Metric | "id");
                setPage(0);
              }}
            >
              <option value="id">{t("Node ID")}</option>
              {available.map(([key, label]) => (
                <option key={key} value={key}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          <div
            className="table-scroll"
            role="region"
            aria-label={t("Scrollable node metrics")}
            tabIndex={0}
          >
            <table aria-label={t("Node metrics")}>
              <thead>
                <tr>
                  <th scope="col">{t("Node")}</th>
                  <th scope="col">{t("Component")}</th>
                  {analytics.directed && (
                    <th scope="col">{t("Strong component")}</th>
                  )}
                  {available.map(([key, label]) => (
                    <th key={key} scope="col">
                      {t(label)}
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
                      <td key={key}>
                        {value(
                          metric[key],
                          metricFormat.format,
                          t("Unavailable"),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paging page={page} total={metrics.length} onPage={setPage} />
        </>
      ) : (
        <p>{t("No node metrics.")}</p>
      )}
    </section>
  );
}

function Results({ analytics }: { analytics: Analytics }) {
  const { t, number, locale } = useMessages(graphMessages);
  const formatMetric = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 6,
  }).format;
  const distanceUnit =
    analytics.path_mode === "hops" ? t("hops") : analytics.distance_unit;
  const data = [
    ["Density", value(analytics.density, formatMetric, t("Unavailable"))],
    [
      "Mean clustering",
      value(analytics.average_clustering, formatMetric, t("Unavailable")),
    ],
    [
      "Assortativity",
      value(analytics.assortativity, formatMetric, t("Unavailable")),
    ],
    ["Triangles", value(analytics.triangles, formatMetric, t("Unavailable"))],
    [
      "Reachable pairs",
      `${value(analytics.paths.reachable_pairs, formatMetric, t("Unavailable"))} ${t("of {total}", { total: value(analytics.paths.possible_pairs, formatMetric, t("Unavailable")) })}`,
    ],
    [
      "Mean reachable distance",
      value(analytics.paths.mean, formatMetric, t("Unavailable")),
    ],
    [
      "Longest finite distance",
      value(analytics.paths.longest_finite, formatMetric, t("Unavailable")),
    ],
    [
      "Diameter",
      value(analytics.paths.diameter, formatMetric, t("Unavailable")),
    ],
  ];
  return (
    <>
      <div className="analytics-overview">
        <section
          className="table-section"
          aria-labelledby="network-summary-title"
        >
          <h3 id="network-summary-title">{t("Network summary")}</h3>
          <dl className="analytics-summary">
            {data.map(([label, measured]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd>{measured}</dd>
              </div>
            ))}
          </dl>
          <p>
            {number(analytics.nodes.length)}{" "}
            {t(analytics.nodes.length === 1 ? "node" : "nodes")},{" "}
            {number(analytics.projected_edges)} {t("distinct")}{" "}
            {t(analytics.projected_edges === 1 ? "edge" : "edges")}
          </p>
          {(analytics.ignored_loops > 0 || analytics.collapsed_edges > 0) && (
            <p>
              {t(
                "Analysis removed {loops} loops and collapsed {edges} parallel edges.",
                {
                  loops: number(analytics.ignored_loops),
                  edges: number(analytics.collapsed_edges),
                },
              )}
            </p>
          )}
          <p>
            {distanceUnit
              ? t("Distance unit is {unit}.", { unit: distanceUnit })
              : t("Distances use the input weights.")}
          </p>
        </section>
        <DegreePlot analytics={analytics} />
      </div>
      <section
        className="table-section"
        aria-labelledby="component-summary-title"
      >
        <h3 id="component-summary-title">{t("Components")}</h3>
        <p>
          {analytics.components.length}{" "}
          {t(analytics.directed ? "weakly connected" : "connected")}{" "}
          {t(analytics.components.length === 1 ? "component" : "components")}
          {analytics.strong_components &&
            ` · ${number(analytics.strong_components.length)} ${t("strongly connected")}`}
        </p>
        <p>{t("Component numbers group the member nodes in the table.")}</p>
      </section>
      <ProjectionDetails log={analytics.projection} />
      <NodeTable analytics={analytics} />
      {analytics.notices.map((notice) => (
        <p className="analytics-notice" key={notice}>
          {t(notice)}
        </p>
      ))}
    </>
  );
}

export default function GraphAnalytics({
  graph,
  revision,
  visible,
  onClose,
}: {
  graph: Graph;
  revision?: number;
  visible: Graph;
  onClose: () => void;
}) {
  const { t } = useMessages(graphMessages);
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
            : t("Could not analyze the graph."),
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
        <h3 id="graph-analytics-title">{t("Graph analytics")}</h3>
        <button type="button" onClick={onClose}>
          {t("Close analytics")}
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
          <span>{t("Graph scope")}</span>
          <select
            value={scope}
            disabled={pending}
            onChange={(event) => setScope(event.currentTarget.value)}
          >
            <option value="full">{t("Full graph")}</option>
            <option value="visible">{t("Visible nodes and edges")}</option>
          </select>
        </label>
        <label className="edit-field">
          <span>{t("Path lengths")}</span>
          <select
            value={pathMode}
            disabled={pending || !input.settings.weighted}
            onChange={(event) => setMode(event.currentTarget.value as PathMode)}
          >
            <option value="hops">{t("Unweighted hops")}</option>
            <option value="distance">{t("Edge weights as distances")}</option>
          </select>
        </label>
        <ActiveInput
          graph={input}
          revision={revision}
          filtered={scope === "visible"}
        />
        <button type="submit" className="primary" disabled={pending}>
          {t(pending ? "Analyzing…" : "Analyze graph")}
        </button>
      </form>
      {issue && (
        <p className="graph-issue" role="alert">
          {t(issue)}
        </p>
      )}
      {result &&
        (result.graph !== input || result.data.path_mode !== pathMode) && (
          <p className="analytics-notice" aria-live="polite">
            {t("Run the analysis again to update these results.")}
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
            {t("Download analysis JSON")}
          </button>
        )}
      {result && <Results key={result.run} analytics={result.data} />}
    </section>
  );
}
