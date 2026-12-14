import {
  blankGraph,
  type Edge,
  type Graph,
  type Node,
  type Position,
} from "./graph";

export function exampleGraph(): Graph {
  const points = [
    { id: "linden", label: "Linden", x: -4.7, y: 1.8, group: "west" },
    { id: "ash", label: "Ash", x: -5.3, y: -0.5, group: "west" },
    { id: "elm", label: "Elm", x: -3.4, y: -2.0, group: "west" },
    { id: "maple", label: "Maple", x: -2.2, y: 0.45, group: "west" },
    { id: "cedar", label: "Cedar", x: 1.8, y: -0.2, group: "east" },
    { id: "pine", label: "Pine", x: 3.8, y: 1.8, group: "east" },
    { id: "fir", label: "Fir", x: 5.1, y: -0.4, group: "east" },
    { id: "spruce", label: "Spruce", x: 3.7, y: -2.0, group: "east" },
  ];
  const pairs = [
    ["linden", "ash"],
    ["linden", "maple"],
    ["ash", "elm"],
    ["ash", "maple"],
    ["elm", "maple"],
    ["maple", "cedar"],
    ["cedar", "pine"],
    ["cedar", "fir"],
    ["cedar", "spruce"],
    ["pine", "fir"],
    ["fir", "spruce"],
  ];
  const nodes: Node[] = points.map(({ id, label, group }) => ({
    id,
    label,
    attributes: { group },
  }));
  const positions: Record<string, Position> = Object.fromEntries(
    points.map(({ id, x, y }) => [id, { x, y }]),
  );
  const edges: Edge[] = pairs.map(([source, target]) => ({
    id: `${source}-${target}`,
    source,
    target,
    weight: null,
    attributes: {},
  }));
  return {
    ...blankGraph("Two communities"),
    nodes,
    positions,
    edges,
    attributes: { example: "synthetic" },
  };
}
