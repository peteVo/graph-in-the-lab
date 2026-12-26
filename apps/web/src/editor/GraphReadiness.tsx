import { useMemo, useState } from "react";
import { useMessages } from "../locale";
import { readinessMessages } from "./readinessMessages";
import { analyzeGraphReadiness } from "./readiness";
import type { Graph } from "./graph";

function ReadinessBody({ graph }: { graph: Graph }) {
  const { t } = useMessages(readinessMessages);
  const r = useMemo(() => analyzeGraphReadiness(graph), [graph]);
  const example = (items: string[]) =>
    items.length ? " · " + items.join(", ") : "";
  const actions: string[] = [];
  if (r.directed)
    actions.push(
      "Use an undirected copy for single failures only if direction can be ignored.",
    );
  if (r.weighted)
    actions.push(
      "Single failures assume equal links. Use a copy without weights if appropriate.",
    );
  if (r.multigraph || r.parallelEdges)
    actions.push(
      "Review parallel links before converting a copy to a simple graph.",
    );
  if (r.selfLoops)
    actions.push("Remove self-loops in a copy before testing single failures.");
  if (r.missingWeights && r.weighted)
    actions.push("Supply all missing weights before saving.");
  if (r.negativeWeights)
    actions.push(
      "Negative weights exclude Dijkstra and A*. Check for reachable negative cycles with Bellman–Ford.",
    );
  if (r.weakComponents > 1)
    actions.push(
      "No path crosses weak components. Check which pairs are reachable before comparing distances.",
    );
  if (!r.analyticsSupported)
    actions.push(
      "Filter the graph and choose visible nodes and edges for analytics.",
    );
  if (!r.nodes) actions.push("Add nodes and edges to study routes.");
  const metrics = [
    [t("Direction"), t(r.directed ? "Directed" : "Undirected")],
    [t("Self-loops"), r.selfLoops + example(r.selfLoopExamples)],
    [
      t("Extra parallel edges"),
      r.parallelEdges +
        example(r.parallelExamples.map((p) => p.source + " – " + p.target)),
    ],
    [
      t("Missing weights"),
      r.weighted
        ? r.missingWeights + example(r.missingWeightExamples)
        : t("Unweighted"),
    ],
    [t("Negative weights"), String(r.negativeWeights)],
    [
      t(r.directed ? "Weak components" : "Components"),
      String(r.weakComponents),
    ],
    [t("Largest sizes"), r.weakComponentSizes.join(", ") || "—"],
    [t("Isolates"), r.isolatedNodes + example(r.isolatedExamples)],
  ];
  return (
    <div className="graph-readiness-body">
      <p>
        {t("Full editor graph · {nodes} nodes · {edges} edges", {
          nodes: r.nodes,
          edges: r.edges,
        })}
      </p>
      <dl>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h4>{t("Analysis limits")}</h4>
      <ul>
        <li>
          {t(
            "Single failures · Simple undirected graph without weights or loops, up to 150 nodes and 500 edges",
          )}{" "}
          ·{" "}
          <strong>
            {t(r.edgeFailuresSupported ? "Supported" : "Use a compatible copy")}
          </strong>
        </li>
        <li>
          {t("Trace size · Up to 128 nodes and 768 edges")} ·{" "}
          <strong>
            {t(r.traceSizeSupported ? "Within limit" : "Use a smaller graph")}
          </strong>
        </li>
        <li>
          {t(
            "Analytics · Up to 1,500 nodes and 30,000 edges, with a work limit of 4,000,000",
          )}{" "}
          ·{" "}
          <strong>
            {t(r.analyticsSupported ? "Within limit" : "Use a smaller graph")}
          </strong>
        </li>
      </ul>
      <p>
        {t("Analytics work equals nodes × (nodes + edges) · {work}", {
          work: r.analyticsWork,
        })}
      </p>
      {!!actions.length && (
        <ul>
          {actions.map((text) => (
            <li key={text}>{t(text)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function GraphReadiness({ graph }: { graph: Graph }) {
  const { t } = useMessages(readinessMessages);
  const [open, setOpen] = useState(false);
  return (
    <details
      className="graph-readiness"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("Graph readiness")}</summary>
      {open && <ReadinessBody graph={graph} />}
    </details>
  );
}

export function ActiveInput({
  graph,
  revision,
  filtered = false,
}: {
  graph: Graph;
  revision?: number;
  filtered?: boolean;
}) {
  const { t } = useMessages(readinessMessages);
  return (
    <span className="active-input">
      {t("Input")} · {graph.name} ·{" "}
      {revision
        ? t("Saved revision {revision}", { revision })
        : t("Unsaved draft")}{" "}
      · {t(filtered ? "Filtered selection" : "Full graph")} ·{" "}
      {graph.nodes.length} / {graph.edges.length} {t("nodes / edges")}
    </span>
  );
}
