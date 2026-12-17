import type {
  ExperimentDesignInput,
  RemovalSweep,
} from "@graph-in-the-lab/contracts";

export const families = {
  er: "Erdős–Rényi",
  ws: "Watts–Strogatz",
  ba: "Barabási–Albert",
};

export const strategies = {
  random: "Random",
  degree: "Degree",
  adaptive_degree: "Adaptive degree",
  betweenness: "Betweenness",
  adaptive_betweenness: "Adaptive betweenness",
};

// Decimal ranges use integers at a common scale so the inclusive end is stable.
export function levels(input: string, probability = false): number[] {
  const range = input.includes(":");
  const parts = input.split(range ? ":" : ",").map((s) => s.trim());
  if (
    parts.some((s) => !/^(?:\d{1,3}(?:\.\d{1,8})?|\.\d{1,8})$/.test(s)) ||
    (range && parts.length !== 3)
  )
    throw new Error(
      "Use a list like 2, 4, 6 or a range like 2:6:2. Use at most eight decimal places.",
    );
  const scale =
    10 ** Math.max(...parts.map((s) => s.split(".")[1]?.length ?? 0));
  const values = parts.map((s) => Math.round(Number(s) * scale));
  const [start, stop, step] = values;
  if (range && (step <= 0 || start > stop))
    throw new Error("Use an ascending range with a positive step.");
  const count = range ? Math.floor((stop - start) / step) + 1 : values.length;
  if (count > 32) throw new Error("Use at most 32 levels per parameter.");
  const result = Array.from(
    { length: count },
    (_, i) => (range ? start + step * i : values[i]) / scale,
  );
  if (new Set(result).size !== result.length)
    throw new Error("Remove duplicate levels.");
  if (
    probability
      ? result.some((n) => n > 1)
      : result.some((n) => !Number.isInteger(n))
  )
    throw new Error(
      probability
        ? "Use probabilities between 0 and 1."
        : "Use whole node counts.",
    );
  return result;
}

export function readDesign(fields: FormData): ExperimentDesignInput {
  const selected = (key: string) => fields.getAll(key);
  const family = (Object.keys(families) as Array<keyof typeof families>).filter(
    (f) => selected("family").includes(f),
  );
  const orders = (Object.keys(strategies) as RemovalSweep["strategies"]).filter(
    (s) => selected("strategy").includes(s),
  );
  if (!family.length || !orders.length)
    throw new Error("Choose at least one family and one strategy.");
  const counts = levels(String(fields.get("counts")));
  return {
    name: String(fields.get("name")),
    nodes: Number(fields.get("nodes")),
    master_seed: Number(fields.get("seed")),
    repetitions: Number(fields.get("repetitions")),
    pairing: fields.get("pairing") === "paired" ? "paired" : "independent",
    sample_size: fields.has("sample") ? Number(fields.get("sample")) : null,
    families: family,
    sweep:
      fields.get("template") === "sir"
        ? {
            model: "sir",
            counts,
            strategies: orders.filter((s) => s === "random" || s === "degree"),
            probabilities: levels(String(fields.get("probabilities")), true),
          }
        : { model: "robustness", counts, strategies: orders },
  };
}
