import { expect, test } from "vitest";
import { simulationAppearance } from "./simulationReplay";

test("token replay labels empty nodes and bounds the largest symbol", () => {
  const frame = {
    step: 1,
    time: 1,
    events: [],
    states: { a: { tokens: 0 }, b: { tokens: 10000 } },
    metrics: {},
  };
  for (const theme of ["light", "dark"] as const) {
    const appearance = simulationAppearance(frame, theme);
    expect(appearance?.colors.get("a")).not.toBe(appearance?.colors.get("b"));
    expect(appearance?.colorLabels?.get("a")).toBe("0");
    expect(appearance?.colorLabels?.get("b")).toBe("10000");
    expect(appearance?.sizes.get("b")).toBe(20);
  }
  expect(simulationAppearance(undefined, "light")).toBeUndefined();
});

test("compartment replay labels isolated nodes and uses the plotted state colors", () => {
  const frame = {
    step: 2,
    time: 2,
    events: [],
    states: {
      a: { state: "I", isolated: true },
      b: { state: "S", isolated: false },
    },
    metrics: { new_cases: 0, I: 1, S: 1 },
  };
  for (const theme of ["light", "dark"] as const) {
    const appearance = simulationAppearance(frame, theme);
    expect(appearance?.colorLabels?.get("a")).toBe("I*");
    expect(appearance?.colorLabels?.get("b")).toBe("S");
    expect(appearance?.legend?.entries).toEqual([
      { color: appearance?.colors.get("b"), label: "S · Susceptible" },
      { color: appearance?.colors.get("a"), label: "I · Infectious" },
    ]);
  }
});

test("diffusion replay preserves excluded nodes and distinguishes low and high values", () => {
  const base = { time: 1, step: 1, events: [] };
  const opinion = simulationAppearance(
    {
      ...base,
      states: { a: { value: 0 }, b: { value: 1 }, c: { excluded: true } },
      metrics: { participants: 2, opinion_range: 1 },
    },
    "dark",
  );
  expect(opinion?.colorLabels?.get("c")).toBe("×");
  expect(opinion?.colors.get("a")).not.toBe(opinion?.colors.get("b"));
  expect(opinion?.legend?.title).toBe("Opinion (0–1)");
  const phase = simulationAppearance(
    {
      ...base,
      states: { a: { value: Math.PI / 2 } },
      metrics: { participants: 1, coherence: 1 },
    },
    "light",
  );
  expect(phase?.colorLabels?.get("a")).toBe("1.57");
  const walk = simulationAppearance(
    {
      ...base,
      states: { a: { walkers: 3 } },
      metrics: { participants: 1, walkers: 3 },
    },
    "light",
  );
  expect(walk?.legend?.title).toBe("Walkers");
  expect(walk?.colorLabels?.get("a")).toBe("3");
});
