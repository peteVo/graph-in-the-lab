import vermont from "./vermont.json";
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

// Schematic placement for readability. Adjacencies come from the file.
function countyGraph(): Graph {
  const anchors: Record<string, [number, number]> = {
    "50001": [-2, 0],
    "50003": [-1, -6],
    "50005": [4, 4],
    "50007": [-3, 3],
    "50009": [6, 8],
    "50011": [-2, 8],
    "50013": [-5, 6],
    "50015": [0, 5],
    "50017": [3, 0],
    "50019": [2, 8],
    "50021": [-1, -3],
    "50023": [1, 2],
    "50025": [2, -6],
    "50027": [2, -3],
  };
  return {
    ...blankGraph(text.counties),
    attributes: {
      credit: "U.S. Census Bureau, 2024 County Adjacency File",
      source:
        "https://www.census.gov/geographies/reference-files/2024/geo/county-adjacency.html",
      source_hash: vermont.source_hash,
      license:
        "U.S. federal government data, public domain in the United States",
      preprocessing:
        "Vermont only. Removed self-pairs and duplicate directions. Point and water boundaries count. Coordinates are schematic.",
    },
    nodes: Object.entries(vermont.counties).map(([id, label]) => ({
      id,
      label,
      attributes: { geoid: id },
    })),
    edges: vermont.edges.map(([source, target]) => ({
      id: source + "-" + target,
      source,
      target,
      weight: null,
      attributes: {},
    })),
    positions: Object.fromEntries(
      Object.entries(anchors).map(([id, [x, y]]) => [id, { x, y }]),
    ),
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
  {
    title: text.counties,
    description: text.countyDescription,
    graph: countyGraph,
  },
];
