import { describe, expect, it } from "vitest";
import type {
  ExperimentEntry,
  ProjectDetails,
  SimulationSummary,
} from "@graph-in-the-lab/contracts";
import {
  pausedExperiments,
  pausedSimulations,
  recentlyOpened,
} from "./recentItems";

function project(id: string, last_opened_at: string | null): ProjectDetails {
  return {
    id,
    name: id,
    revision: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    last_opened_at,
    description: "",
  };
}

function experiment(id: string, paused: number): ExperimentEntry {
  return {
    id,
    name: id,
    active: 0,
    completed: 0,
    paused,
    total: paused,
    created_at: "2026-01-01T00:00:00Z",
  };
}

function simulation(
  id: string,
  status: SimulationSummary["status"],
): SimulationSummary {
  return {
    id,
    status,
    completed_steps: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    issue: null,
    output_sha256: "",
    time: 0,
    manifest: {
      engine_version: "",
      graph_name: id,
      graph_sha256: "",
      networkx_version: null,
      parameters_sha256: "",
      project: null,
      python_version: "",
      rng_version: "",
      settings: {
        mode: "step",
        seed: 1,
        transitions: 1,
        process: { model: "token_walk", source: "a", tokens: 1 },
      },
    },
  };
}

describe("recent work selections", () => {
  it("returns only a bounded most-recent project list without persisting graph data", () => {
    const projects = Array.from({ length: 8 }, (_, index) =>
      project(`p${index}`, `2026-01-0${index + 1}T00:00:00Z`),
    );
    projects.push(project("never-opened", null));
    expect(recentlyOpened(projects)).toHaveLength(5);
    expect(recentlyOpened(projects)[0].id).toBe("p7");
    expect(
      recentlyOpened(projects).some(({ id }) => id === "never-opened"),
    ).toBe(false);
  });

  it("keeps paused experiments and simulations only and bounds both lists", () => {
    const experiments = [
      experiment("active", 0),
      ...Array.from({ length: 8 }, (_, index) =>
        experiment(`paused-${index}`, 1),
      ),
    ];
    const simulations = [
      simulation("running", "running"),
      ...Array.from({ length: 8 }, (_, index) =>
        simulation(`paused-${index}`, "paused"),
      ),
    ];
    expect(pausedExperiments(experiments)).toHaveLength(5);
    expect(
      pausedExperiments(experiments).every(({ paused }) => paused > 0),
    ).toBe(true);
    expect(pausedSimulations(simulations)).toHaveLength(5);
    expect(
      pausedSimulations(simulations).every(({ status }) => status === "paused"),
    ).toBe(true);
  });
});
