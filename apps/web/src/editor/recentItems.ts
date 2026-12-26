import type {
  ExperimentEntry,
  ProjectDetails,
  SimulationSummary,
} from "@graph-in-the-lab/contracts";

export const RECENT_PROJECT_LIMIT = 5;
export const RECENT_RUN_LIMIT = 20;
export const RECENT_PAUSED_LIMIT = 5;

export function recentlyOpened(
  projects: ProjectDetails[],
  limit = RECENT_PROJECT_LIMIT,
) {
  const timestamp = (value: string | null) => {
    const parsed = value ? Date.parse(value) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return [...projects]
    .filter((project) => project.last_opened_at !== null)
    .sort(
      (a, b) =>
        timestamp(b.last_opened_at) - timestamp(a.last_opened_at) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

export function pausedExperiments(
  entries: ExperimentEntry[],
  limit = RECENT_PAUSED_LIMIT,
) {
  return entries.filter((entry) => entry.paused > 0).slice(0, limit);
}

export function pausedSimulations(
  entries: SimulationSummary[],
  limit = RECENT_PAUSED_LIMIT,
) {
  return entries.filter((entry) => entry.status === "paused").slice(0, limit);
}
