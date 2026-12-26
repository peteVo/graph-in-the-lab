import type {
  DisruptionDesign,
  DisruptionReport,
  FailureSnapshotOutput,
} from "@graph-in-the-lab/contracts";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMessages } from "../locale";
import { compareRepairs, download } from "./api";
import {
  groupEdgeIds,
  groupValues,
  parseOrderedEdgeIds,
  unclassifiedCount,
} from "./recoverySelection";
import { recoveryMessages } from "./recoveryMessages";

type State = DisruptionReport["damage"]["states"][number];
type Repair = DisruptionReport["reverse_repair"];
type CurveSeries = {
  name: string;
  states: Array<Pick<State, "step" | "fraction">>;
};

function format(
  value: number | null,
  number: (value: number, digits?: number) => string,
) {
  return value === null ? "—" : number(Number(value.toFixed(4)));
}

function CurveChart({
  label,
  series,
}: {
  label: string;
  series: CurveSeries[];
}) {
  const { number } = useMessages(recoveryMessages);
  const width = 300;
  const height = 150;
  const left = 32;
  const right = 10;
  const top = 12;
  const bottom = 25;
  const all = series.flatMap(({ states }) => states);
  const maxStep = Math.max(1, ...all.map(({ step }) => step));
  const x = (step: number) => left + (step / maxStep) * (width - left - right);
  const y = (fraction: number) =>
    top + (1 - fraction) * (height - top - bottom);
  const colors = ["var(--accent)", "var(--danger)", "var(--ink)"];
  return (
    <>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        className="recovery-chart"
        style={{ maxWidth: "100%" }}
      >
        {[0, 0.5, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={width - right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--line)"
            />
            <text x={left - 5} y={y(tick) + 3} textAnchor="end">
              {number(tick)}
            </text>
          </g>
        ))}
        {series.map((item, index) => {
          const valid = item.states.filter((state) => state.fraction !== null);
          const path = valid
            .map(
              (state, point) =>
                `${point ? "L" : "M"}${x(state.step)},${y(state.fraction!)}`,
            )
            .join(" ");
          return (
            <g key={item.name}>
              <path
                d={path}
                fill="none"
                strokeDasharray={index ? "5 3" : undefined}
                stroke={colors[index % colors.length]}
                strokeWidth="2"
              />
              {valid.map((state) => (
                <circle
                  key={state.step}
                  cx={x(state.step)}
                  cy={y(state.fraction!)}
                  r="3"
                  fill={colors[index % colors.length]}
                >
                  <title>
                    {item.name} · {number(state.step)} ·{" "}
                    {format(state.fraction, number)}
                  </title>
                </circle>
              ))}
            </g>
          );
        })}
        <text x={left} y={height - 5}>
          {number(0)}
        </text>
        <text x={width - right} y={height - 5} textAnchor="end">
          {number(maxStep)}
        </text>
      </svg>
      <ul className="recovery-legend">
        {series.map((item, index) => (
          <li key={item.name}>
            <span
              aria-hidden="true"
              style={{ color: colors[index % colors.length] }}
            >
              {index ? "┄" : "━"}
            </span>{" "}
            {item.name}
          </li>
        ))}
      </ul>
    </>
  );
}

