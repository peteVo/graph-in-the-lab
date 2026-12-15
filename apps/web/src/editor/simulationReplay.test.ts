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
