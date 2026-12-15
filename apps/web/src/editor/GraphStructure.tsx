import type {
  CommunityPartition,
  StructureAnalysis,
  StructureRequest,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import {
  computeGraphStructure,
  download,
  getStructureCapabilities,
} from "./api";
import type { Graph } from "./graph";

const names = {
  louvain: "Louvain",
  label_propagation: "Label propagation",
  leiden: "Leiden",
};
const number = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 5,
});
const integer = new Intl.NumberFormat();

function saveMembership(
  result: StructureAnalysis,
  partition: CommunityPartition,
) {
  const rows = ["node_id,method,community,seed,resolution,weight_mode"];
  for (const [index, group] of partition.groups.entries()) {
    for (const id of group) {
      rows.push(
        [
          id,
          partition.method,
          index + 1,
          result.seed,
          result.resolution,
          result.weights,
        ].join(","),
      );
    }
  }
  download("community-membership.csv", "text/csv", `${rows.join("\r\n")}\r\n`);
}

function StructureDetails({ result }: { result: StructureAnalysis }) {
  const articulation = result.nodes.filter(
    ({ articulation }) => articulation,
  ).length;
  return (
    <>
      <p>
        {number.format(result.nodes.length)} nodes ·{" "}
        {number.format(result.projected_edges)} projected links ·{" "}
        {result.bipartite ? "Bipartite" : "Has an odd cycle"}
      </p>
      {(result.input_edges !== result.projected_edges ||
        result.directed_motifs) && (
        <p className="analytics-notice">
          The simple undirected projection uses {result.projected_edges} of{" "}
          {result.input_edges} links after merging parallel links and removing
          loops.
          {result.directed_motifs && " Triads preserve direction."}
        </p>
      )}
      <details className="structure-section">
        <summary>
          Node structure and bridges · {articulation}{" "}
          {articulation === 1 ? "articulation point" : "articulation points"} ·{" "}
          {result.bridges.length}{" "}
          {result.bridges.length === 1 ? "bridge" : "bridges"}
        </summary>
        <div
          className="structure-scroll"
          tabIndex={0}
          role="region"
          aria-label="Scrollable node structure"
        >
          <table aria-label="Node structure">
            <thead>
              <tr>
                <th>Node</th>
                <th>Core</th>
                <th>Articulation</th>
                {result.bipartite && <th>Bipartite set</th>}
              </tr>
            </thead>
            <tbody>
              {result.nodes.map((node) => (
                <tr key={node.id}>
                  <th scope="row">{node.label ?? node.id}</th>
                  <td>{node.core}</td>
                  <td>{node.articulation ? "Yes" : "No"}</td>
                  {result.bipartite && (
                    <td>{node.bipartite_side === 0 ? "A" : "B"}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result.bridges.length > 0 && (
          <div
            className="structure-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable projection bridges"
          >
            <table aria-label="Projected bridges">
              <thead>
                <tr>
                  <th>Node pair</th>
                  <th>Original edge IDs</th>
                </tr>
              </thead>
              <tbody>
                {result.bridges.map((bridge) => (
                  <tr key={bridge.edges[0]}>
                    <th scope="row">
                      {bridge.source} ↔ {bridge.target}
                    </th>
                    <td>{bridge.edges.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
      <details className="structure-section">
        <summary>
          {result.directed_motifs
            ? "Directed triad census"
            : "Three-node motifs"}
        </summary>
        <table aria-label="Motif counts">
          <thead>
            <tr>
              <th>Class</th>
              <th>Count</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(result.motifs).map(([name, count]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{integer.format(count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export default function GraphStructure({
  graph,
  visible,
  onGroups,
  onClose,
}: {
  graph: Graph;
  visible: Graph;
  onGroups: (groups: string[][] | null) => void;
  onClose: () => void;
}) {
  const [scope, setScope] = useState("full");
  const [seed, setSeed] = useState("1");
  const [resolution, setResolution] = useState("1");
  const [useStrength, setUseStrength] = useState(false);
  const [canUseLeiden, setCanUseLeiden] = useState<boolean | null>(null);
  const [includeLeiden, setIncludeLeiden] = useState(false);
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [run, setRun] = useState<{ graph: Graph; data: StructureAnalysis }>();
  const [method, setMethod] = useState<CommunityPartition["method"]>("louvain");
  const [color, setColor] = useState(true);
  const request = useRef<AbortController>(null);
  const input = scope === "visible" ? visible : graph;
  const weights: StructureRequest["weights"] =
    useStrength && input.settings.weighted ? "strength" : "topology";
  const result = run?.data;
  const partition =
    result?.partitions.find((entry) => entry.method === method) ??
    result?.partitions[0];
  const stale =
    run &&
    (run.graph !== input ||
      result?.seed !== Number(seed) ||
      result?.resolution !== Number(resolution) ||
      result?.weights !== weights ||
      Boolean(result?.leiden_version) !== includeLeiden);
  const groups = color && !stale ? (partition?.groups ?? null) : null;

  useEffect(() => {
    const controller = new AbortController();
    void getStructureCapabilities(controller.signal)
      .then(({ leiden }) => setCanUseLeiden(leiden))
      .catch(() => {
        if (!controller.signal.aborted) setCanUseLeiden(false);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    onGroups(groups);
  }, [groups, onGroups]);
  useEffect(
    () => () => {
      request.current?.abort();
      onGroups(null);
    },
    [onGroups],
  );

  async function analyze() {
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setIssue(null);
    try {
      const data = await computeGraphStructure(
        {
          graph: input,
          weights,
          seed: Number(seed),
          resolution: Number(resolution),
          leiden: includeLeiden,
        },
        AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
      );
      setRun({ graph: input, data });
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error
            ? error.message
            : "Could not analyze graph structure.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section
      className="structure-panel"
      id="graph-structure"
      aria-labelledby="graph-structure-title"
    >
      <header className="project-header">
        <h3 id="graph-structure-title">Communities and structure</h3>
        <button type="button" onClick={onClose}>
          Close structure
        </button>
      </header>
      <form
        className="analytics-controls"
        onSubmit={(event) => {
          event.preventDefault();
          void analyze();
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
          <span>Seed</span>
          <input
            type="number"
            required
            min={0}
            max={2147483647}
            step={1}
            value={seed}
            disabled={pending}
            onChange={(event) => setSeed(event.currentTarget.value)}
          />
        </label>
        <label className="edit-field">
          <span>Resolution</span>
          <input
            type="number"
            required
            min={0.01}
            max={10}
            step="any"
            value={resolution}
            disabled={pending}
            onChange={(event) => setResolution(event.currentTarget.value)}
          />
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            checked={weights === "strength"}
            disabled={pending || !input.settings.weighted}
            onChange={(event) => setUseStrength(event.currentTarget.checked)}
          />
          Use weights as strengths
        </label>
        {canUseLeiden && (
          <label className="check-field">
            <input
              type="checkbox"
              checked={includeLeiden}
              disabled={pending}
              onChange={(event) =>
                setIncludeLeiden(event.currentTarget.checked)
              }
            />
            Include Leiden
          </label>
        )}
        <button className="primary" type="submit" disabled={pending}>
          {pending ? "Analyzing…" : "Analyze structure"}
        </button>
      </form>
      {issue && (
        <p className="graph-issue" role="alert">
          {issue}
        </p>
      )}
      {stale && (
        <p className="analytics-notice" aria-live="polite">
          Run the analysis again to update these results.
        </p>
      )}
      {result && partition && (
        <>
          <div className="structure-overview">
            <table aria-label="Community methods">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Groups</th>
                  <th>Modularity</th>
                </tr>
              </thead>
              <tbody>
                {result.partitions.map((entry) => (
                  <tr key={entry.method}>
                    <th scope="row">{names[entry.method]}</th>
                    <td>{entry.groups.length}</td>
                    <td>
                      {entry.modularity === null
                        ? "Unavailable"
                        : number.format(entry.modularity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table aria-label="Partition agreement">
              <thead>
                <tr>
                  <th>Comparison</th>
                  <th>Adjusted Rand</th>
                  <th>Normalized mutual information</th>
                </tr>
              </thead>
              <tbody>
                {result.comparisons.map((pair) => (
                  <tr key={`${pair.first}-${pair.second}`}>
                    <th scope="row">
                      {names[pair.first]} / {names[pair.second]}
                    </th>
                    <td>{number.format(pair.adjusted_rand)}</td>
                    <td>{number.format(pair.normalized_mutual_information)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="analytics-controls">
            <label className="edit-field">
              <span>Community assignment</span>
              <select
                value={partition.method}
                onChange={(event) =>
                  setMethod(
                    event.currentTarget.value as CommunityPartition["method"],
                  )
                }
              >
                {result.partitions.map((entry) => (
                  <option key={entry.method} value={entry.method}>
                    {names[entry.method]}
                  </option>
                ))}
              </select>
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={color}
                disabled={Boolean(stale)}
                onChange={(event) => setColor(event.currentTarget.checked)}
              />
              Color by community
            </label>
            <button
              type="button"
              onClick={() => saveMembership(result, partition)}
            >
              Download membership CSV
            </button>
          </div>
          <StructureDetails result={result} />
        </>
      )}
    </section>
  );
}
