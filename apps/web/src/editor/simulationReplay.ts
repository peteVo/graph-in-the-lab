import type { SimulationFrame } from "@graph-in-the-lab/contracts";
import type { Appearance } from "./exploration";
import type { Graph } from "./graph";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

export type SimulationReplay = {
  id: string;
  graph: Graph;
  frame: SimulationFrame | undefined;
};

export const compartmentNames: Record<string, string> = {
  S: "Susceptible",
  E: "Exposed",
  I: "Infectious",
  R: "Recovered",
  V: "Vaccinated",
};

export function compartmentColors(theme: CanvasTheme): Record<string, string> {
  const { category, dot } = graphPalette[theme];
  return {
    S: dot,
    E: category[4],
    I: category[1],
    R: category[0],
    V: category[2],
  };
}

export function simulationAppearance(
  frame: SimulationFrame | undefined,
  theme: CanvasTheme,
): Appearance | undefined {
  if (!frame) return undefined;
  const { category, dot } = graphPalette[theme];
  const colors = new Map<string, string>();
  const colorLabels = new Map<string, string>();
  const sizes = new Map<string, number>();
  if ("new_cases" in frame.metrics) {
    const palette = compartmentColors(theme);
    for (const [id, node] of Object.entries(frame.states)) {
      const key = String(node.state);
      colors.set(id, palette[key]);
      colorLabels.set(id, key + (node.isolated ? "*" : ""));
      sizes.set(id, key === "I" ? 14 : 10);
    }
    return {
      colors,
      colorLabels,
      sizes,
      labels: true,
      weights: false,
      legend: {
        title: "State",
        entries: Object.entries(compartmentNames)
          .filter(([key]) => frame.metrics[key] > 0)
          .map(([key, name]) => ({
            label: key + " · " + name,
            color: palette[key],
          })),
      },
    };
  }
  for (const [id, state] of Object.entries(frame.states)) {
    const count = Number(state.tokens);
    colors.set(id, count ? category[0] : dot);
    colorLabels.set(id, String(count));
    sizes.set(id, count ? Math.min(20, 10 + Math.sqrt(count) * 2) : 7);
  }
  return {
    colors,
    colorLabels,
    sizes,
    labels: true,
    weights: false,
    legend: {
      title: "Tokens",
      entries: [
        { color: category[0], label: "Occupied" },
        { color: dot, label: "Empty" },
      ],
    },
  };
}