function StateTable({
  title,
  states,
  repair = false,
}: {
  title: string;
  states: State[];
  repair?: boolean;
}) {
  const { t, number } = useMessages(recoveryMessages);
  return (
    <details className="run-details">
      <summary>{title}</summary>
      <div className="structure-scroll experiment-table">
        <table aria-label={title}>
          <thead>
            <tr>
              <th>{repair ? t("Repair step") : t("Damage step")}</th>
              <th>{repair ? t("Restored edge") : t("Removed edge")}</th>
              {repair && <th>{t("Pairs recovered at step")}</th>}
              <th>{t("Reachable unordered node pairs")}</th>
              <th>{t("Connectivity fraction")}</th>
            </tr>
          </thead>
          <tbody>
            {states.map((state) => (
              <tr key={state.step}>
                <th scope="row">{number(state.step)}</th>
                <td>{state.edge_id ?? "—"}</td>
                {repair && (
                  <td>
                    {"recovered_pairs" in state
                      ? number(state.recovered_pairs as number)
                      : "—"}
                  </td>
                )}
                <td>{number(state.reachable_pairs)}</td>
                <td>{format(state.fraction, number)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function RepairStates({
  reverse,
  degree,
}: {
  reverse: Repair;
  degree: Repair;
}) {
  const { t, number } = useMessages(recoveryMessages);
  return (
    <details className="run-details">
      <summary>{t("Recovered pair difference")}</summary>
      <div className="structure-scroll experiment-table">
        <table aria-label={t("Recovered pair difference")}>
          <thead>
            <tr>
              <th>{t("Repair step")}</th>
              <th>
                {t("Reverse repair")} · {t("Restored edge")}
              </th>
              <th>
                {t("Original degree repair")} · {t("Restored edge")}
              </th>
              <th>{t("Reverse repair")}</th>
              <th>{t("Original degree repair")}</th>
              <th>{t("Recovered pair difference")}</th>
            </tr>
          </thead>
          <tbody>
            {reverse.states.map((state, index) => {
              const other = degree.states[index];
              return (
                <tr key={state.step}>
                  <th scope="row">{number(state.step)}</th>
                  <td>{state.edge_id ?? "—"}</td>
                  <td>{other.edge_id ?? "—"}</td>
                  <td>{number(state.recovered_pairs)}</td>
                  <td>{number(other?.recovered_pairs ?? 0)}</td>
                  <td>
                    {number(
                      state.recovered_pairs - (other?.recovered_pairs ?? 0),
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function RecoveryComparison({
  entry,
}: {
  entry: FailureSnapshotOutput;
}) {
  const { t, number } = useMessages(recoveryMessages);
  const { graph, report: sourceReport } = entry;
  const [mode, setMode] = useState<"group" | "ordered">(() =>
    graph.edges.some((e) => Object.values(e.attributes).some((v) => v !== null))
      ? "group"
      : "ordered",
  );
  const [attribute, setAttribute] = useState("");
  const [value, setValue] = useState("");
  const [ordered, setOrdered] = useState("");
  const [seed, setSeed] = useState("1");
  const [draws, setDraws] = useState("32");
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{
    key: string;
    report: DisruptionReport;
  } | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const attributes = useMemo(
    () =>
      [
        ...new Set(
          graph.edges.flatMap((edge) =>
            Object.keys(edge.attributes).filter(
              (key) => edge.attributes[key] !== null,
            ),
          ),
        ),
      ].sort(),
    [graph],
  );
  const values = useMemo(
    () => (attribute ? groupValues(graph, attribute) : []),
    [attribute, graph],
  );
  const grouped = useMemo(
    () => (attribute && value ? groupEdgeIds(graph, attribute, value) : []),
    [attribute, graph, value],
  );
  const parsed = useMemo(
    () => parseOrderedEdgeIds(ordered, graph),
    [graph, ordered],
  );
  const damage = mode === "group" ? grouped : parsed.edgeIds;
  const design: DisruptionDesign = {
    source: { id: sourceReport.graph_id, revision: sourceReport.revision },
    damage,
    seed: Number(seed),
    draws: Number(draws),
  };
  const designKey = JSON.stringify([
    design,
    mode,
    attribute,
    value,
    ordered,
    seed,
    draws,
  ]);
  const visible = result?.key === designKey ? result.report : null;
  const selectionErrors = mode === "ordered" ? parsed.errors : [];
  const supported =
    !graph.settings.directed &&
    !graph.settings.weighted &&
    !graph.settings.multigraph &&
    !graph.edges.some((edge) => edge.source === edge.target);
  const withinSize = graph.nodes.length <= 150 && graph.edges.length <= 500;
  const valid =
    sourceReport.target === "edge" &&
    supported &&
    withinSize &&
    damage.length > 0 &&
    damage.length <= 500 &&
    seed !== "" &&
    Number.isInteger(Number(seed)) &&
    Number(seed) >= 0 &&
    Number(seed) <= 4294967295 &&
    Number.isInteger(Number(draws)) &&
    Number(draws) >= 1 &&
    Number(draws) <= 100 &&
    !selectionErrors.length;
  const selectionError = (error: string) => {
    if (error.startsWith("Duplicate edge ID "))
      return t("Duplicate edge ID {id}", {
        id: error.slice("Duplicate edge ID ".length),
      });
    if (error.startsWith("Unknown edge ID "))
      return t("Unknown edge ID {id}", {
        id: error.slice("Unknown edge ID ".length),
      });
    return t(error);
  };

  useEffect(() => {
    controller.current?.abort();
  }, [designKey]);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) {
      setIssue(
        selectionErrors.length
          ? selectionError(selectionErrors[0])
          : t(
              damage.length
                ? "Use at most 500 affected edges"
                : "Choose at least one affected edge",
            ),
      );
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    setIssue("");
    setNotice("");
    try {
      const report = await compareRepairs(design, request.signal);
      if (!request.signal.aborted) setResult({ key: designKey, report });
    } catch (error) {
      if (!request.signal.aborted)
        setIssue(error instanceof Error ? error.message : String(error));
    } finally {
      if (controller.current === request) {
        setLoading(false);
        controller.current = null;
      }
    }
  }

  if (sourceReport.target !== "edge") return null;
  return (
    <details className="run-details recovery-comparison">
      <summary>{t("Matched disruption and recovery")}</summary>
      <p>
        {t(
          "Equal repair times are assumed. The final connectivity is the same after every edge is restored. Intermediate pair recovery can differ.",
        )}
      </p>
      {!withinSize ? (
        <p role="alert">
          {t("The source graph must have at most 150 nodes and 500 edges")}
        </p>
      ) : !supported ? (
        <p role="alert">
          {t(
            "Recovery comparisons need a simple, loop-free, undirected, unweighted graph",
          )}
        </p>
      ) : (
        <form
          onSubmit={run}
          onChange={() => {
            setResult(null);
            setNotice("");
            setIssue("");
            controller.current?.abort();
          }}
        >
          <label className="edit-field">
            {t("Select one attribute value or enter an ordered edge list")}{" "}
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.currentTarget.value as "group" | "ordered")
              }
            >
              <option value="group">
                {t("Group affected edges by attribute")}
              </option>
              <option value="ordered">{t("Ordered source edge IDs")}</option>
            </select>
          </label>
          {mode === "group" ? (
            <>
              <label className="edit-field">
                {t("Choose edge attribute")}{" "}
                <select
                  value={attribute}
                  required
                  onChange={(event) => {
                    setAttribute(event.currentTarget.value);
                    setValue("");
                  }}
                >
                  <option value="">{t("Choose edge attribute")}</option>
                  {attributes.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="edit-field">
                {t("Choose typed value")}{" "}
                <select
                  value={value}
                  required
                  disabled={!values.length}
                  onChange={(event) => setValue(event.currentTarget.value)}
                >
                  <option value="">{t("Choose typed value")}</option>
                  {values.map((item) => (
                    <option key={item.key} value={item.key}>
                      [{typeof item.value}] {String(item.value)} ·{" "}
                      {number(item.count)}
                    </option>
                  ))}
                </select>
              </label>
              {attribute && (
                <p>
                  {t("Unclassified edges")} ·{" "}
                  {number(unclassifiedCount(graph, attribute))}
                </p>
              )}
            </>
          ) : (
            <>
              <label className="edit-field">
                {t("Ordered source edge IDs")}{" "}
                <textarea
                  rows={5}
                  maxLength={42000}
                  value={ordered}
                  onChange={(event) => setOrdered(event.currentTarget.value)}
                />
              </label>
              <p>
                {t(
                  "Enter one unique source edge ID per line. This exact order defines the damage sequence.",
                )}
              </p>
            </>
          )}
          <label className="edit-field">
            {t("Enter seed")}{" "}
            <input
              type="number"
              min="0"
              max="4294967295"
              step="1"
              required
              value={seed}
              onChange={(event) => setSeed(event.currentTarget.value)}
            />
          </label>
          <label className="edit-field">
            {t("Random subset draws")}{" "}
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              required
              value={draws}
              onChange={(event) => setDraws(event.currentTarget.value)}
            />
          </label>
          <button type="submit" disabled={loading || !valid}>
            {t("Compare repair orders")}
          </button>
          {loading && (
            <button
              type="button"
              onClick={() => {
                controller.current?.abort();
                setNotice(t("The comparison was cancelled"));
              }}
            >
              {t("Cancel comparison")}
            </button>
          )}
        </form>
      )}
      {selectionErrors.length > 0 && mode === "ordered" && (
        <ul role="alert">
          {selectionErrors.map((error) => (
            <li key={error}>{selectionError(error)}</li>
          ))}
        </ul>
      )}
      {issue && <p role="alert">{t(issue)}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && (
        <p role="status">{t("Calculating matched recovery curves")}</p>
      )}
      {visible && (
        <section className="recovery-result">
          <details className="run-details">
            <summary>
              {t("Source edge order")} · {number(visible.design.damage.length)}
            </summary>
            <ol>
              {visible.design.damage.map((id) => (
                <li key={id}>{id}</li>
              ))}
            </ol>
          </details>
          <p>
            {t(
              "Reachable pairs after damage {actual} · Mean for matched random subsets {mean} of {total}",
              {
                actual: visible.damage.states.at(-1)!.reachable_pairs,
                mean: number(
                  visible.random_subsets.reduce(
                    (sum, row) => sum + row.reachable_pairs,
                    0,
                  ) / visible.random_subsets.length,
                  2,
                ),
                total: visible.original_pairs,
              },
            )}
          </p>
          <p>
            {t("Random placement reference")} ·{" "}
            {t(
              "Each draw selects the same number of edges uniformly without replacement. A subset may appear in more than one draw.",
            )}{" "}
            {t("Seed")} {number(visible.design.seed)} ·{" "}
            {t("Random subset draws")} · {number(visible.design.draws)}
          </p>
          {visible.original_pairs === 0 && (
            <p role="note">
              {t(
                "The original graph has no reachable unordered node pairs, so connectivity fractions are undefined.",
              )}
            </p>
          )}
          <p>
            {t(
              "Scores divide reachable pairs by the original number of reachable pairs. Higher repair area means faster recovery.",
            )}
          </p>
          <h4>{t("Damage curve")}</h4>
          <CurveChart
            label={t("Damage curve")}
            series={[
              { name: t("Damage curve"), states: visible.damage.states },
            ]}
          />
          <StateTable
            title={t("Damage curve")}
            states={visible.damage.states}
          />
          <h4>{t("Compare repair orders")}</h4>
          <p>
            {t(
              "The solid line reverses the damage order. The dashed line prioritizes the largest original endpoint degree sum.",
            )}
          </p>
          <CurveChart
            label={t("Matched disruption and recovery")}
            series={[
              {
                name: t("Reverse repair"),
                states: visible.reverse_repair.states,
              },
              {
                name: t("Original degree repair"),
                states: visible.degree_repair.states,
              },
            ]}
          />
          <div className="structure-scroll experiment-table">
            <table aria-label={t("Connectivity score")}>
              <thead>
                <tr>
                  <th>{t("Connectivity score")}</th>
                  <th>{t("Damage")}</th>
                  <th>{t("Reverse repair")}</th>
                  <th>{t("Original degree repair")}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>{t("Area during damage")}</th>
                  <td>{format(visible.damage.area, number)}</td>
                  <td>—</td>
                  <td>—</td>
                </tr>
                <tr>
                  <th>{t("Area during repair")}</th>
                  <td>—</td>
                  <td>{format(visible.reverse_repair.area, number)}</td>
                  <td>{format(visible.degree_repair.area, number)}</td>
                </tr>
                <tr>
                  <th>{t("Whole disruption and repair area")}</th>
                  <td>—</td>
                  <td>{format(visible.whole_area_reverse, number)}</td>
                  <td>{format(visible.whole_area_degree, number)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            {t(
              "A repair area is the trapezoidal mean connectivity across the damaged start and every restoration step. It is undefined when there are no repairs.",
            )}
          </p>
          <StateTable
            title={t("Reverse repair")}
            states={visible.reverse_repair.states}
            repair
          />
          <StateTable
            title={t("Original degree repair")}
            states={visible.degree_repair.states}
            repair
          />
          <RepairStates
            reverse={visible.reverse_repair}
            degree={visible.degree_repair}
          />
          <details className="run-details">
            <summary>{t("Random placement reference")}</summary>
            {visible.random_subsets.length > 20 && (
              <p>
                {t(
                  "Showing {shown} of {total} draws. Download the JSON for every sampled subset.",
                  { shown: 20, total: visible.random_subsets.length },
                )}
              </p>
            )}
            <div className="structure-scroll experiment-table">
              <table aria-label={t("Random placement reference")}>
                <thead>
                  <tr>
                    <th>{t("Draw")}</th>
                    <th>{t("Subset edge IDs")}</th>
                    <th>{t("Subset reachable pairs")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.random_subsets.slice(0, 20).map((subset, index) => (
                    <tr key={index}>
                      <th scope="row">{number(index + 1)}</th>
                      <td>
                        <details>
                          <summary>
                            {number(subset.edge_ids.length)}{" "}
                            {t("Subset edge IDs")}
                          </summary>
                          {subset.edge_ids.join(", ")}
                        </details>
                      </td>
                      <td>{number(subset.reachable_pairs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <button
            type="button"
            onClick={() =>
              download(
                "repair-comparison.json",
                "application/json",
                JSON.stringify(
                  {
                    design: visible.design,
                    report: visible,
                    grouping: mode === "group" ? { attribute, value } : null,
                  },
                  null,
                  2,
                ),
              )
            }
          >
            {t("Download comparison JSON")}
          </button>
        </section>
      )}
    </details>
  );
}
