import type { Interval } from "@graph-in-the-lab/contracts";

export type RunningSummary = {
  repetition: number;
  mean: number;
  sd: number | null;
};

export type ThresholdAssessment =
  | "unavailable"
  | "above-positive"
  | "above-negative"
  | "inside-threshold"
  | "crosses-threshold";

export function runningSummaries(values: readonly number[]): RunningSummary[] {
  const result: RunningSummary[] = [];
  let mean = 0;
  let sumSquares = 0;
  values.forEach((value, index) => {
    const n = index + 1;
    const delta = value - mean;
    mean += delta / n;
    sumSquares += delta * (value - mean);
    result.push({
      repetition: n,
      mean,
      sd: n > 1 ? Math.sqrt(Math.max(0, sumSquares / (n - 1))) : null,
    });
  });
  return result;
}

export function assessThreshold(
  interval: Interval | null,
  threshold: number,
): ThresholdAssessment {
  if (!interval || !Number.isFinite(threshold) || threshold < 0)
    return "unavailable";
  if (interval.low > threshold) return "above-positive";
  if (interval.high < -threshold) return "above-negative";
  if (interval.low >= -threshold && interval.high <= threshold)
    return "inside-threshold";
  return "crosses-threshold";
}

export function pairedMean(differences: readonly { value: number }[]) {
  if (!differences.length) return null;
  return (
    differences.reduce((sum, item) => sum + item.value, 0) / differences.length
  );
}

export function chartBounds(values: readonly number[], padding = 0.06) {
  if (!values.length) return { low: -1, high: 1 };
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || Math.max(Math.abs(high), 0.1);
  return { low: low - span * padding, high: high + span * padding };
}
