import type { FailureStudyOutput } from "@graph-in-the-lab/contracts";
import { useState } from "react";
import { useMessages } from "../locale";
import { failureMessages } from "./failureMessages";
import { download } from "./api";

export default function TopologyComparison({
  study,
  inspect,
}: {
  study: FailureStudyOutput;
  inspect: (pair: [string, string]) => void;
}) {
  const { t, number } = useMessages(failureMessages);
  const [pairs, setPairs] = useState<[string, string][]>([]);
  const [a, b] = study.snapshots;
  const left = a.report,
    right = b.report;
  const n = left.cases.length,
    m = right.cases.length;
  const gap =
    n && m ? (100 * (right.splits * n - left.splits * m)) / (n * m) : null;
  const mapNodes =
    left.graph_id !== right.graph_id && left.target === "node" && n && m;
  return (
    <section className="topology-comparison">
      {gap === null ? (
        <p>{t("A split rate needs at least one removal on each graph.")}</p>
      ) : (
        <>
          <p>
            {t(
              "Split probability · First {a}% · Second {b}% · Change {delta} percentage points",
              {
                a: number((100 * left.splits) / n, 2),
                b: number((100 * right.splits) / m, 2),
                delta: number(gap, 2),
              },
            )}
          </p>
          <p>
            {t(
              "Each rate describes its own network under uniform single failures. Network size and structure can both affect it.",
            )}
          </p>
        </>
      )}
      {!!mapNodes && (
        <details className="run-details">
          <summary>
            {t("Match nodes across projects")} ({pairs.length})
          </summary>
          <p>
            {t(
              "Choose nodes with the same meaning. IDs and labels can refer to different things across projects. Each node can appear once.",
            )}
          </p>
          {pairs.length < Math.min(n, m) && (
            <form
              className="analytics-controls"
              onSubmit={(event) => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                const pair: [string, string] = [
                  String(fields.get("0")),
                  String(fields.get("1")),
                ];
                if (
                  !pair.every(
                    (id, i) =>
                      study.snapshots[i].graph.nodes.some(
                        (node) => node.id === id,
                      ) && !pairs.some((p) => p[i] === id),
                  )
                )
                  return;
                setPairs([...pairs, pair]);
                inspect(pair);
                event.currentTarget.reset();
              }}
            >
              {study.snapshots.map(({ graph }, i) => (
                <label className="edit-field study-source" key={i}>
                  {t(i ? "Second network node" : "First network node")}
                  <select required name={String(i)} defaultValue="">
                    <option value="">{t("Select a node")}</option>
                    {graph.nodes
                      .filter((node) => !pairs.some((p) => p[i] === node.id))
                      .map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.label ? node.label + " · " + node.id : node.id}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
              <button type="submit">{t("Match pair")}</button>
            </form>
          )}
          {pairs.length > 0 && (
            <>
              <div className="structure-scroll experiment-table">
                <table aria-label={t("Matched node failures")}>
                  <thead>
                    <tr>
                      <th>{t("Match")}</th>
                      <th>{t("First · Largest / original")}</th>
                      <th>{t("Second · Largest / original")}</th>
                      <th>{t("Change in percentage points")}</th>
                      <th>{t("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map((pair) => {
                      const x = left.cases.find((row) => row.id === pair[0])!
                        .metrics.largest;
                      const y = right.cases.find((row) => row.id === pair[1])!
                        .metrics.largest;
                      return (
                        <tr key={pair[0]}>
                          <th scope="row">
                            <button type="button" onClick={() => inspect(pair)}>
                              {pair.join(" ↔ ")}
                            </button>
                          </th>
                          <td>
                            {x}/{n}
                          </td>
                          <td>
                            {y}/{m}
                          </td>
                          <td>
                            {number((100 * (y * n - x * m)) / (n * m), 2)}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() =>
                                setPairs(pairs.filter((p) => p !== pair))
                              }
                            >
                              {t("Unmatch")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p>
                {t(
                  "Node matches stay outside the study. Download them separately with the study digest and the two sets of IDs.",
                )}
              </p>
              <button
                type="button"
                onClick={() =>
                  download(
                    "node-matches.json",
                    "application/json",
                    JSON.stringify(
                      {
                        format: "node-matches-1",
                        study_sha256: study.study_sha256,
                        pairs: pairs.map(([first, second]) => ({
                          first,
                          second,
                        })),
                      },
                      null,
                      2,
                    ),
                  )
                }
              >
                {t("Download node matches")}
              </button>
            </>
          )}
        </details>
      )}
    </section>
  );
}
