import type { Appearance } from "./exploration";
import { graphPalette } from "./graphPalette";
import type { CanvasTheme } from "./useWorkbenchTheme";

export function communityColors(groups: string[][], theme: CanvasTheme) {
  const { category, other } = graphPalette[theme];
  const colors = new Map<string, string>();
  const colorLabels = new Map<string, string>();
  const entries = [];
  for (const [index, group] of groups.entries()) {
    const color = category[index] ?? other;
    for (const id of group) {
      colors.set(id, color);
      colorLabels.set(id, `G${index + 1}`);
    }
    if (index < category.length)
      entries.push({ label: "Group {index}", group: index + 1, color });
  }
  if (groups.length > category.length)
    entries.push({ label: "Other groups", color: other });
  const legend: Appearance["legend"] = entries.length
    ? { title: "Communities", entries }
    : null;
  return { colors, colorLabels, legend };
}
