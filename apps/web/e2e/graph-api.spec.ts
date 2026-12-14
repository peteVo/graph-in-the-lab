import type {
  CreateGraphData,
  CreateGraphResponse,
  ReplaceGraphData,
} from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";

test("a client can create, revise, and read a graph through the web origin", async ({
  request,
}) => {
  const graph: CreateGraphData["body"] = {
    name: "Graph API smoke",
    settings: { directed: true, weighted: true },
    nodes: [{ id: "b" }, { id: "a" }],
    edges: [{ id: "distance", source: "b", target: "a", weight: 0 }],
    positions: { a: { x: 1, y: 2 } },
  };
  const creation = await request.post("/api/graphs", { data: graph });
  expect(creation.status()).toBe(201);
  const first: CreateGraphResponse = await creation.json();
  expect(first.revision).toBe(1);
  expect(first.graph.nodes.map(({ id }) => id)).toEqual(["a", "b"]);
  expect(first.graph.edges[0]).toMatchObject({
    source: "b",
    target: "a",
    weight: 0,
  });
  expect(first.graph.positions.a.x).toBe(1);

  const path = `/api/graphs/${first.id}`;
  const update: ReplaceGraphData["body"] = {
    expected_revision: first.revision,
    graph: { ...first.graph, name: "Revised graph" },
  };
  const replacement = await request.put(path, { data: update });
  expect(replacement.ok()).toBeTruthy();
  expect(await replacement.json()).toMatchObject({
    revision: 2,
    graph: { name: "Revised graph" },
  });
  const original = await request.get(`${path}/revisions/1`);
  expect(await original.json()).toEqual(first);
  const stale = await request.put(path, { data: update });
  expect(stale.status()).toBe(409);

  const deletion = await request.delete(path, {
    params: { expected_revision: 2 },
  });
  expect(deletion.status()).toBe(204);
  expect((await request.get(path)).status()).toBe(404);
});
