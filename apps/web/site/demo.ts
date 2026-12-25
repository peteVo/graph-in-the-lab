import { exampleGraph } from "../src/editor/example";

// The diagram and the workbench use the same graph, including edge IDs.
const graph = exampleGraph();
const bridge = graph.edges.find((edge) => edge.id === "maple-cedar")!;
const positions = new Map(
  graph.nodes.map(({ id }) => {
    const { x, y } = graph.positions[id];
    return [id, { x: 270 + x * 40, y: 158 - y * 57 }];
  }),
);
const svg = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number>,
) => {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value));
  return element;
};
const nodes = document.querySelector("#nodes")!;
const edges = document.querySelector("#edges")!;
for (const { source, target, id } of graph.edges) {
  const from = positions.get(source)!;
  const to = positions.get(target)!;
  edges.append(svg("line", { id, x1: from.x, y1: from.y, x2: to.x, y2: to.y }));
}
for (const { id, label, attributes } of graph.nodes) {
  const { x, y } = positions.get(id)!;
  const group = svg("g", { class: String(attributes.group) });
  const isBridge = id === bridge.source || id === bridge.target;
  group.append(svg("circle", { cx: x, cy: y, r: isBridge ? 18 : 12 }));
  const text = svg("text", { x, y: y + (y > 155 ? 44 : -30) });
  text.textContent = label;
  group.append(text);
  nodes.append(group);
}

const toggle = document.querySelector<HTMLButtonElement>("#toggle")!;
// Traverse just the edges that are visible. This is the same undirected
// reachability question as the tutorial's connected-components analysis.
function componentCount(visible: typeof graph.edges) {
  const unseen = new Set(graph.nodes.map((node) => node.id));
  let count = 0;
  for (const id of unseen) {
    count++;
    const stack = [id];
    while (stack.length) {
      const current = stack.pop()!;
      if (!unseen.delete(current)) continue;
      for (const { source, target } of visible) {
        if (source === current) stack.push(target);
        if (target === current) stack.push(source);
      }
    }
  }
  return count;
}
let connected = true;
function render() {
  document.querySelector("#network")!.classList.toggle("split", !connected);
  const visible = graph.edges.filter(
    (edge) => connected || edge.id !== bridge.id,
  );
  const components = componentCount(visible);
  document.querySelector("#summary")!.textContent =
    graph.nodes.length +
    " nodes · " +
    visible.length +
    " edges · " +
    (components === 1 ? "1 component" : components + " components");
  document.querySelector("#finding")!.textContent = connected
    ? "Every node can reach every other node through the network."
    : "Each group is still connected internally. No path crosses between them.";
  document.querySelector("#diagram-description")!.textContent = connected
    ? "The Maple–Cedar edge is the only link between two groups of four nodes."
    : "Maple and Cedar are disconnected. The two groups each contain four nodes.";
  toggle.textContent = connected ? "Remove the bridge" : "Restore the bridge";
}
toggle.addEventListener("click", () => {
  connected = !connected;
  render();
});
render();
toggle.hidden = false;
