import type { ReportOptionsOutput } from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { exportExperiment, type ResearchFormat } from "./api";

const formats: Record<ResearchFormat, string> = {
  zip: "Research bundle · ZIP",
  csv: "Repetitions · CSV",
  json: "Results and plan · JSON",
  svg: "Vector figure · SVG",
  pdf: "Print figure · PDF",
  png: "300 dpi figure · PNG",
  py: "Python script",
  ipynb: "Jupyter notebook",
};

export default function ResearchExport({
  id,
  options,
}: {
  id: string;
  options: ReportOptionsOutput;
}) {
  const [kind, setKind] = useState<ResearchFormat>("zip");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function save() {
    const controller = new AbortController();
    request.current = controller;
    setIssue("");
    setBusy(true);
    try {
      await exportExperiment(id, kind, options, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error ? error.message : "Could not create the file.",
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="research-export" aria-label="Research export">
      <div className="button-pair">
        <label className="edit-field">
          Export format
          <select
            value={kind}
            disabled={busy}
            onChange={(e) => setKind(e.target.value as ResearchFormat)}
          >
            {Object.entries(formats).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => void save()}
        >
          {busy ? "Preparing…" : "Download"}
        </button>
      </div>
      <p className="inspector-hint">
        {kind === "zip"
          ? "Includes data, the comparison report, figures, runnable code, graph projects and checksums for this experiment."
          : kind === "py" || kind === "ipynb"
            ? "Recomputes each endpoint with Python and NetworkX. Required versions appear in the file."
            : kind === "csv"
              ? "One row per repetition with settings, seeds, endpoint and hashes."
              : kind === "json"
                ? "Includes all runs, parameters, versions and the selected comparison."
                : "Shows repetitions, means and the selected 95% intervals where available."}
      </p>
      {issue && <p role="alert">{issue}</p>}
    </section>
  );
}
