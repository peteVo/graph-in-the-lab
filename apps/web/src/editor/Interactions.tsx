import { useEffect, useRef, useState } from "react";
import type { InteractionAnalysis } from "@graph-in-the-lab/contracts";
import { analyzeInteractions, download } from "./api";
import type { Graph } from "./graph";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

function exportMembership(result: InteractionAnalysis) {
  const rows = ["record_id,community,neighbors,hops,seed,resolution"];
  for (const member of result.members) {
    rows.push(
      [
        member.id,
        member.community,
        member.neighbors,
        member.distance,
        result.seed,
        result.resolution,
      ].join(","),
    );
  }
  download("membership.csv", "text/csv", rows.join("\r\n") + "\r\n");
}

function Results({
  result,
  onUse,
}: {
  result: InteractionAnalysis;
  onUse: () => void;
}) {
  const { t, number } = useMessages(scienceMessages);
  const nodes = new Map(result.graph.nodes.map((node) => [node.id, node]));
  const { members, partition, enrichment } = result;
  return (
    <>
      <p role="status">
        {number(members.length)} {t("records")} ·{" "}
        {number(result.graph.edges.length)} {t("observations")} ·{" "}
        {number(partition.groups.length)} {t("communities")}
      </p>
      {result.excluded_nonphysical > 0 && (
        <p>
          {t("Excluded {count} observations without physical evidence.", {
            count: number(result.excluded_nonphysical),
          })}
        </p>
      )}
      <div className="button-pair">
        <button type="button" onClick={onUse}>
          {t("Use filtered graph")}
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              "interactions.json",
              "application/json",
              JSON.stringify(result.graph, null, 2),
            )
          }
        >
          {t("Graph JSON")}
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              "analysis.json",
              "application/json",
              JSON.stringify(result, null, 2),
            )
          }
        >
          {t("Analysis JSON")}
        </button>
        <button type="button" onClick={() => exportMembership(result)}>
          {t("Membership CSV")}
        </button>
      </div>
      <p>
        {t(
          "Hubs rank by distinct neighbors in this view. Loops and repeated observations do not increase that count. Louvain groups are structural hypotheses (seed {seed}, resolution {resolution}).",
          { seed: result.seed, resolution: number(result.resolution) },
        )}
      </p>
      <div className="structure-scroll">
        <table aria-label={t("Hub ranking")}>
          <thead>
            <tr>
              <th>{t("Record")}</th>
              <th>ID</th>
              <th>{t("Neighbors")}</th>
              {result.filters.focus && <th>{t("Hops")}</th>}
              <th>{t("Group")}</th>
              <th>{t("Annotation")}</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const node = nodes.get(member.id)!;
              return (
                <tr key={member.id}>
                  <th scope="row">{node.label ?? node.id}</th>
                  <td>{node.id}</td>
                  <td>{member.neighbors}</td>
                  {result.filters.focus && <td>{member.distance}</td>}
                  <td>{member.community}</td>
                  <td>{node.attributes.annotation ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {enrichment.length ? (
        <details className="run-details">
          <summary>{t("Teaching example of enrichment")}</summary>
          <p>
            {t(
              "North and South are fictional labels. Each covers four of the original eight records. One-sided hypergeometric tails use that fixed background. Bonferroni adjusts for all {count} comparisons in this view. The exercise cannot establish biological function.",
              { count: enrichment.length },
            )}
          </p>
          <div className="structure-scroll">
            <table aria-label={t("Category enrichment")}>
              <thead>
                <tr>
                  <th>{t("Group")}</th>
                  <th>{t("Category")}</th>
                  <th>{t("Overlap")}</th>
                  <th>{t("Raw p")}</th>
                  <th>{t("Adjusted p")}</th>
                </tr>
              </thead>
              <tbody>
                {enrichment.map((test) => (
                  <tr key={test.community + test.category}>
                    <th scope="row">{test.community}</th>
                    <td>{test.category}</td>
                    <td>
                      {test.overlap} / {test.size}
                    </td>
                    <td>{number(test.p, 4, "significant")}</td>
                    <td>{number(test.adjusted_p, 4, "significant")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : (
        <p>
          {t(
            "Enrichment unavailable. This input lacks a verified annotation background.",
          )}
        </p>
      )}
    </>
  );
}

export default function Interactions({
  graph,
  onPreview,
  onUse,
  onBack,
}: {
  graph: Graph;
  onPreview: (graph: Graph, groups?: string[][]) => void;
  onUse: () => void;
  onBack: () => void;
}) {
  const { t, number } = useMessages(scienceMessages);
  const [search, setSearch] = useState("");
  const [focus, setFocus] = useState("");
  const [result, setResult] = useState<InteractionAnalysis | null>(null);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    return () => request.current?.abort();
  }, []);
  const string = graph.attributes.source === "string";
  const evidence = new Set<string>();
  for (const { attributes } of graph.edges) {
    if (!string && attributes.interaction_type !== "physical") continue;
    if (typeof attributes.evidence !== "string") continue;
    for (const channel of string
      ? attributes.evidence.split(", ")
      : [attributes.evidence])
      evidence.add(channel);
  }
  const matches = graph.nodes.filter((node) =>
    [node.label, node.id, node.attributes.annotation].some(
      (value) =>
        typeof value === "string" &&
        value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  function clear() {
    request.current?.abort();
    setIssue("");
    setPending(false);
    if (result) {
      setResult(null);
      onPreview(graph);
    }
  }
  async function run(fields: FormData) {
    clear();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const report = await analyzeInteractions(
        {
          graph,
          filters: {
            focus: focus || null,
            hops: Number(fields.get("hops") ?? 1),
            evidence: String(fields.get("evidence") || "") || null,
            minimum: Number(fields.get("minimum") ?? 0),
          },
        },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setResult(report);
        onPreview(report.graph, report.partition.groups);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error
            ? error.message
            : t("Could not analyze the records."),
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <section aria-label={t("Interaction analysis")}>
      <div className="project-header">
        <h4 ref={heading} tabIndex={-1}>
          {t(string ? "STRING associations" : "BioGRID physical observations")}{" "}
          · {graph.attributes.synthetic && t("Example context · ")}
          {graph.attributes.organism} ({graph.attributes.taxon})
        </h4>
        <button type="button" onClick={onBack}>
          {t("Back to sources")}
        </button>
      </div>
      <p>
        {graph.attributes.synthetic
          ? t("Fictional records")
          : graph.attributes.attribution}{" "}
        · {graph.attributes.source_version} · {number(graph.nodes.length)}{" "}
        {t("records")} · {number(graph.edges.length)} {t("observations")}
      </p>
      <p className="analytics-notice">
        {string
          ? t(
              "Combined confidence applies to the whole association. It does not establish direct binding.",
            )
          : t(
              "Only physical observations are included. Gene records can represent multiple products.",
            )}{" "}
        {t("Associations do not establish causation or clinical relevance.")}
      </p>
      <form
        onChange={clear}
        onSubmit={(event) => {
          event.preventDefault();
          void run(new FormData(event.currentTarget));
        }}
      >
        <div className="analytics-controls">
          {string && (
            <label className="edit-field">
              {t("Minimum confidence")}
              <input
                name="minimum"
                type="number"
                defaultValue="0"
                min={0}
                max={1}
                step="any"
                required
              />
            </label>
          )}
          <label className="edit-field">
            {t("Evidence")}
            <select name="evidence">
              <option value="">{t("All evidence")}</option>
              {[...evidence].sort().map((channel) => (
                <option key={channel}>{channel}</option>
              ))}
            </select>
          </label>
          <label className="edit-field">
            {t("Find a record")}
            <input
              type="search"
              value={search}
              placeholder={t("Label, ID or annotation")}
              onChange={(event) => {
                setSearch(event.target.value);
                setFocus("");
              }}
            />
          </label>
          <label className="edit-field">
            {t("Neighborhood center")}
            <select
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
            >
              <option value="">{t("Whole graph")}</option>
              {matches.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.label ?? node.id} · {node.id}
                </option>
              ))}
            </select>
          </label>
          {focus && (
            <label className="edit-field">
              {t("Radius")}
              <select name="hops">
                <option value="1">{t("1 hop")}</option>
                <option value="2">{t("2 hops")}</option>
              </select>
            </label>
          )}
          <button
            type="submit"
            className="primary"
            disabled={pending || (!!search.trim() && !focus)}
          >
            {pending ? t("Analyzing…") : t("Analyze interactions")}
          </button>
        </div>
        {search.trim() && !focus && (
          <p role="status">
            {matches.length
              ? t(
                  "Choose a matching record as the neighborhood center, or clear the search.",
                )
              : t("No matching records. Try another label or ID.")}
          </p>
        )}
      </form>
      {issue && (
        <p role="alert" className="graph-issue">
          {issue}
        </p>
      )}
      {result && <Results result={result} onUse={onUse} />}
    </section>
  );
}
