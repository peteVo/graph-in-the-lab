import { useMemo, useState } from "react";
import type { FailureSnapshotOutput } from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import type { Graph } from "./graph";
import { linkChallenge, type LinkChoice } from "./linkChallenge";
import { createScenarioGraph } from "./revisionDiff";
import { challengeMessages } from "./challengeMessages";

export function LinkChallenge({
  entry,
  onBranch,
}: {
  entry: FailureSnapshotOutput;
  onBranch?: (graph: Graph) => void;
}) {
  const { t, number } = useMessages(challengeMessages);
  const design = useMemo(() => linkChallenge(entry), [entry]);
  const [picked, setPicked] = useState("");
  const [prediction, setPrediction] = useState("");
  const [show, setShow] = useState(false);
  const [explanation, setExplanation] = useState("");
  const { graph, report } = entry;
  if (report.target !== "edge") return null;
  if (!design || !design.candidates.length)
    return (
      <p className="inspector-hint">
        {t(
          design
            ? "Every pair is already connected by an edge."
            : "Try the one-link challenge with a connected graph of 3 to 20 nodes.",
        )}
      </p>
    );
  const labels = new Map(
    graph.nodes.map((n) => [
      n.id,
      n.label && n.label !== n.id ? n.label + " (" + n.id + ")" : n.id,
    ]),
  );
  function name(c: LinkChoice) {
    return labels.get(c.source) + " – " + labels.get(c.target);
  }
  const choices = design.candidates
    .map((c, index) => ({ c, index }))
    .sort((a, b) => {
      const x = a.c,
        y = b.c;
      return x.source === y.source
        ? x.target < y.target
          ? -1
          : 1
        : x.source < y.source
          ? -1
          : 1;
    });
  const choice = picked ? design.candidates[Number(picked)] : undefined;
  const best = design.candidates[0];
  const heuristic = design.candidates.find((c) => c.heuristic)!;
  function branch() {
    if (!choice) return null;
    const rationale = [
      choice.source + " – " + choice.target,
      t("Bridges before {before} · Predicted {prediction} · After {after}", {
        before: report.splits,
        prediction: Number(prediction),
        after: choice.bridges,
      }),
      explanation.trim(),
    ].join("\n");
    const result = createScenarioGraph(
      graph,
      Array.from(t("One extra link") + " · " + graph.name)
        .slice(0, 120)
        .join(""),
      rationale,
      report.graph_id,
      report.revision,
    );
    if (!result) return null;
    let id = "repair";
    for (let i = 2; graph.edges.some((e) => e.id === id); i++)
      id = "repair-" + i;
    return {
      ...result,
      edges: [
        ...graph.edges,
        {
          id,
          source: choice.source,
          target: choice.target,
          weight: null,
          attributes: {},
        },
      ],
    };
  }
  const draft = show && onBranch ? branch() : null;
  return (
    <details className="run-details link-challenge">
      <summary>{t("One-link challenge")}</summary>
      <p>
        {t(
          "You can add one edge. Which choice leaves the fewest bridges? A bridge is an edge whose removal splits a component.",
        )}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setShow(true);
        }}
      >
        <label className="edit-field">
          {t("New connection")}
          <select
            required
            value={picked}
            onChange={(event) => {
              setPicked(event.currentTarget.value);
              setShow(false);
              setExplanation("");
            }}
          >
            <option value="">{t("Choose two nodes")}</option>
            {choices.map(({ c, index }) => (
              <option key={index} value={index}>
                {name(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="edit-field">
          {t("Predict how many bridges will remain")}
          <input
            type="number"
            min={0}
            max={report.splits}
            required
            value={prediction}
            onChange={(event) => {
              setPrediction(event.currentTarget.value);
              setShow(false);
            }}
          />
        </label>
        <button type="submit">{t("Check prediction")}</button>
      </form>
      {show && choice && (
        <>
          <p role="status">
            {t(
              "Bridges before {before} · Predicted {prediction} · After {after}",
              { before: report.splits, prediction, after: choice.bridges },
            )}
          </p>
          <p>
            {t(
              "Each option costs one link. Rank by remaining bridges, then by the mean number of disconnected pairs after a uniformly chosen edge fails. IDs break ties.",
            )}
          </p>
          <p>
            {t("Mean lost pairs · Before {before} · After {after}", {
              before: number(design.baselineLoss, 3),
              after: number(choice.expectedLoss, 3),
            })}
          </p>
          <p>
            {t(
              "Best by enumeration · {best}. Farthest pair by hop count · {heuristic}.",
              { best: name(best), heuristic: name(heuristic) },
            )}
          </p>
          <div
            className="structure-scroll experiment-table"
            tabIndex={0}
            role="region"
            aria-label={t("All possible links")}
          >
            <table aria-label={t("All possible links")}>
              <thead>
                <tr>
                  <th>{t("New connection")}</th>
                  <th>{t("Bridges")}</th>
                  <th>{t("Mean lost pairs")}</th>
                  <th>{t("Original hops")}</th>
                </tr>
              </thead>
              <tbody>
                {design.candidates.map((c, index) => (
                  <tr key={index} data-selected={c === choice}>
                    <th scope="row">
                      {name(c)}
                      {c === choice && <small>{t("Your choice")}</small>}
                    </th>
                    <td>{c.bridges}</td>
                    <td>{number(c.expectedLoss, 3)}</td>
                    <td>{c.distance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {t(
              "A new link protects the bridges on its path. Two simultaneous failures or a lost node can still break the network.",
            )}
          </p>
          <label className="edit-field">
            {t("What risk remains, and why?")}
            <textarea
              maxLength={1500}
              value={explanation}
              onChange={(event) => setExplanation(event.currentTarget.value)}
            />
          </label>
          {onBranch &&
            (draft ? (
              <>
                <p>
                  {t(
                    "Opening the draft leaves this comparison. The prediction and explanation go into the new graph’s attributes. Save the draft to keep it.",
                  )}
                </p>
                <button
                  type="button"
                  disabled={!explanation.trim()}
                  onClick={() => onBranch(draft)}
                >
                  {t("Open proposed graph as a draft")}
                </button>
              </>
            ) : (
              <p>{t("A scenario needs room for three graph attributes.")}</p>
            ))}
        </>
      )}
    </details>
  );
}
