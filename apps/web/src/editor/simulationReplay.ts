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

export function simulationAppearance(
  frame: SimulationFrame | undefined,
  theme: CanvasTheme,
): Appearance | undefined {
  if (!frame) return undefined;
  const { category, dot } = graphPalette[theme];
  const colors = new Map<string, string>();
  const colorLabels = new Map<string, string>();
  const sizes = new Map<string, number>();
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
