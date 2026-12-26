import type {
  ExperimentEntry,
  ProjectDetails,
  SimulationSummary,
} from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "../locale";
import { recentExperiments, recentSimulations } from "./api";
import {
  RECENT_RUN_LIMIT,
  pausedExperiments,
  pausedSimulations,
  recentlyOpened,
} from "./recentItems";
import { recentMessages } from "./recentMessages";

type Props = {
  projects: ProjectDetails[];
  active: { id: string; revision: number } | null;
  dirty: boolean;
  graphName: string;
  disabled: boolean;
  onOpen: (id: string) => void;
  onExperiment: (id: string) => void;
  onSimulation: (id: string) => void;
};

export default function RecentWork({
  projects,
  active,
  dirty,
  graphName,
  disabled,
  onOpen,
  onExperiment,
  onSimulation,
}: Props) {
  const { t } = useMessages(recentMessages);
  const [open, setOpen] = useState(false);
  const [experiments, setExperiments] = useState<ExperimentEntry[]>([]);
  const [simulations, setSimulations] = useState<SimulationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState("");
  const controller = useRef<AbortController | null>(null);
  const recent = recentlyOpened(projects);
  const paused = pausedExperiments(experiments);
  const suspended = pausedSimulations(simulations);

  useEffect(() => () => controller.current?.abort(), []);

  async function refresh() {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    setIssue("");
    const results = await Promise.allSettled([
      recentExperiments(0, RECENT_RUN_LIMIT, request.signal),
      recentSimulations(0, RECENT_RUN_LIMIT, request.signal),
    ]);
    if (!request.signal.aborted) {
      const errors: string[] = [];
      if (results[0].status === "fulfilled") setExperiments(results[0].value);
      else
        errors.push(
          results[0].reason instanceof Error
            ? results[0].reason.message
            : String(results[0].reason),
        );
      if (results[1].status === "fulfilled") setSimulations(results[1].value);
      else
        errors.push(
          results[1].reason instanceof Error
            ? results[1].reason.message
            : String(results[1].reason),
        );
      if (errors.length) setIssue(errors.join(" "));
      setLoading(false);
    }
    if (controller.current === request) controller.current = null;
  }

  function toggle(event: React.SyntheticEvent<HTMLDetailsElement>) {
    const next = event.currentTarget.open;
    setOpen(next);
    if (next) void refresh();
    else {
      controller.current?.abort();
      setLoading(false);
    }
  }

  return (
    <details className="run-details recent-work" onToggle={toggle}>
      <summary>{t("Recent work")}</summary>
      {open && (
        <section aria-label={t("Recent work")}>
          {dirty && (
            <section>
              <h4>{t("Unsaved draft")}</h4>
              <p>{graphName}</p>
              <p>{t("This draft is open in the current workspace.")}</p>
            </section>
          )}
          {loading && <p role="status">{t("Loading recent work")}</p>}
          {issue && (
            <p role="alert">
              {t("Recent work is unavailable. {message}", { message: issue })}
            </p>
          )}
          <section>
            <h4>{t("Last opened projects")}</h4>
            {recent.length ? (
              <ul>
                {recent.map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      disabled={
                        disabled ||
                        (active?.id === project.id &&
                          active.revision === project.revision)
                      }
                      onClick={() => onOpen(project.id)}
                    >
                      {t("Open project {name} at revision {revision}", {
                        name: project.name,
                        revision: project.revision,
                      })}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("No recently opened saved projects")}</p>
            )}
          </section>
          <section>
            <h4>{t("Paused experiments")}</h4>
            <p>
              {t(
                "Paused records are searched among the 20 most recent items; up to 5 are shown.",
              )}
            </p>
            {paused.length ? (
              <ul>
                {paused.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onExperiment(entry.id)}
                    >
                      {t("Resume experiment {name}", { name: entry.name })} ·{" "}
                      {entry.paused}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("No paused experiments")}</p>
            )}
          </section>
          <section>
            <h4>{t("Paused simulations")}</h4>
            <p>
              {t(
                "Paused records are searched among the 20 most recent items; up to 5 are shown.",
              )}
            </p>
            {suspended.length ? (
              <ul>
                {suspended.map((run) => (
                  <li key={run.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onSimulation(run.id)}
                    >
                      {t("Resume simulation on {name}", {
                        name: run.manifest.graph_name,
                      })}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("No paused simulations")}</p>
            )}
          </section>
          <p className="inspector-hint">
            {t(
              "Project names and graph data are not stored in browser storage.",
            )}
          </p>
        </section>
      )}
    </details>
  );
}
