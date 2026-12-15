import { exampleGraph } from "./example";
import { blankGraph, type Graph } from "./graph";
import { workbenchText as text } from "./workbenchStrings";

type Point = [id: string, label: string, x: number, y: number];
type Connection = [source: string, target: string, weight?: number];

function makeExample(
  name: string,
  kind: "pathways" | "routes",
  points: Point[],
  connections: Connection[],
): Graph {
  const graph = blankGraph(name);
  return {
    ...graph,
    settings: {
      ...graph.settings,
      directed: kind === "pathways",
      weighted: kind === "routes",
      weight_unit: kind === "routes" ? "km" : null,
    },
    nodes: points.map(([id, label]) => ({ id, label, attributes: {} })),
    edges: connections.map(([source, target, weight]) => ({
      id: `${source}-${target}`,
      source,
      target,
      weight: weight ?? null,
      attributes: {},
    })),
    positions: Object.fromEntries(points.map(([id, , x, y]) => [id, { x, y }])),
    attributes: { example: kind },
  };
}

export const examples = [
  {
    title: text.communities,
    description: text.communityDescription,
    graph: exampleGraph,
  },
  {
    title: text.pathways,
    description: text.pathwayDescription,
    graph: () =>
      makeExample(
        text.pathways,
        "pathways",
        [
          ["input", "Input", -5, 0],
          ["branch", "Branch", -2, 0],
          ["cycle-a", "Cycle A", 1, 2],
          ["cycle-b", "Cycle B", 2, -0.5],
          ["cycle-c", "Cycle C", 4, 2],
          ["sink", "Sink", 1, -3],
        ],
        [
          ["input", "branch"],
          ["branch", "cycle-a"],
          ["cycle-a", "cycle-b"],
          ["cycle-b", "cycle-c"],
          ["cycle-c", "cycle-a"],
          ["branch", "sink"],
        ],
      ),
  },
  {
    title: text.routes,
    description: text.routeDescription,
    graph: () =>
      makeExample(
        text.routes,
        "routes",
        [
          ["depot", "Depot", -4, 0],
          ["bridge", "Bridge", 0, 3],
          ["station", "Station", 4, 0],
          ["crossing", "Crossing", 0, -3],
        ],
        [
          ["depot", "station", 9],
          ["depot", "bridge", 2],
          ["bridge", "station", 3],
          ["depot", "crossing", 4],
          ["crossing", "station", 4],
        ],
      ),
  },
];
