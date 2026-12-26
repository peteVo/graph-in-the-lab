import { nodePosition, type Graph, type Position } from "./graph";

export type LinkedLayout = {
  before: Map<string, Position>;
  after: Map<string, Position>;
};

export function linkedLayout(
  before: Graph,
  after: Graph,
  width = 480,
  height = 300,
  padding = 32,
): LinkedLayout {
  const earlier = new Map(
    before.nodes.map((node, index) => [
      node.id,
      nodePosition(before, node, index),
    ]),
  );
  const rawBefore = new Map(earlier);
  const rawAfter = new Map(
    after.nodes.map((node, index) => [
      node.id,
      earlier.get(node.id) ?? nodePosition(after, node, index),
    ]),
  );
  const all = [...rawBefore.values(), ...rawAfter.values()];
  if (!all.length) return { before: rawBefore, after: rawAfter };
  const minX = Math.min(...all.map(({ x }) => x));
  const maxX = Math.max(...all.map(({ x }) => x));
  const minY = Math.min(...all.map(({ y }) => y));
  const maxY = Math.max(...all.map(({ y }) => y));
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const scale = Math.min(
    (width - 2 * padding) / rangeX,
    (height - 2 * padding) / rangeY,
  );
  const offsetX = (width - rangeX * scale) / 2;
  const offsetY = (height - rangeY * scale) / 2;
  const map = (source: Map<string, Position>) =>
    new Map(
      [...source].map(([id, position]) => [
        id,
        {
          x: offsetX + (position.x - minX) * scale,
          y: height - offsetY - (position.y - minY) * scale,
        },
      ]),
    );
  return { before: map(rawBefore), after: map(rawAfter) };
}
