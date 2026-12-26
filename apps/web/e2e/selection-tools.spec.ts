import type { GraphRevision } from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("edit and export a selected subgraph from a saved editor graph", async ({
  page,
  request,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New graph" }).click();
  const graphName = `Selection tools ${testInfo.repeatEachIndex + 1}`;
  const name = page.getByRole("textbox", { name: "Graph name" });
  await name.fill(graphName);
  await name.press("Enter");
  for (let index = 0; index < 3; index += 1)
    await page.getByRole("button", { name: "Add node", exact: true }).click();

  await page.getByRole("button", { name: "Data table" }).click();
  const nodes = page.getByRole("table", { name: "Nodes" });
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  await nodes.getByRole("button", { name: "Node 1" }).click();
  await connect.click();
  await nodes.getByRole("button", { name: "Node 2" }).click();
  await nodes.getByRole("button", { name: "Node 2" }).click();
  await connect.click();
  await nodes.getByRole("button", { name: "Node 3" }).click();

  const creation = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/graphs",
  );
  await page.getByRole("button", { name: "Save graph" }).click();
  const created = await creation;
  expect(created.status()).toBe(201);
  const snapshot: GraphRevision = await created.json();

  try {
    await page.getByRole("button", { name: "Project", exact: true }).click();
    const tools = page.locator(".selection-tools");
    const disclosure = tools.getByText("Edit or extract a selection", {
      exact: true,
    });
    await expect(disclosure).toBeVisible();
    await disclosure.focus();
    await page.keyboard.press("Enter");

    await tools.getByLabel("Filter text").fill("Node 1");
    await tools.getByRole("button", { name: "Select matching items" }).click();
    await expect(tools.getByText("Matches 1 · selected 1")).toBeVisible();
    await tools.getByLabel("Attribute name").fill("cohort");
    await tools.getByLabel("Value", { exact: true }).fill("pilot");
    await tools.getByRole("button", { name: "Apply attribute" }).click();
    await expect(tools.getByRole("status")).toHaveText(
      "Batch attribute update complete.",
    );

    const download = page.waitForEvent("download");
    await tools.getByRole("button", { name: "Export selection JSON" }).click();
    const file = testInfo.outputPath("selected-subgraph.json");
    await (await download).saveAs(file);
    const exported = JSON.parse(await readFile(file, "utf8")) as {
      format: string;
      source: { id: string; revision: number; dirty: boolean };
      graph: { nodes: { id: string; attributes: Record<string, unknown> }[] };
      mapping: {
        omittedEdges: { id: string; reason: string }[];
      };
    };
    expect(exported.format).toBe("graph-selection-1");
    expect(exported.source).toEqual({
      id: snapshot.id,
      revision: 1,
      dirty: true,
    });
    expect(exported.graph.nodes).toHaveLength(1);
    expect(exported.graph.nodes[0].attributes.cohort).toBe("pilot");
    expect(exported.mapping.omittedEdges).toHaveLength(1);
    expect(exported.mapping.omittedEdges[0].reason).toBe("boundary");
  } finally {
    await request.delete(`/api/graphs/${snapshot.id}`, {
      params: { expected_revision: 1 },
    });
  }
});
