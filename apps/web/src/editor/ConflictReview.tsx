import type { GraphRevision } from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
import type { Graph } from "./graph";
import { RevisionComparison } from "./RevisionHistory";

export default function ConflictReview({
  latest,
  draft,
  base,
  disabled,
  keepBoth,
  open,
}: {
  latest: GraphRevision;
  draft: Graph;
  base: number;
  disabled: boolean;
  keepBoth: () => void;
  open: () => void;
}) {
  const { t } = useMessages(shellMessages);
  return (
    <section className="project-panel" aria-labelledby="conflict-title">
      <h3 id="conflict-title">{t("A newer revision exists")}</h3>
      <div className="project-columns">
        {[latest.graph, draft].map((graph, index) => (
          <div key={index}>
            <strong>
              {index === 0
                ? t("Saved revision {n}", { n: latest.revision })
                : t("Your draft from revision {n}", { n: base })}
            </strong>
            <p>
              {graph.name} · {graph.nodes.length}{" "}
              {t(graph.nodes.length === 1 ? "node" : "nodes")} ·{" "}
              {graph.edges.length}{" "}
              {t(graph.edges.length === 1 ? "edge" : "edges")}
            </p>
          </div>
        ))}
      </div>
      <div className="project-actions">
        <button
          className="primary"
          type="button"
          disabled={disabled}
          onClick={keepBoth}
        >
          {t("Keep both as separate projects")}
        </button>
        <button type="button" disabled={disabled} onClick={open}>
          {t("Open latest revision")}
        </button>
      </div>
      <details className="run-details">
        <summary>{t("Compare saved revision to draft")}</summary>
        <RevisionComparison before={latest.graph} after={draft} />
      </details>
    </section>
  );
}
