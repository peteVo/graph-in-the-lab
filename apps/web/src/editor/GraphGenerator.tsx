import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import type {
  GraphInput,
  PreviewGeneratorData,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { previewGenerator } from "./api";
import type { Graph } from "./graph";

type Request = PreviewGeneratorData["body"];
type Family = Request["kind"];

type NumberField = {
  name: string;
  label: string;
  initial: number;
  min: number;
  max: number;
  step?: "any";
};

const n: NumberField = {
  name: "n",
  label: "Nodes",
  initial: 24,
  min: 0,
  max: 600,
};
const p: NumberField = {
  name: "p",
  label: "Edge probability",
  initial: 0.1,
  min: 0,
  max: 1,
  step: "any",
};
const seed: NumberField = {
  name: "seed",
  label: "Seed",
  initial: 42,
  min: 0,
  max: 4294967295,
};
const m: NumberField = {
  name: "m",
  label: "Edges",
  initial: 32,
  min: 0,
  max: 179700,
};

const families = {
  "erdos-renyi-probability": {
    title: "Erdős–Rényi G(n,p)",
    description:
      "Sample each possible edge independently. The final edge count varies by seed.",
    fields: [n, p, seed],
  },
  "erdos-renyi-edges": {
    title: "Erdős–Rényi G(n,m)",
    description:
      "Sample exactly m distinct edges uniformly from all possible pairs.",
    fields: [n, m, seed],
  },
  "barabasi-albert": {
    title: "Barabási–Albert",
    description:
      "Grow from a star. Each new node attaches preferentially to higher-degree nodes.",
    fields: [
      { ...n, min: 2 },
      { ...m, label: "Attachments per node", initial: 2, min: 1, max: 599 },
      seed,
    ],
  },
  "watts-strogatz": {
    title: "Watts–Strogatz",
    description:
      "Start from a ring and rewire edges. The neighborhood size must be even.",
    fields: [
      { ...n, min: 3 },
      { name: "k", label: "Ring neighbors", initial: 4, min: 2, max: 598 },
      { ...p, label: "Rewiring probability" },
      seed,
    ],
  },
  "stochastic-block": {
    title: "Stochastic block model",
    description:
      "Sample edge probabilities from a symmetric matrix. Each diagonal entry controls within-block edges.",
    fields: [seed],
  },
  grid: {
    title: "Rectangular grid",
    description:
      "Connect horizontal and vertical neighbors with open boundaries.",
    fields: [
      { name: "rows", label: "Rows", initial: 4, min: 1, max: 600 },
      { name: "columns", label: "Columns", initial: 6, min: 1, max: 600 },
    ],
  },
  tree: {
    title: "Balanced tree",
    description:
      "Give every non-leaf node the same number of children. Depth zero gives a single node.",
    fields: [
      {
        name: "branching",
        label: "Children per node",
        initial: 2,
        min: 1,
        max: 600,
      },
      { name: "depth", label: "Depth", initial: 3, min: 0, max: 599 },
    ],
  },
  complete: {
    title: "Complete graph",
    description: "Connect every distinct pair of nodes.",
    fields: [{ ...n, initial: 8 }],
  },
  custom: {
    title: "Custom graph",
    description:
      "Validate a graph document with your own nodes, edges and attributes.",
    fields: [],
  },
} satisfies Record<
  Family,
  { title: string; description: string; fields: NumberField[] }
>;

const customExample = JSON.stringify(
  {
    name: "Custom graph",
    nodes: [{ id: "a" }, { id: "b" }],
    edges: [{ id: "a-b", source: "a", target: "b" }],
  },
  null,
  2,
);

function readNumbers(text: string): number[] {
  const tokens = text.includes(",")
    ? text.trim().split(",")
    : text.trim().split(/\s+/);
  return tokens.map((token) => {
    if (!token.trim() || !Number.isFinite(Number(token))) {
      throw new Error("Use numbers separated by commas or spaces.");
    }
    return Number(token);
  });
}

function buildRequest(kind: Family, form: FormData): Request {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const number = (name: string) => Number(text(name));

  switch (kind) {
    case "erdos-renyi-probability":
      return { kind, n: number("n"), p: number("p"), seed: number("seed") };
    case "erdos-renyi-edges":
    case "barabasi-albert":
      return { kind, n: number("n"), m: number("m"), seed: number("seed") };
    case "watts-strogatz":
      return {
        kind,
        n: number("n"),
        k: number("k"),
        p: number("p"),
        seed: number("seed"),
      };
    case "stochastic-block":
      return {
        kind,
        sizes: readNumbers(text("sizes")),
        probabilities: text("probabilities").split(/\r?\n/).map(readNumbers),
        seed: number("seed"),
      };
    case "grid":
      return { kind, rows: number("rows"), columns: number("columns") };
    case "tree":
      return { kind, branching: number("branching"), depth: number("depth") };
    case "complete":
      return { kind, n: number("n") };
    case "custom":
      return { kind, graph: JSON.parse(text("graph")) as GraphInput };
  }
}

type Props = {
  preview: Graph | null;
  onPreview: (graph: Graph | null) => void;
  onUse: () => void;
  onClose: () => void;
};

function density(graph: Graph): number | null {
  const n = graph.nodes.length;
  if (
    n < 2 ||
    graph.settings.multigraph ||
    graph.edges.some(({ source, target }) => source === target)
  )
    return null;
  const possible = (n * (n - 1)) / (graph.settings.directed ? 1 : 2);
  return graph.edges.length / possible;
}

export default function GraphGenerator({
  preview,
  onPreview,
  onUse,
  onClose,
}: Props) {
  const { t, number } = useMessages(graphMessages);
  const [family, setFamily] = useState<Family>("erdos-renyi-probability");
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const config = families[family];
  const fraction = preview ? density(preview) : null;

  useEffect(() => () => request.current?.abort(), []);

  function invalidate() {
    request.current?.abort();
    setLoading(false);
    setIssue(null);
    if (preview) onPreview(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidate();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const model = buildRequest(family, new FormData(event.currentTarget));
      const graph = await previewGenerator(model, controller.signal);
      if (!controller.signal.aborted) onPreview(graph);
    } catch (error) {
      if (!controller.signal.aborted) {
        setIssue(
          error instanceof Error
            ? error.message
            : "The generator request failed.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <section
      className="generator-panel"
      id="generator-panel"
      aria-labelledby="generator-title"
    >
      <div className="generator-header">
        <h3 id="generator-title">{t("Network generator")}</h3>
        <button type="button" onClick={onClose}>
          {t("Close generator")}
        </button>
      </div>
      <form
        className="generator-form"
        onChange={invalidate}
        onSubmit={(event) => void submit(event)}
      >
        <label className="edit-field">
          <span>{t("Graph family")}</span>
          <select
            value={family}
            onChange={(event) => setFamily(event.currentTarget.value as Family)}
          >
            {Object.entries(families).map(([id, entry]) => (
              <option value={id} key={id}>
                {t(entry.title)}
              </option>
            ))}
          </select>
        </label>
        <p className="generator-description">{t(config.description)}</p>
        <div className="generator-parameters" key={family}>
          {config.fields.map((field) => (
            <label className="edit-field" key={field.name}>
              <span>{t(field.label)}</span>
              <input
                type="number"
                required
                name={field.name}
                defaultValue={field.initial}
                min={field.min}
                max={field.max}
                step={"step" in field ? field.step : 1}
              />
            </label>
          ))}
          {family === "stochastic-block" && (
            <>
              <label className="edit-field">
                <span>{t("Block sizes")}</span>
                <input
                  name="sizes"
                  defaultValue="8, 8, 8"
                  aria-describedby="block-sizes-help"
                  required
                />
                <small id="block-sizes-help">
                  {t("Separate sizes with commas.")}
                </small>
              </label>
              <label className="edit-field generator-wide">
                <span>{t("Probability matrix")}</span>
                <textarea
                  name="probabilities"
                  rows={3}
                  defaultValue={
                    "0.5, 0.05, 0.05\n0.05, 0.5, 0.05\n0.05, 0.05, 0.5"
                  }
                  aria-describedby="block-matrix-help"
                  required
                />
                <small id="block-matrix-help">
                  {t("Enter one comma-separated row per block.")}
                </small>
              </label>
            </>
          )}
          {family === "custom" && (
            <label className="edit-field generator-wide">
              <span>{t("Graph JSON")}</span>
              <textarea
                name="graph"
                rows={8}
                defaultValue={customExample}
                required
                spellCheck={false}
              />
            </label>
          )}
        </div>
        {issue && (
          <p className="graph-issue generator-error" role="alert">
            {t(issue)}
          </p>
        )}
        <div className="button-pair">
          <button
            type="submit"
            className={preview ? undefined : "primary"}
            disabled={loading}
          >
            {t(loading ? "Generating…" : "Preview graph")}
          </button>
          {preview && (
            <button type="button" className="primary" onClick={onUse}>
              {t("Use this graph")}
            </button>
          )}
          {fraction !== null && (
            <output className="preview-density">
              {t("Density {density}%", { density: number(fraction * 100, 1) })}
            </output>
          )}
        </div>
      </form>
    </section>
  );
}
