import type { ProjectionLog, SourceLink } from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import { download } from "./api";

function edgeText(edge: SourceLink, directed: boolean) {
  return (
    edge.id +
    " (" +
    edge.source +
    (directed ? " → " : " – ") +
    edge.target +
    (edge.weight === null ? "" : " · " + edge.weight) +
    ")"
  );
}
export default function ProjectionDetails({ log }: { log: ProjectionLog }) {
  const { t } = useMessages(graphMessages);
  const loops = log.removed_loops;
  if (!loops.length && !log.merged.length) return null;
  return (
    <details className="run-details projection-log">
      <summary>{t("Inspect graph transformations")}</summary>
      <p>
        {t(
          log.rule === "strength"
            ? "Strengths are summed."
            : log.rule === "distance"
              ? "The shortest parallel distance is used."
              : "Each distinct link counts once. Weights are ignored.",
        )}{" "}
        {t(
          log.directed
            ? "Direction is preserved."
            : "Endpoint order is ignored.",
        )}
      </p>
      <p>
        {t(
          "Preview of the first 20 changes. Download the complete list for every input weight.",
        )}
      </p>
      <ul>
        {loops.slice(0, 20).map((edge) => (
          <li key={edge.id}>
            {t("Removed loop")} · {edgeText(edge, log.input_directed)}
          </li>
        ))}
        {log.merged.slice(0, Math.max(0, 20 - loops.length)).map((group) => (
          <li key={group.inputs[0].id}>
            {group.inputs
              .slice(0, 10)
              .map((edge) => edgeText(edge, log.input_directed))
              .join(", ")}
            {group.inputs.length > 10 ? " …" : ""} ⇒ {group.effective_weight}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() =>
          download(
            "projection.json",
            "application/json",
            JSON.stringify(log, null, 2),
          )
        }
      >
        {t("Download projection log")}
      </button>
    </details>
  );
}
