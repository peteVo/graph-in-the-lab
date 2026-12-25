import type { SimulationFrame } from "@graph-in-the-lab/contracts";
import type { Appearance } from "./exploration";
import { nodePosition, type Graph } from "./graph";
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
  display?: {
    t: (key: string) => string;
    number: (value: number, digits: number) => string;
  },
): Appearance | undefined {
  if (!frame || "fraction_removed" in frame.metrics) return undefined;
  const { category, dot } = graphPalette[theme];
  const colors = new Map<string, string>();
  const colorLabels = new Map<string, string>();
  const sizes = new Map<string, number>();
  if ("participants" in frame.metrics) {
    const entries = new Map<string, string>();
    const phase = "coherence" in frame.metrics;
    for (const [id, node] of Object.entries(frame.states)) {
      let label: string;
      let color: string;
      let mark: string;
      let size: number;
      if (node.excluded) {
        label = "Excluded";
        color = graphPalette[theme].other;
        mark = "×";
        size = 6;
      } else if (typeof node.value === "number") {
        const fraction = phase ? node.value / (Math.PI / 2) : node.value;
        const level = fraction < 1 / 3 ? 0 : fraction < 2 / 3 ? 1 : 2;
        label = ["Lower third", "Middle third", "Upper third"][level];
        color = category[[2, 0, 1][level]];
        mark = display ? display.number(node.value, 2) : node.value.toFixed(2);
        size = 8 + 6 * fraction;
      } else if (typeof node.walkers === "number") {
        label = node.walkers ? "Occupied" : "Empty";
        color = node.walkers ? category[0] : dot;
        mark = String(node.walkers);
        size = node.walkers ? 14 : 7;
      } else {
        label = node.new ? "Newly active" : node.active ? "Active" : "Inactive";
        color = node.new ? category[1] : node.active ? category[0] : dot;
        const state = node.new ? "New" : node.active ? "On" : "Off";
        mark = display ? display.t(state) : state;
        size = node.new ? 15 : node.active ? 11 : 8;
      }
      entries.set(label, color);
      colors.set(id, color);
      colorLabels.set(id, mark);
      sizes.set(id, size);
    }
    const title = phase
      ? "Radians (0–π/2)"
      : "opinion_range" in frame.metrics
        ? "Opinion (0–1)"
        : "walkers" in frame.metrics
          ? "Walkers"
          : "Activation";
    return {
      colors,
      colorLabels,
      sizes,
      labels: true,
      weights: false,
      legend: {
        title,
        entries: Array.from(entries, ([label, color]) => ({ label, color })),
      },
    };
  }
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

export function remainingGraph(
  graph: Graph,
  frame: SimulationFrame,
  target: "node" | "edge",
): Graph {
  const absent = (id: string) => Object.hasOwn(frame.states, id);
  if (target === "edge")
    return { ...graph, edges: graph.edges.filter((edge) => !absent(edge.id)) };
  const positions = Object.fromEntries(
    graph.nodes.flatMap((node, index) =>
      absent(node.id) ? [] : [[node.id, nodePosition(graph, node, index)]],
    ),
  );
  return {
    ...graph,
    positions,
    nodes: graph.nodes.filter((node) => !absent(node.id)),
    edges: graph.edges.filter(
      (edge) => !absent(edge.source) && !absent(edge.target),
    ),
  };
}
