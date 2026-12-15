import type { TraceMark, TraceStep } from "@graph-in-the-lab/contracts";
import type { Appearance } from "./exploration";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

export type AlgorithmFrame = {
  nodes: Map<string, TraceMark>;
  edges: Map<string, TraceMark>;
  step: TraceStep | undefined;
};

export function replayAlgorithm(
  steps: TraceStep[],
  count: number,
): AlgorithmFrame {
  const nodes = new Map<string, TraceMark>();
  const edges = new Map<string, TraceMark>();
  for (const step of steps.slice(0, count)) {
    for (const mark of step.marks) {
      (mark.entity === "node" ? nodes : edges).set(mark.id, mark);
    }
  }
  return { nodes, edges, step: steps[count - 1] };
}

export function algorithmAppearance(
  frame: AlgorithmFrame | null,
  theme: CanvasTheme,
): Appearance {
  const palette = graphPalette[theme];
  const colors = new Map<string, string>();
  const sizes = new Map<string, number>();
  const edgeColors = new Map<string, string>();
  const edgeSizes = new Map<string, number>();
  const colorLabels = new Map<string, string>();
  for (const [node, mark] of frame?.nodes ?? []) {
    switch (mark.state) {
      case "frontier":
        colors.set(node, palette.category[4]);
        break;
      case "visited":
        colors.set(node, palette.category[2]);
        break;
      case "selected":
        colors.set(node, palette.category[0]);
        sizes.set(node, 14);
        break;
      case "color": {
        const index = mark.color ?? 0;
        colors.set(node, palette.category[index % palette.category.length]);
        colorLabels.set(node, `C${index + 1}`);
        break;
      }
    }
  }
  for (const [edge, mark] of frame?.edges ?? []) {
    if (mark.state === "rejected") edgeColors.set(edge, palette.dot);
    else if (mark.state === "selected") {
      edgeColors.set(edge, palette.highlightedEdge);
      edgeSizes.set(edge, 4);
    } else edgeColors.set(edge, palette.category[4]);
  }
  for (const node of frame?.step?.nodes ?? []) sizes.set(node, 15);
  for (const edge of frame?.step?.edges ?? []) {
    if (frame?.edges.get(edge)?.state !== "rejected") {
      edgeColors.set(edge, palette.highlightedEdge);
      edgeSizes.set(edge, 4);
    }
  }
  return {
    labels: true,
    weights: true,
    colors,
    sizes,
    edgeColors,
    edgeSizes,
    colorLabels,
    legend: null,
  };
}
