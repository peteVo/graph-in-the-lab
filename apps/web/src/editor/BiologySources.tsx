import type { BiologyPreview, BiologyQuery } from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { previewBiology } from "./api";
import Interactions from "./Interactions";
import type { Graph } from "./graph";

const providers = {
  string: {
    title: "STRING",
    input: "Protein names or IDs",
    example: "HBA1, HBB",
    note: "Functional associations with evidence channels and combined confidence.",
    terms: "CC BY 4.0",
  },
  biogrid: {
    title: "BioGRID",
    input: "Official gene symbols",
    example: "HBA1",
    note: "Experimental observations with separate evidence and publication records. Live access needs a key in the API environment.",
    terms: "MIT",
  },
  uniprot: {
    title: "UniProtKB",
    input: "Primary accessions",
    example: "P69905",
    note: "Protein annotations without sequences or inferred links.",
    terms: "CC BY 4.0",
  },
  reactome: {
    title: "Reactome",
    input: "Pathway ID",
    example: "R-HSA-109582",
    note: "Directed links from a parent pathway to the events it contains.",
    terms: "CC0",
  },
};

function Provenance({ result }: { result: BiologyPreview }) {
  const { graph, live, cached, mapping } = result;
  const info = graph.attributes;
  return (
    <>
      <p role="status">
        {live
          ? cached
            ? "Cached result"
            : "Public records"
          : "Offline example"}{" "}
        · {graph.nodes.length} nodes · {graph.edges.length} edges ·{" "}
        {info.organism} ({result.taxon})
      </p>
      {result.warnings.map((w) => (
        <p key={w} className="analytics-notice">
          {w}
        </p>
      ))}
      <p>{info.interpretation} Associations do not establish causation.</p>
      <details className="run-details">
        <summary>Source and identifier mapping</summary>
        <p>
          {info.attribution} · {info.source_version} · {info.license}
        </p>
        {live && (
          <p>
            <a href={String(info.source_url)} target="_blank" rel="noreferrer">
              Source
            </a>{" "}
            ·{" "}
            <a href={String(info.license_url)} target="_blank" rel="noreferrer">
              License terms
            </a>
          </p>
        )}
        <p>
          {info.retrieved_at} · SHA-256 {info.source_digest}
        </p>
        <div className="structure-scroll">
          <table aria-label="Identifier mapping">
            <thead>
              <tr>
                <th>Input</th>
                <th>Record ID</th>
                <th>Label</th>
              </tr>
            </thead>
            <tbody>
              {mapping.map((item, i) => (
                <tr key={i}>
                  <th scope="row">{item.query}</th>
                  <td>{item.identifier}</td>
                  <td>{item.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {graph.edges.length > 0 && (
        <details className="run-details">
          <summary>Evidence and confidence</summary>
          <div className="structure-scroll">
            <table aria-label="Evidence records">
              <thead>
                <tr>
                  <th>From</th>
                  <th>To</th>
                  <th>Evidence</th>
                  <th>Confidence</th>
                  <th>Publication</th>
                </tr>
              </thead>
              <tbody>
                {graph.edges.map((edge) => (
                  <tr key={edge.id}>
                    <td>{edge.source}</td>
                    <td>{edge.target}</td>
                    <td>
                      {edge.attributes.interaction_type &&
                        `${edge.attributes.interaction_type} · `}
                      {edge.attributes.evidence}
                    </td>
                    <td>{edge.attributes.confidence ?? "Unscored"}</td>
                    <td>{edge.attributes.publication ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}

export default function BiologySources({
  graph,
  onPreview,
  onUse,
  onClose,
}: {
  graph: Graph;
  onPreview: (graph: Graph | null, groups?: string[][]) => void;
  onUse: () => void;
  onClose: () => void;
}) {
  const exploreButton = useRef<HTMLButtonElement>(null);
  const [exploring, setExploring] = useState(false);
  const [source, setSource] = useState<BiologyQuery["source"]>("string");
  const [taxon, setTaxon] = useState<BiologyQuery["taxon"]>("9606");
  const [live, setLive] = useState(false);
  const [result, setResult] = useState<BiologyPreview | null>(null);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const provider = providers[source];
  useEffect(() => () => request.current?.abort(), []);
  function clear() {
    request.current?.abort();
    setPending(false);
    setIssue("");
    setResult(null);
    onPreview(null);
  }
  async function load(fields: FormData) {
    clear();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    const identifiers = live
      ? String(fields.get("ids"))
          .split(/[,\s]+/)
          .filter(Boolean)
      : [];
    try {
      const response = await previewBiology(
        { source, taxon, identifiers, live },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setResult(response);
        onPreview(response.graph);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error ? error.message : "Could not load records.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  const input = result?.graph ?? graph;
  const eligible =
    input.attributes.source === "string" ||
    input.attributes.source === "biogrid";
  return (
    <section
      id="biology-sources"
      className="generator-panel biology-sources"
      aria-labelledby="biology-title"
    >
      <header className="project-header">
        <h3 id="biology-title">Biology sources</h3>
        <button type="button" onClick={onClose}>
          Close biology
        </button>
      </header>
      {exploring && (
        <Interactions
          graph={input}
          onPreview={onPreview}
          onUse={onUse}
          onBack={() => {
            setExploring(false);
            requestAnimationFrame(() => exploreButton.current?.focus());
            onPreview(result?.graph ?? null);
          }}
        />
      )}
      <div hidden={exploring}>
        {eligible && !result && (
          <div className="button-pair">
            <button
              type="button"
              disabled={pending}
              ref={exploreButton}
              onClick={() => setExploring(true)}
            >
              Explore current graph
            </button>
            <span>{graph.name}</span>
          </div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void load(new FormData(event.currentTarget));
          }}
          onChange={clear}
        >
          <div className="analytics-controls">
            <label className="edit-field">
              Database
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as BiologyQuery["source"]);
                  setLive(false);
                }}
              >
                {Object.entries(providers).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="edit-field">
              Organism
              <select
                value={taxon}
                onChange={(e) =>
                  setTaxon(e.target.value === "9606" ? "9606" : "10090")
                }
              >
                <option value="9606">Human · 9606</option>
                <option value="10090">Mouse · 10090</option>
              </select>
            </label>
            <label className="start-paused">
              <input
                type="checkbox"
                checked={live}
                onChange={(e) => setLive(e.target.checked)}
              />
              Use live source
            </label>
          </div>
          <p>{provider.note}</p>
          {live ? (
            <>
              <p className="analytics-notice">
                Only public identifiers and the organism selection go to{" "}
                {provider.title} ({provider.terms}). Results are cached for 15
                minutes. Keep private data out of this field.
              </p>
              <label key={source + taxon} className="edit-field">
                {provider.input}
                <input
                  required
                  name="ids"
                  maxLength={492}
                  autoComplete="off"
                  placeholder={
                    taxon === "9606"
                      ? provider.example
                      : source === "reactome"
                        ? "R-MMU-…"
                        : "Comma-separated identifiers"
                  }
                />
              </label>
            </>
          ) : (
            <p className="inspector-hint">
              The offline example uses fictional records. It makes no external
              requests.
            </p>
          )}
          <div className="button-pair">
            <button className="primary" type="submit" disabled={pending}>
              {pending
                ? "Loading…"
                : live
                  ? `Query ${provider.title}`
                  : "Preview example"}
            </button>
            {pending && (
              <button type="button" onClick={clear}>
                Cancel preview
              </button>
            )}
            {result && eligible && (
              <button
                type="button"
                ref={exploreButton}
                onClick={() => setExploring(true)}
              >
                Explore interactions
              </button>
            )}
            {result && (
              <button type="button" onClick={onUse}>
                Use this graph
              </button>
            )}
          </div>
        </form>
        {issue && (
          <p className="graph-issue" role="alert">
            {issue}
          </p>
        )}
        {result && <Provenance result={result} />}
      </div>
    </section>
  );
}
