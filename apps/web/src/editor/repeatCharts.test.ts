import { describe, expect, it } from "vitest";
import {
  assessThreshold,
  chartBounds,
  pairedMean,
  runningSummaries,
} from "./repeatCharts";

describe("repeat charts", () => {
  it("calculates planned-order cumulative means and sample deviations", () => {
    expect(runningSummaries([0.2, 0.8, 0.5])).toEqual([
      { repetition: 1, mean: 0.2, sd: null },
      { repetition: 2, mean: 0.5, sd: expect.closeTo(0.4242640687, 9) },
      {
        repetition: 3,
        mean: 0.5,
        sd: expect.closeTo(0.3, 10),
      },
    ]);
  });

  it("assesses the existing interval against a symmetric threshold without clipping", () => {
    expect(assessThreshold({ low: 0.06, high: 1.18 }, 0.05)).toBe(
      "above-positive",
    );
    expect(assessThreshold({ low: -1.22, high: -0.07 }, 0.05)).toBe(
      "above-negative",
    );
    expect(assessThreshold({ low: -0.05, high: 0.04 }, 0.05)).toBe(
      "inside-threshold",
    );
    expect(assessThreshold({ low: -0.1, high: 0.2 }, 0.05)).toBe(
      "crosses-threshold",
    );
    expect(assessThreshold(null, 0.05)).toBe("unavailable");
  });

  it("keeps signed paired differences and computes their mean", () => {
    const differences = [
      { repetition: 1, value: -0.4 },
      { repetition: 2, value: 0.2 },
      { repetition: 3, value: 0.5 },
    ];
    expect(pairedMean(differences)).toBeCloseTo(0.1);
    expect(pairedMean([])).toBeNull();
  });

  it("builds a visible chart range around Welch intervals beyond the endpoint range", () => {
    const bounds = chartBounds([-1.2, 1.4]);
    expect(bounds.low).toBeCloseTo(-1.356, 12);
    expect(bounds.high).toBeCloseTo(1.556, 12);
  });
});
